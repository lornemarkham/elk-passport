import "server-only";
import { ATLAS_BASE_URL, atlasAuthHeaders } from "@/lib/data/atlasAuth";
import {
  readDirectory,
  readMountain,
  readVillage,
  type Directory,
  type MountainToday,
  type Village,
} from "@/domain/snow/mountainRead";

/**
 * **A mountain, from Atlas's mountain routes (`mountain/1`, Atlas ADR 132).**
 *
 * Five small reads, each answered or not on its own: a camera list that fails
 * must not take the snow report with it. A section Atlas did not answer is
 * `null` and the page says so; nothing is substituted. The overview carries
 * the live reading with its own age, so Passport never works out freshness.
 *
 * Kept for two minutes: a reading is valid for ninety, and a page of snow
 * conditions that waits on Atlas for every visitor is not worth the second.
 */
const REVALIDATE_S = 120;
const TIMEOUT_MS = 10_000;
/**
 * The longest a visitor waits on Atlas for this page. The fetch itself may run
 * on to TIMEOUT_MS (so it can still fill the cache for the next visitor), but
 * the page stops waiting here and says Atlas isn't answering.
 */
export const PAGE_DEADLINE_MS = 2_500;

/** Resolve to `fallback` if `work` has not settled within `ms`. */
export function withDeadline<T>(
  work: Promise<T>,
  ms: number,
  fallback: () => T,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback()), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Why a read gave nothing: the route is not served yet, or a fault. */
type Miss = "absent" | "fault";

async function get(
  path: string,
  miss?: (why: Miss) => void,
): Promise<unknown | null> {
  try {
    const res = await fetch(`${ATLAS_BASE_URL}${path}`, {
      headers: atlasAuthHeaders(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: REVALIDATE_S },
    });
    if (!res.ok) {
      // 404 is "this Atlas does not serve mountains yet"; anything else is a
      // fault. Neither reaches the page as a word about a credential.
      console.error(`[atlas] ${path} answered ${res.status}`);
      miss?.(res.status === 404 ? "absent" : "fault");
      return null;
    }
    return await res.json();
  } catch (error) {
    console.error(
      `[atlas] ${path} unreachable:`,
      error instanceof Error ? error.message : error,
    );
    miss?.("fault");
    return null;
  }
}

export interface AtlasMountain {
  /**
   * What the overview route did. `not-yet` (404) is an Atlas that does not
   * serve mountains yet: the page says live conditions arrive soon. `fault`
   * is an Atlas that should have answered and didn't.
   */
  readonly route: "answered" | "not-yet" | "fault";
  readonly today: MountainToday | null;
  readonly village: Village | null;
  readonly directory: Directory | null;
}

export async function atlasMountain(
  id: string,
  deadlineMs: number = PAGE_DEADLINE_MS,
): Promise<AtlasMountain> {
  const base = `/mountains/${encodeURIComponent(id)}`;
  let overviewMiss: Miss | undefined;
  // Each read has its own deadline: a hung camera list must not hold the rest.
  const read = (
    path: string,
    miss?: (why: Miss) => void,
  ): Promise<unknown | null> =>
    withDeadline(get(path, miss), deadlineMs, () => {
      console.error(
        `[atlas] ${path} slower than ${deadlineMs} ms; not waiting`,
      );
      miss?.("fault");
      return null;
    });
  const [overview, webcams, village, activities, services] = await Promise.all([
    read(base, (why) => (overviewMiss = why)),
    read(`${base}/webcams`),
    read(`${base}/village?withinKm=2.5&limit=100`),
    read(`${base}/activities`),
    read(`${base}/services`),
  ]);
  const today = overview ? readMountain(overview, webcams) : null;
  return {
    route: today ? "answered" : overviewMiss === "absent" ? "not-yet" : "fault",
    today,
    village: village ? readVillage(village) : null,
    directory:
      activities || services ? readDirectory(activities, services) : null,
  };
}
