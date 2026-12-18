import "server-only";
import { discoveryCandidates } from "@/lib/data/atlas-repo";
import { sharedSlice, type SliceRead } from "@/lib/data/sharedSlice";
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
 * **How the pieces are kept** (M1834) is the store's own business now: it
 * lives in `@/lib/data/sharedSlice` (M1878), which Discovery reads too.
 *
 * Home (`/october`) and My October read the same slice (M1831), topped up
 * with the kept things it leaves behind (`withKept`). Explore does not: see
 * `octoberSlice`.
 */
// Overridable only so the stitching can be exercised on a small corpus.
const PIECE = Number(process.env.OCTOBER_SLICE_PIECE) || OCTOBER_SLICE_PIECE;

export {
  FRESH_MS,
  BUCKET_MS,
  LOOKBACK,
  RENEW_BACK,
  CLAIM_SPREAD_MS,
} from "@/lib/data/sharedSlice";

/** What a surface gets of the corpus: Atlas's answer, or that it gave none. */
export type OctoberRead = SliceRead;

const seconds = (since: number) =>
  `${((performance.now() - since) / 1000).toFixed(1)} s`;

const store = sharedSlice({
  // M1878: the stamp became the slice's content, so the keys moved on.
  keys: {
    index: "october-slice-index-m1878",
    piece: "october-slice-piece-m1878",
  },
  slice: octoberSlice,
  piece: PIECE,
  label: "october",
});

/**
 * **The corpus October's front door reads** — `discoveryCandidates`, through
 * the shared slice on Vercel (`sharedSlice`, the store M1830/M1834 built here
 * and M1878 lifted out for Discovery). Its `candidates` hold only what
 * `octoberSlice` keeps; the pool reads nothing else from them (`slice.test.ts`
 * pins that). Whatever goes wrong with the shared slice falls back to the
 * direct read, which is exactly the read the door made before.
 */
export function octoberCandidates(): Promise<OctoberRead> {
  const read = store.read();
  if (!process.env.VERCEL) return read;
  return answerWithin(read, ANSWER_WITHIN_MS);
}

/**
 * **How long October waits for its corpus before it answers without it**
 * (M2069). A cold instance whose shared slice could not be stitched reads
 * Atlas's whole corpus (24–61 s measured on production, M2032), and the page
 * streams nothing meanwhile: the guardian's probe, which waits 25 s for each
 * read, called iamoctober.com unreachable on 2026-12-18 with M2039 twelve
 * hours live, and a person waits a minute on a dark page. Past this wait the
 * page answers that it cannot see what's on (the `Unanswered` line, never a
 * quiet month), and the fill goes on behind the answer (`sharedSlice` holds
 * it open), so the next look is warm. Under the probe's 25 s, with the
 * shell's own time to spare.
 */
export const ANSWER_WITHIN_MS = 20_000;

/** The read, or past `ms` an unanswered October that says how long it waited. */
export async function answerWithin(
  read: Promise<OctoberRead>,
  ms: number,
): Promise<OctoberRead> {
  const since = performance.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<OctoberRead>((resolve) => {
    timer = setTimeout(() => {
      const waited = seconds(since);
      console.warn(
        `[october] corpus still filling after ${waited}: answered without it, the fill goes on behind`,
      );
      resolve({
        candidates: [],
        outage: "unavailable",
        via: `still filling after ${waited}; answered without it, filling behind`,
      });
    }, ms);
  });
  try {
    return await Promise.race([read, late]);
  } finally {
    clearTimeout(timer);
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
