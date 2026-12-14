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
 * the pool never reads, so leaving it behind changes no answer. Home and My
 * October (M1831) read the same slice and look a person's kept things up by
 * id in it; a kept Place has no date, so those few are topped up from a
 * direct read (`withKept`). Explore stays on the whole corpus: its keyword
 * lens finds mostly undated Organizations (23 of pumpkin-day's 24 on the
 * 2026-12-08 production corpus), so the slice would change its answers.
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
  const stated = new Set(
    EDITORIAL_COLLECTIONS.flatMap((c) => c.members.map((m) => m.atlasEntityId)),
  );
  const seeds: string[] = [];
  for (const candidate of candidates) {
    const experience = candidateToExperience(candidate);
    const dated =
      Boolean(experience.startTime) || daysOn(experience).length > 0;
    if (dated || stated.has(candidate.id)) seeds.push(candidate.id);
  }
  return withReferents(seeds, candidates);
}

/** The subjects one candidate refers to: where it happens, what it is part of. */
export function referredTo(candidate: DiscoveryCandidate): string[] {
  const experience = candidateToExperience(candidate);
  const ids: string[] = [];
  if (experience.venue?.placeId) ids.push(experience.venue.placeId);
  if (experience.partOf?.id) ids.push(experience.partOf.id);
  return ids;
}

/**
 * **The seeds, and what they refer to, in corpus order.** A show inside a
 * festival inside a venue is named by the festival and placed by the venue,
 * however many hops that is (`headOf` walks them all), so the walk follows
 * every hop. An id the corpus does not hold is passed over. Corpus order, so
 * what is kept reads exactly as the whole did.
 */
export function withReferents(
  seeds: Iterable<string>,
  candidates: readonly DiscoveryCandidate[],
): DiscoveryCandidate[] {
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const kept = new Set<string>();
  const pending = [...seeds];
  while (pending.length > 0) {
    const id = pending.pop()!;
    if (kept.has(id)) continue;
    const candidate = byId.get(id);
    if (!candidate) continue;
    kept.add(id);
    pending.push(...referredTo(candidate));
  }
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
