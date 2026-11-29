import "server-only";
import { listDiscoveryCandidates } from "@/lib/data/atlas-repo";
import type { DiscoveryCandidate } from "@/lib/data/types";
import type { Experience } from "@/domain/experience/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";

/**
 * **What a conversation answers from**: Discovery's own pool — the same
 * cached corpus read, the same mapper, the same hygiene (nothing over, no
 * stand-in photographs; owner brief M817). Kept server-side, so a phone is
 * sent eight cards rather than the 19 MB Discovery serialises.
 *
 * The mapped pool is remembered per corpus read (the cache hands back the same
 * array until it refreshes) and per day, so a turn maps nothing.
 */
const mapped = new WeakMap<
  readonly DiscoveryCandidate[],
  { day: string; pool: Experience[] }
>();

export async function conversationPool(
  today: string,
  now: Date,
  /**
   * A child's age, where somebody has said one: Atlas then adds its own
   * verdict on that age to every candidate (`suitability.forAge`). Cached per
   * age by the repo; never defaulted.
   */
  childAge?: number,
): Promise<Experience[]> {
  const candidates = await listDiscoveryCandidates(childAge, today);
  const known = mapped.get(candidates);
  if (known && known.day === today) return known.pool;
  const pool = forDiscoveryPool(candidates.map(candidateToExperience), now);
  mapped.set(candidates, { day: today, pool });
  return pool;
}
