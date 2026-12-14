import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
import { discoveryCandidates } from "@/lib/data/atlas-repo";
import type { DiscoveryCandidate } from "@/lib/data/types";
import type { AtlasFailure } from "@/lib/data/atlasAuth";
import {
  octoberSlice,
  withReferents,
  OCTOBER_SLICE_PIECE,
} from "@/domain/october/slice";

/**
 * **October's slice of the corpus, shared between server instances** (M1830,
 * after M1767 / M1770 / M1813).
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
 * Vercel silently declines anything larger. Each piece carries a stamp of
 * the whole slice it was cut from; pieces from two fills are never stitched.
 * Ten minutes fresh, served stale while it refreshes. An outage is thrown,
 * so it is never stored. A cold instance fills its memory from the pieces
 * (one or two seconds) instead of from Atlas, and a warm one answers from
 * memory exactly as before. Only on Vercel: locally and in the suites the
 * pool reads exactly as it did.
 *
 * Home (`/october`) and My October read the same slice (M1831), topped up
 * with the kept things it leaves behind (`withKept`). Explore does not: see
 * `octoberSlice`.
 */
// Overridable only so the stitching can be exercised on a small corpus.
const PIECE = Number(process.env.OCTOBER_SLICE_PIECE) || OCTOBER_SLICE_PIECE;

/** How long this instance's copy of the slice answers without a cache read. */
export const FRESH_MS = 600_000;

/** Atlas did not answer: said, never cached as "nothing is on". */
class PoolOutage extends Error {
  constructor(readonly reason: AtlasFailure) {
    super(reason);
  }
}

async function slicedPool(): Promise<DiscoveryCandidate[]> {
  const { candidates, outage } = await discoveryCandidates();
  if (outage) throw new PoolOutage(outage);
  return octoberSlice(candidates);
}

/**
 * **Pieces this instance has computed from Atlas, started and finished.** The
 * Data Cache runs the function below on a miss (the request waits for it) and
 * on a stale hit (served stale, refreshed behind the answer), and nothing on
 * the outside tells those apart: a cold instance that stalled for 30 s and
 * one that answered in a second look the same in the HTML. Counted so the
 * answer can say which it was (`via`, M1832).
 */
const fills = { started: 0, finished: 0 };

const sharedPiece = unstable_cache(
  async (piece: number) => {
    fills.started += 1;
    try {
      const slice = await slicedPool();
      const stamp = createHash("sha1")
        .update(slice.map((c) => c.id).join("\n"))
        .digest("hex");
      return {
        stamp,
        pieces: Math.max(1, Math.ceil(slice.length / PIECE)),
        items: slice.slice(piece * PIECE, (piece + 1) * PIECE),
      };
    } finally {
      fills.finished += 1;
    }
  },
  ["october-slice-piece-m1830"],
  { revalidate: 600 },
);

async function sharedSlice(): Promise<DiscoveryCandidate[] | null> {
  const first = await sharedPiece(0);
  const rest = await Promise.all(
    Array.from({ length: first.pieces - 1 }, (_, i) => sharedPiece(i + 1)),
  );
  if (rest.some((r) => r.stamp !== first.stamp)) return null;
  return [first, ...rest].flatMap((r) => r.items);
}

/** This instance's copy of the slice, and the fill under way, if one is. */
let held: { at: number; candidates: DiscoveryCandidate[] } | undefined;
let filling: Promise<DiscoveryCandidate[] | null> | undefined;

function fill(): Promise<DiscoveryCandidate[] | null> {
  if (!filling) {
    filling = sharedSlice()
      .then((candidates) => {
        if (candidates) held = { at: Date.now(), candidates };
        return candidates;
      })
      .finally(() => {
        filling = undefined;
      });
  }
  return filling;
}

/** A refresh that is still the Data Cache's to give: let it finish. */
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
   * `memory`, `shared` (the Data Cache pieces, with how many this request
   * had to fill from Atlas and how many are refreshing behind it), `direct`
   * (the fallback, and why), or `outage`; each with how long it took. Only
   * on Vercel, where the stall this answers for happens and no function log
   * is readable from here. `OctoberReadNote` prints it; `octoberReadVia`
   * in a probe reads it.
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
  const before = { ...fills };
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
    if (shared) {
      // Finished while this request waited: a miss this instance paid for.
      // Started and not finished: a stale piece refreshing behind the answer.
      const filled = fills.finished - before.finished;
      const refreshing = fills.started - before.started - filled;
      return {
        candidates: shared,
        via:
          `shared in ${seconds(since)}` +
          (filled ? `, ${filled} pieces filled from Atlas` : "") +
          (refreshing ? `, ${refreshing} pieces refreshing` : ""),
      };
    }
    // Pieces from two fills: read once, directly, rather than mix them.
    // Said, because that read is a cold Atlas corpus read for whoever asked.
    console.warn(
      "[october] shared slice pieces are from two fills, reading directly",
    );
    const direct = await discoveryCandidates();
    return {
      ...direct,
      via: `direct in ${seconds(since)}, pieces from two fills`,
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
