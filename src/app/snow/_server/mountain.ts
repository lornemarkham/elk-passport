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

async function get(path: string): Promise<unknown | null> {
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
      return null;
    }
    return await res.json();
  } catch (error) {
    console.error(
      `[atlas] ${path} unreachable:`,
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

export interface AtlasMountain {
  readonly today: MountainToday | null;
  readonly village: Village | null;
  readonly directory: Directory | null;
}

export async function atlasMountain(id: string): Promise<AtlasMountain> {
  const base = `/mountains/${encodeURIComponent(id)}`;
  const [overview, webcams, village, activities, services] = await Promise.all([
    get(base),
    get(`${base}/webcams`),
    get(`${base}/village?withinKm=2.5&limit=100`),
    get(`${base}/activities`),
    get(`${base}/services`),
  ]);
  return {
    today: overview ? readMountain(overview, webcams) : null,
    village: village ? readVillage(village) : null,
    directory:
      activities || services ? readDirectory(activities, services) : null,
  };
}
