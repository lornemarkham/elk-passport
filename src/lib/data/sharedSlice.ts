import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
import {
  discoveryCandidates,
  holdsDiscoveryCandidates,
} from "@/lib/data/atlas-repo";
import type { DiscoveryCandidate } from "@/lib/data/types";
import type { AtlasFailure } from "@/lib/data/atlasAuth";

/**
 * **A slice of the discovery corpus, shared between server instances**
 * (M1830 / M1834 for October; one store for any surface since M1878).
 *
 * Production runs many instances, and atlas-repo holds the corpus in one
 * instance's memory alone. A cold instance answers its headers in under a
 * second and then stalls the body on Atlas's whole corpus read: 20–35 s,
 * past the guardian's 25 s probe. This store keeps what a surface reads of
 * the corpus (`slice`) in the Data Cache, in pieces of `piece` subjects,
 * because one item holds at most 2 MB and Vercel silently declines anything
 * larger. A cold instance fills its memory from the pieces (one or two
 * seconds) instead of from Atlas, and a warm one answers from memory.
 *
 * **How the pieces are kept** (M1834, from what `data-october-read` said in
 * production on 2026-12-14). A piece is keyed by the **stamp** of the slice
 * it was cut from and never changes, and a small **index** per ten-minute
 * bucket names the stamp and the piece count, so a reader can only ever
 * stitch one fill. An index is computed once, in the foreground, by the
 * first request of its bucket on an instance that already **holds the
 * corpus** (`holdsDiscoveryCandidates`). That takes a few milliseconds, plus
 * the piece writes when the corpus has changed. An instance that does not
 * hold the corpus never reads Atlas for the slice. It takes the newest index
 * of the last `LOOKBACK` buckets instead, which is at most an hour behind.
 * Only when no bucket of that hour has an index does a cold instance read
 * the corpus itself. An outage is thrown, so it is never stored.
 *
 * **Nobody waits for Atlas while there is still something to stitch**
 * (M1979). Production on 2026-12-15 (M1901): of 32 reads of SilverStar's
 * village arriving together, 12 waited past the page's 9 s and printed
 * "Atlas isn't answering", and 5 more said `filled from Atlas by a cold
 * instance`. Two things let that happen. An instance that stitched never
 * holds the corpus, so once the instance that cut the last index was gone
 * nothing cut another, the hour ran out, and the next cold arrival paid for
 * Atlas in front of its visitor. And when that visitor's page gave up, the
 * fill it had started was left to whatever the platform does with an
 * instance that has already answered, so its index was not sure to be
 * written for the next arrival either. Now: an instance that has to look
 * `RENEW_BACK` buckets back still answers from what it stitched, and then
 * reads Atlas **behind the answer** and cuts this bucket's index (one
 * instance per bucket, by a claim in the same store); and every fill is held
 * open until it and its writes are done, whether or not the page that asked
 * is still waiting.
 *
 * **The stamp is the slice's content, not its ids** (M1878). Until then it
 * hashed the ids alone, so a description, an hour or a photograph Atlas
 * changed under an unchanged id set kept being served from the old pieces.
 * The cut is remembered per corpus copy (the same array atlas-repo holds),
 * so the hash is paid once per copy, not once per piece.
 *
 * Off Vercel there is no store: `read` is the direct read, exactly as before.
 */
export interface SharedSliceOptions {
  /**
   * Data Cache keys for the index and the pieces. Change both whenever what
   * a stamp means changes: an index another deployment cut names pieces
   * this one can never match, and every cold instance would read directly.
   */
  readonly keys: { readonly index: string; readonly piece: string };
  /** What the surface keeps of the corpus, in corpus order. */
  readonly slice: (candidates: DiscoveryCandidate[]) => DiscoveryCandidate[];
  /** Subjects per stored piece. */
  readonly piece: number;
  /** Tag for the server log. */
  readonly label: string;
}

/** What a surface gets of the corpus: Atlas's answer, or that it gave none. */
export interface SliceRead {
  readonly candidates: DiscoveryCandidate[];
  /** Absent when Atlas answered, whatever it answered with. */
  readonly outage?: AtlasFailure;
  /**
   * **How this instance came by the read, for the page to print** (M1832):
   * `memory`, `shared` (the Data Cache index and pieces, with whether this
   * request cut the slice itself, how many pieces it wrote, how many
   * buckets back it had to look, and whether it is renewing the index
   * behind this answer), `direct` (the fallback, and why), or
   * `outage`; each with how long it took. Only on Vercel.
   */
  readonly via?: string;
}

