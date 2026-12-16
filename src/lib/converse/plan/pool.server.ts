import "server-only";
import { discoveryPool } from "@/lib/discovery/corpus";
import type { DiscoveryCandidate } from "@/lib/data/types";
import type { Experience } from "@/domain/experience/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";

/**
 * **What a planned day is chosen from** (M1983): the corpus the mountain
 * pages and Discovery already share (`discoveryPool`, the shared slice on
 * Vercel — a cold instance stitches pieces instead of waiting on Atlas,
 * M1899), mapped and cleaned by Discovery's own hygiene (nothing over, no
 * stand-in photographs). Mapped once per corpus read and day.
 */
const mapped = new WeakMap<
  readonly DiscoveryCandidate[],
  { day: string; pool: Experience[] }
>();

export async function planPool(
  today: string,
  now: Date,
): Promise<{ pool: Experience[]; outage: boolean }> {
  const read = await discoveryPool();
  if (read.outage) return { pool: [], outage: true };
  const known = mapped.get(read.candidates);
  if (known && known.day === today) return { pool: known.pool, outage: false };
  const pool = forDiscoveryPool(
    read.candidates.map(candidateToExperience),
    now,
  );
  mapped.set(read.candidates, { day: today, pool });
  return { pool, outage: false };
}
