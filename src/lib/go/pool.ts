import type { DiscoveryCandidate } from "@/lib/data/types";
import type { Experience } from "@/domain/experience/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { defaultFeed } from "@/domain/discovery/defaultFeed";

/**
 * **What a day is chosen from**, one policy for `/go` and for the paper.
 *
 * The same feed policy Discovery applies — a typo'd parking lot is not a
 * stop on anybody's afternoon — plus anything the person chose (`chosen`)
 * that the policy leaves out: an Activity found by search is still somebody's
 * choice. A description that only repeats the short one is dropped, because
 * `/go` serialises this pool to the browser.
 *
 * `/go/print` judges "what is missing" against this same set
 * (`buildDay`'s `catalogue`), so the paper says what the screen said.
 */
export function dayPool(
  candidates: readonly DiscoveryCandidate[],
  chosen: readonly string[],
): Experience[] {
  const all = candidates.map(candidateToExperience);
  const feed = defaultFeed(all);
  const extra = all.filter(
    (e) => chosen.includes(e.id) && !feed.some((f) => f.id === e.id),
  );
  return [...feed, ...extra].map((e) =>
    e.description === e.shortDescription
      ? ({ ...e, description: undefined } as typeof e)
      : e,
  );
}

/**
 * **The pool as `/go` sends it to the browser** — the same places, without the
 * two things the day never reads there and which were a third of the page:
 * Atlas's `presentationImage` (the day shows `heroMedia`; the licence, source
 * and caption of a category picture were 4.3 MB of the 19 MB `/go` sent,
 * measured on production 2026-11-12) and `geography.evidence`, the records
 * behind a position that nothing in the product UI reads (1.1 MB). Everything
 * `buildDay`, the plan and the paper read — coordinates, locality, area,
 * schedule statements, environment, knowledge — is kept.
 *
 * Only for what is serialised. Server-side readers (`/go/print`, proposals)
 * keep the whole `dayPool`.
 */
export function forTheBrowser(pool: readonly Experience[]): Experience[] {
  return pool.map((e) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { presentationImage, geography, environment, ...rest } = e;
    const slim: Experience = { ...rest };
    if (geography) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { evidence, ...place } = geography;
      slim.geography = place;
    }
    if (environment) {
      // The day reads `setting`, `rain`, `statements` and `exposure.value`.
      // `season` (the per-day "generally suitable" note on every place) and
      // the rule/evidence prose behind `exposure` were 2.9 MB of a 25 MB
      // page that timed out a phone's page load (QA-84e63b14151e33b8).
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { season, exposure, ...kept } =
        environment as typeof environment & {
          season?: unknown;
        };
      slim.environment = {
        ...kept,
        ...(exposure ? { exposure: { value: exposure.value } } : {}),
      } as typeof environment;
    }
    return slim;
  });
}