/** How long this instance's copy of the slice answers without a cache read. */
export const FRESH_MS = 600_000;

/** One index per this long; the slice shared between instances is at most this stale. */
export const BUCKET_MS = 600_000;

/** How many earlier buckets an instance without the corpus looks back through. */
export const LOOKBACK = 6;

/**
 * An instance that had to look this many buckets back renews the index
 * behind its answer: half the lookback, so three more buckets can try before
 * anybody would have to wait for Atlas.
 */
export const RENEW_BACK = 3;

/**
 * How long a renewal waits, at most, before it looks for another instance's
 * claim. Cold instances arrive together; without the spread each would read
 * the whole corpus from Atlas at once.
 */
export const CLAIM_SPREAD_MS = 4_000;

/** Atlas did not answer: said, never cached as "nothing is on". */
class PoolOutage extends Error {
  constructor(readonly reason: AtlasFailure) {
    super(reason);
  }
}

/** This instance holds no corpus and was not told to read one: not its fill to make. */
class ColdInstance extends Error {
  constructor() {
    super("cold instance");
  }
}

/** The slice this instance cuts is not the one the index names. */
class StampMoved extends Error {
  constructor() {
    super("stamp moved");
  }
}

/** What a shared read came to: the slice, and how far back it had to look. */
interface Shared {
  readonly candidates: DiscoveryCandidate[];
  /** Buckets behind the current one; 0 when this bucket's index served. */
  readonly back: number;
  /** The last resort: nothing shared stood, so this instance read the corpus. */
  readonly forced: boolean;
}

const seconds = (since: number) =>
  `${((performance.now() - since) / 1000).toFixed(1)} s`;

const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A refresh behind the answer: let it finish, say nothing if it fails. */
function keep(read: Promise<unknown>) {
  try {
    after(() => read.catch(() => undefined));
  } catch {
    // Outside a request (a script): nothing to keep.
  }
}

