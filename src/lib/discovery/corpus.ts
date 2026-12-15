import "server-only";
import {
  discoveryCandidates,
  listDiscoveryCandidates,
} from "@/lib/data/atlas-repo";
import { sharedSlice, type SliceRead } from "@/lib/data/sharedSlice";
import type { DiscoveryCandidate } from "@/lib/data/types";

/**
 * **Discovery's corpus, shared between server instances** (M1878, after
 * M1874).
 *
 * `gohaveaday.com/` is `/discovery`, and it read the whole Atlas corpus
 * through this instance's memory alone. A cold instance sent the shell in
 * 0.2 s and then went silent for about 26 s while Atlas answered, so the
 * guardian's 25 s read timed out ("unreachable: The read operation timed
 * out", 2026-12-08 00:18Z and 2026-12-15 01:55Z, each cleared on the next
 * run). Nothing in Discovery had changed.
 *
 * This is October's remedy (M1830 / M1834): the plain corpus, all of it,
 * kept in the Data Cache as stamp-keyed immutable pieces behind a ten-minute
 * index (`sharedSlice`). A cold instance stitches the pieces instead of
 * asking Atlas, and a warm one answers from memory. The slice is the whole
 * corpus because the page sends the whole pool to the browser for instant
 * search; what it shows is decided after this, exactly as before.
 *
 * **What is not shared**: a page asked with `?age=` or `?on=`. Atlas answers
 * those with a different corpus (`suitability.forAge`, `schedule.onDate`),
 * so they read Atlas through this instance's memory as they always did, and
 * a cold one still waits for them. The guardian and the front door ask
 * neither.
 *
 * Off Vercel there is no store, and this is `listDiscoveryCandidates`.
 */

// 400 subjects per piece: the 2026-12-07 production corpus (10,013 subjects,
// 11.7 MB) cut into 26 pieces, the largest about 0.7 MB, well inside the
// Data Cache's 2 MB item limit (M1225), with a third of the reads that 150
// would take. Overridable so the stitching can be exercised on a small corpus.
const PIECE = Number(process.env.DISCOVERY_SLICE_PIECE) || 400;

const store = sharedSlice({
  keys: {
    index: "discovery-slice-index-m1878",
    piece: "discovery-slice-piece-m1878",
  },
  slice: (candidates) => candidates,
  piece: PIECE,
  label: "discovery",
});

/** What the page gets: the candidates, and how this instance came by them. */
export interface DiscoveryRead {
  readonly candidates: DiscoveryCandidate[];
  /** `SliceRead.via`, for `data-discovery-read`. Absent off Vercel and for `?age=` / `?on=`. */
  readonly via?: string;
}

/**
 * **The corpus Discovery reads.** It throws exactly when it threw before.
 * When the shared read says Atlas did not answer, this asks
 * `listDiscoveryCandidates` once more. That read serves a stale copy if this
 * instance holds one, and otherwise throws the failure to the page's error
 * boundary, as it always did.
 */
export async function discoveryPageCandidates(
  childAge?: number,
  on?: string,
): Promise<DiscoveryRead> {
  if (childAge !== undefined || on !== undefined || !process.env.VERCEL) {
    return { candidates: await listDiscoveryCandidates(childAge, on) };
  }
  const read = await store.read();
  if (read.outage) {
    return {
      candidates: await listDiscoveryCandidates(),
      ...(read.via ? { via: `${read.via}; read again` } : {}),
    };
  }
  return {
    candidates: read.candidates,
    ...(read.via ? { via: read.via } : {}),
  };
}

/**
 * **The same shared corpus, for a surface that says an outage instead of
 * throwing it** (M1899: SilverStar's village).
 *
 * On 2026-12-15 a cold production instance took 9.3 s over
 * `/snow/silverstar` and then printed "Atlas isn't answering for the
 * village": its village read was `discoveryCandidates()`, the whole corpus
 * from Atlas, and it missed the page's 9 s deadline. The next three reads,
 * warm, took about a second and listed 27 cards. Atlas had answered; the
 * instance had not waited long enough.
 *
 * This is the store above, not a second one, on purpose. The front door and
 * the guardian keep its index fresh every few minutes, so a cold instance on
 * a quieter page finds pieces to stitch; a store of the village's own would
 * be cut only when a warm instance happened to serve the mountain.
 *
 * When the shared read says Atlas did not answer, this asks
 * `discoveryCandidates` once more (a stale copy if the instance holds one,
 * otherwise the outage, said). Off Vercel it is `discoveryCandidates`.
 */
export async function discoveryPool(): Promise<SliceRead> {
  if (!process.env.VERCEL) return discoveryCandidates();
  const read = await store.read();
  if (!read.outage) return read;
  const again = await discoveryCandidates();
  return { ...again, ...(read.via ? { via: `${read.via}; read again` } : {}) };
}
