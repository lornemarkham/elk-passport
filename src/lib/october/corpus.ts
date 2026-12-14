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
import {
  octoberSlice,
  withReferents,
  OCTOBER_SLICE_PIECE,
} from "@/domain/october/slice";

/**
 * **October's slice of the corpus, shared between server instances** (M1830,
 * after M1767 / M1770 / M1813; restored M1834).
 *
 * `iamoctober.com/` is `/october/discover`, and its pool read the whole Atlas
 * corpus through this instance's memory alone (`atlas-repo` `cached`).
 * Production runs many instances, and a cold one answers its headers in
 * under a second and then stalls the body on a 6 MB corpus read — 20–35 s
 * under six concurrent requests (M1770), past the guardian's 25 s probe,
 * which raised "read operation timed out" on 12-01, 12-03, 12-12 and 12-13
 * and cleared on its next run each time. Nothing in October had changed.
 *
 * This is the Christmas remedy (`christmas/_server/corpus.ts`, M1225): what
 * the door keeps of the corpus (`octoberSlice`) is stored in the Data Cache
 * in pieces of `PIECE` subjects, because one item holds at most 2 MB and
 * Vercel silently declines anything larger. A cold instance fills its memory
 * from the pieces (one or two seconds) instead of from Atlas, and a warm one
 * answers from memory. Only on Vercel: locally and in the suites the pool
 * reads exactly as it did.
 *
 * **How the pieces are kept** (M1834, from what `data-october-read` said in
 * production on 2026-12-14). The first cut stored each piece with its own
 * ten-minute life, each recomputing the whole slice on its own; so every ten
 * minutes whichever request found them stale paid 35 recomputations and
 * writes before its answer closed (11–13 s), six instances at once did so
 * from corpus copies of different ages, their writes interleaved, and the
 * next cold instance found pieces from two fills and fell back to a 35 s
 * direct read. Now a piece is keyed by the **stamp** of the slice it was cut
 * from and never changes, and a small **index** per ten-minute bucket names
 * the stamp and the piece count: a reader can only ever stitch one fill. An
 * index is computed once, in the foreground, by the first request of its
 * bucket on an instance that already **holds the corpus**
 * (`holdsDiscoveryCandidates`): a few milliseconds and, when the corpus has
 * changed, the piece writes. An instance that does not hold it never reads
 * Atlas for the slice: it takes the newest index of the last `LOOKBACK`
 * buckets instead, which is at most an hour behind and is what `/` answered
 * with ten minutes ago. Only when no bucket of that hour has an index does a
 * cold instance read the corpus itself, as it did before any of this. An
 * outage is thrown, so it is never stored.
 *
 * Home (`/october`) and My October read the same slice (M1831), topped up
 * with the kept things it leaves behind (`withKept`). Explore does not: see
 * `octoberSlice`.
 */
// Overridable only so the stitching can be exercised on a small corpus.
const PIECE = Number(process.env.OCTOBER_SLICE_PIECE) || OCTOBER_SLICE_PIECE;

/** How long this instance's copy of the slice answers without a cache read. */
export const FRESH_MS = 600_000;

/** One index per this long; the slice shared between instances is at most this stale. */
export const BUCKET_MS = 600_000;

/** How many earlier buckets an instance without the corpus looks back through. */
export const LOOKBACK = 6;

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

/**
 * **Computations this instance made for the Data Cache, counted** so the
 * answer can say what this request paid for (`via`, M1832): nothing on the
 * outside tells a hit from a miss, and the function logs are not readable
 * from here.
 */
const made = { index: 0, pieces: 0 };

/** The last resort is under way: a cold instance may read the corpus. */
let forcing = false;

/** Atlas would not answer this read's cut: asked once, not once per bucket. */
let refused: PoolOutage | undefined;

async function cut(): Promise<{ stamp: string; slice: DiscoveryCandidate[] }> {
  if (refused) throw refused;
  if (!forcing && !holdsDiscoveryCandidates()) throw new ColdInstance();
  const { candidates, outage } = await discoveryCandidates();
  if (outage) throw (refused = new PoolOutage(outage));
  const slice = octoberSlice(candidates);
  const stamp = createHash("sha1")
    .update(slice.map((c) => c.id).join("\n"))
    .digest("hex");
  return { stamp, slice };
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
  ["october-slice-index-m1834"],
  { revalidate: false },
);

const sharedPiece = unstable_cache(
  async (stamp: string, piece: number) => {
    const fresh = await cut();
    if (fresh.stamp !== stamp) throw new StampMoved();
    made.pieces += 1;
    return fresh.slice.slice(piece * PIECE, (piece + 1) * PIECE);
  },
  ["october-slice-piece-m1834"],
  { revalidate: false },
);

async function stitch(bucket: number): Promise<DiscoveryCandidate[]> {
  const index = await sharedIndex(bucket);
  const pieces = await Promise.all(
    Array.from({ length: index.pieces }, (_, i) => sharedPiece(index.stamp, i)),
  );
  return pieces.flat();
}

