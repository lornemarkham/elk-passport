import "server-only";
import type { Experience } from "@/domain/experience/types";
import { listDiscoveryCandidates } from "@/lib/data/atlas-repo";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";

/**
 * The pool a town page is composed from: Discovery's own corpus read (the
 * same cached Atlas request, so a town page costs no extra Atlas work when
 * Discovery is warm), through the same hygiene, so nothing over and no
 * stand-in photograph reaches a town page either.
 */
export async function townPool(now = new Date()): Promise<Experience[]> {
  const candidates = await listDiscoveryCandidates();
  return forDiscoveryPool(candidates.map(candidateToExperience), now);
}
