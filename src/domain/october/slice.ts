import type { DiscoveryCandidate } from "@/lib/data/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { EDITORIAL_COLLECTIONS } from "@/domain/collections/editorial";
import { daysOn } from "@/domain/october/calendar";

/**
 * **What October's front door keeps of the Atlas corpus** (M1830).
 *
 * `/october/discover` — the root of `iamoctober.com` — reads the whole
 * corpus to build its possibility pool (`octoberPool`), and what the pool
 * takes from it is bounded: every subject with a date to its name (an Event,
 * or a Thing whose evidence names days — `daysOn`), the members a human put
 * in an editorial collection, and whatever those refer to. The venue a
 * subject happens at gives its coordinates and its subtype; the whole it is
 * one part of (`partOf`) is the card a lane names instead of its parts.
 * Everything else — the Organizations and Places with no claim on any day —
 * the pool never reads, so leaving it behind changes no answer.
 *
 * Deliberately not bounded to October or to today: one slice serves every
 * surface's windows whatever the clock says, and a fill is shared rather than
 * cut per day. Measured 2026-12-14 on the 2026-12-08 production corpus
 * (10,051 subjects, 11.7 MB): 4,248 subjects and 6.6 MB; on the 2026-10-11
 * fixture (2,979 / 7.0 MB): 547 / 1.4 MB.
 */
export function octoberSlice(
  candidates: readonly DiscoveryCandidate[],
): DiscoveryCandidate[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const stated = new Set(
    EDITORIAL_COLLECTIONS.flatMap((c) => c.members.map((m) => m.atlasEntityId)),
  );
  const kept = new Map<string, DiscoveryCandidate>();
  const referenced: string[] = [];
  for (const candidate of candidates) {
    const experience = candidateToExperience(candidate);
    const dated =
      Boolean(experience.startTime) || daysOn(experience).length > 0;
    if (!dated && !stated.has(candidate.id)) continue;
    kept.set(candidate.id, candidate);
    if (experience.venue?.placeId) referenced.push(experience.venue.placeId);
    if (experience.partOf?.id) referenced.push(experience.partOf.id);
  }
  // What the kept subjects refer to, and what those refer to in turn: a show
  // inside a festival inside a venue is named by the festival and placed by
  // the venue, however many hops that is (`headOf` walks them all).
  while (referenced.length > 0) {
    const id = referenced.pop()!;
    if (kept.has(id)) continue;
    const candidate = byId.get(id);
    if (!candidate) continue;
    kept.set(id, candidate);
    const experience = candidateToExperience(candidate);
    if (experience.venue?.placeId) referenced.push(experience.venue.placeId);
    if (experience.partOf?.id) referenced.push(experience.partOf.id);
  }
  // Corpus order, so the slice reads exactly as the whole did.
  return candidates.filter((c) => kept.has(c.id));
}

/**
 * **How many subjects one stored piece of the shared slice holds.** One
 * Data Cache item holds at most 2 MB and Vercel silently declines anything
 * larger (`christmas/_server/corpus.ts`, M1225); the largest piece of this
 * many was 246 KB on the 2026-12-08 production corpus, 376 KB on the
 * 2026-10-11 fixture. The whole slice is bound by nothing here.
 */
export const OCTOBER_SLICE_PIECE = 150;