/** What a shared read came to: the slice, and how far back it had to look. */
interface Shared {
  readonly candidates: DiscoveryCandidate[];
  /** Buckets behind the current one; 0 when this bucket's index served. */
  readonly back: number;
  /** The last resort: nothing shared stood, so this instance read the corpus. */
  readonly forced: boolean;
}

/**
 * The newest index this instance can stitch, this bucket's first; and if no
 * bucket of the last hour has one it can use, the corpus itself, once. A
 * bucket whose index this instance may not cut (cold), whose pieces are not
 * the slice it cuts (stamp moved), or whose cut Atlas would not answer is
 * passed over; the last resort says the outage, if that is what it finds.
 */
async function sharedSlice(): Promise<Shared> {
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

function fill(): Promise<Shared> {
  if (!filling) {
    filling = sharedSlice()
      .then((shared) => {
        held = { at: Date.now(), candidates: shared.candidates };
        return shared;
      })
      .finally(() => {
        filling = undefined;
      });
  }
  return filling;
}

/** A refresh behind the answer: let it finish, say nothing if it fails. */
function keep(read: Promise<unknown>) {
  try {
    after(() => read.catch(() => undefined));
  } catch {
    // Outside a request (a script): nothing to keep.
  }
}

/** What a surface gets of the corpus: Atlas's answer, or that it gave none. */
export interface OctoberRead {
  readonly candidates: DiscoveryCandidate[];
  /** Absent when Atlas answered, whatever it answered with. */
  readonly outage?: AtlasFailure;
  /**
   * **How this instance came by the read, for the page to print** (M1832):
   * `memory`, `shared` (the Data Cache index and pieces, with whether this
   * request cut the slice itself, how many pieces it wrote, and how many
   * buckets back it had to look), `direct` (the fallback, and why), or
   * `outage`; each with how long it took. Only on Vercel, where the stall
   * this answers for happens and no function log is readable from here.
   * `OctoberReadNote` prints it; `octoberReadVia` in a probe reads it.
   */
  readonly via?: string;
}

const seconds = (since: number) =>
  `${((performance.now() - since) / 1000).toFixed(1)} s`;

/**
 * **The corpus October's front door reads** — `discoveryCandidates`, through
 * the shared slice on Vercel. Its `candidates` hold only what `octoberSlice`
 * keeps; the pool reads nothing else from them (`slice.test.ts` pins that).
 * Whatever goes wrong with the shared slice falls back to the direct read,
 * which is exactly the read the door made before.
 */
export async function octoberCandidates(): Promise<OctoberRead> {
  if (!process.env.VERCEL) return discoveryCandidates();
  const since = performance.now();
  const before = { ...made };
  try {
    if (held) {
      const age = Date.now() - held.at;
      const stale = age >= FRESH_MS;
      if (stale) keep(fill());
      return {
        candidates: held.candidates,
        via: `memory, ${Math.round(age / 1000)} s old${stale ? ", refreshing" : ""}`,
      };
    }
    const shared = await fill();
    const cutHere = made.index - before.index;
    const written = made.pieces - before.pieces;
    return {
      candidates: shared.candidates,
      via:
        `shared in ${seconds(since)}` +
        (shared.forced
          ? ", filled from Atlas by a cold instance"
          : cutHere
            ? ", filled from Atlas"
            : "") +
        (written ? `, ${written} pieces written` : "") +
        (shared.back
          ? `, index ${shared.back} bucket${shared.back > 1 ? "s" : ""} back`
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
    console.warn("[october] shared slice unavailable, reading directly:", why);
    const direct = await discoveryCandidates();
    return { ...direct, via: `direct in ${seconds(since)}, ${why}` };
  }
}

/**
 * **The read, plus the kept things it does not hold** (M1831). Home and My
 * October look each thing a person kept up by id in what they read, and a
 * kept Place or Organization has no date, so the slice leaves it behind.
 * Those few ids are picked out of one direct read — instance-cached, so an
 * instance pays it once, and only a signed-in person with an undated kept
 * thing asks for it — together with the venue and whole each refers to, and
 * appended in corpus order. Nothing else changes: with every kept thing
 * already in `read`, or off Vercel where `read` is the whole corpus, this
 * is `read`. An id the corpus does not hold stays unknown, as it did; and
 * if Atlas will not answer the direct read, what the slice said stands.
 */
export async function withKept(
  read: OctoberRead,
  kept: Iterable<string>,
): Promise<OctoberRead> {
  if (!process.env.VERCEL || read.outage) return read;
  const have = new Set(read.candidates.map((c) => c.id));
  const missing = [...new Set(kept)].filter((id) => !have.has(id));
  if (missing.length === 0) return read;
  const since = performance.now();
  const whole = await discoveryCandidates();
  const via = `${read.via ?? "read"}; kept top-up in ${seconds(since)}`;
  if (whole.outage) return { ...read, via: `${via}, Atlas did not answer` };
  const extra = withReferents(missing, whole.candidates).filter(
    (c) => !have.has(c.id),
  );
  if (extra.length === 0) return { ...read, via };
  return { candidates: [...read.candidates, ...extra], via };
}