export function sharedSlice(options: SharedSliceOptions): {
  read: () => Promise<SliceRead>;
} {
  const { piece: PIECE } = options;

  /**
   * **Computations this instance made for the Data Cache, counted** so the
   * answer can say what this request paid for (`via`, M1832).
   */
  const made = { index: 0, pieces: 0 };

  /** This instance, to the claim on a bucket's renewal. */
  const me = Math.random().toString(36).slice(2);

  /** The last resort is under way: a cold instance may read the corpus. */
  let forcing = false;

  /** Atlas would not answer this read's cut: asked once, not once per bucket. */
  let refused: PoolOutage | undefined;

  /** The last cut, for the corpus copy it was cut from. */
  let last:
    | {
        from: DiscoveryCandidate[];
        stamp: string;
        slice: DiscoveryCandidate[];
      }
    | undefined;

  async function cut(): Promise<{
    stamp: string;
    slice: DiscoveryCandidate[];
  }> {
    if (refused) throw refused;
    if (!forcing && !holdsDiscoveryCandidates()) throw new ColdInstance();
    const { candidates, outage } = await discoveryCandidates();
    if (outage) throw (refused = new PoolOutage(outage));
    if (last && last.from === candidates) return last;
    const slice = options.slice(candidates);
    const stamp = createHash("sha1")
      .update(JSON.stringify(slice))
      .digest("hex");
    last = { from: candidates, stamp, slice };
    return last;
  }

  const sharedIndex = unstable_cache(
    async (bucket: number) => {
      const { stamp, slice } = await cut();
      made.index += 1;
      return {
        bucket,
        stamp,
        pieces: Math.max(1, Math.ceil(slice.length / PIECE)),
      };
    },
    [options.keys.index],
    { revalidate: false },
  );

  const sharedPiece = unstable_cache(
    async (stamp: string, piece: number) => {
      const fresh = await cut();
      if (fresh.stamp !== stamp) throw new StampMoved();
      made.pieces += 1;
      return fresh.slice.slice(piece * PIECE, (piece + 1) * PIECE);
    },
    [options.keys.piece],
    { revalidate: false },
  );

  /**
   * Who renews a bucket: the first instance to ask. Reading and writing a
   * Data Cache entry is not one step, so two can both win; the spread in
   * `renew` makes that rare, and it costs one more corpus read, not a wrong
   * answer.
   */
  const sharedClaim = unstable_cache(
    async (bucket: number) => ({ bucket, by: me }),
    [`${options.keys.index}-renewal`],
    { revalidate: false },
  );

  async function stitch(bucket: number): Promise<DiscoveryCandidate[]> {
    const index = await sharedIndex(bucket);
    const pieces = await Promise.all(
      Array.from({ length: index.pieces }, (_, i) =>
        sharedPiece(index.stamp, i),
      ),
    );
    return pieces.flat();
  }

  /**
   * The newest index this instance can stitch, this bucket's first; and if
   * no bucket of the last hour has one it can use, the corpus itself, once.
   */
  async function shared(): Promise<Shared> {
    const now = Math.floor(Date.now() / BUCKET_MS);
    refused = undefined;
    for (let back = 0; back <= LOOKBACK; back += 1) {
      try {
        return { candidates: await stitch(now - back), back, forced: false };
      } catch (error) {
        if (
          error instanceof ColdInstance ||
          error instanceof StampMoved ||
          error instanceof PoolOutage
        ) {
          continue;
        }
        throw error;
      }
    }
    forcing = true;
    try {
      return { candidates: await stitch(now), back: 0, forced: true };
    } finally {
      forcing = false;
      refused = undefined;
    }
  }

  /** This instance's copy of the slice, and the fill under way, if one is. */
  let held: { at: number; candidates: DiscoveryCandidate[] } | undefined;
  let filling: Promise<Shared> | undefined;

  /** The renewal under way behind an answer, if one is (M1979). */
  let renewing: Promise<void> | undefined;

  /**
   * **Cut this bucket's index from Atlas, behind the answer** (M1979). The
   * instance read an index `RENEW_BACK` or more buckets old, so nothing that
   * holds the corpus has been cutting. It reads the corpus (which makes it
   * such an instance for the hour atlas-repo keeps a copy usable), writes
   * the index and whatever pieces changed, and keeps the fresher slice. An
   * outage, a lost claim or a failed write leaves everything as it was: the
   * next bucket's reader tries again.
   */
  function renew(): Promise<void> {
    if (!renewing) {
      renewing = (async () => {
        await pause(Math.random() * CLAIM_SPREAD_MS);
        const now = Math.floor(Date.now() / BUCKET_MS);
        if ((await sharedClaim(now)).by !== me) return;
        const { outage } = await discoveryCandidates();
        if (outage) return;
        refused = undefined;
        const candidates = await stitch(now);
        held = { at: Date.now(), candidates };
      })()
        .catch(() => undefined)
        .finally(() => {
          renewing = undefined;
        });
    }
    return renewing;
  }

  function fill(): Promise<Shared> {
    if (!filling) {
      filling = shared()
        .then((result) => {
          held = { at: Date.now(), candidates: result.candidates };
          if (!result.forced && result.back >= RENEW_BACK) void renew();
          return result;
        })
        .finally(() => {
          filling = undefined;
        });
    }
    return filling;
  }

  /** A fill, and the renewal it may have started: what `keep` holds open. */
  const settled = (filled: Promise<Shared>) => filled.then(() => renewing);

  async function read(): Promise<SliceRead> {
    if (!process.env.VERCEL) return discoveryCandidates();
    const since = performance.now();
    const before = { ...made };
    try {
      if (held) {
        const age = Date.now() - held.at;
        const stale = age >= FRESH_MS;
        if (stale) keep(settled(fill()));
        return {
          candidates: held.candidates,
          via: `memory, ${Math.round(age / 1000)} s old${stale ? ", refreshing" : ""}`,
        };
      }
      // Held open behind the answer too (M1979): a page with a deadline may
      // stop waiting, and the fill must still reach the store.
      const filled = fill();
      keep(settled(filled));
      const result = await filled;
      const cutHere = made.index - before.index;
      const written = made.pieces - before.pieces;
      return {
        candidates: result.candidates,
        via:
          `shared in ${seconds(since)}` +
          (result.forced
            ? ", filled from Atlas by a cold instance"
            : cutHere
              ? ", filled from Atlas"
              : "") +
          (written ? `, ${written} pieces written` : "") +
          (result.back
            ? `, index ${result.back} bucket${result.back > 1 ? "s" : ""} back`
            : "") +
          (!result.forced && result.back >= RENEW_BACK
            ? ", renewing behind"
            : ""),
      };
    } catch (error) {
      if (error instanceof PoolOutage) {
        return {
          candidates: [],
          outage: error.reason,
          via: `outage in ${seconds(since)}`,
        };
      }
      const why = error instanceof Error ? error.message : String(error);
      console.warn(
        `[${options.label}] shared slice unavailable, reading directly:`,
        why,
      );
      const direct = await discoveryCandidates();
      return { ...direct, via: `direct in ${seconds(since)}, ${why}` };
    }
  }

  return { read };
}
