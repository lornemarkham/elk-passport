import type { Place } from "@/lib/data/types";

/**
 * **A place page earns a place in a search index; it is not given one.**
 *
 * Atlas holds thousands of entities and many are a name and a pin. A page for
 * one of those is thin: nothing a searcher could not get from a map, repeated
 * thousands of times under one domain, which is the pattern search engines
 * demote whole sites for. So a place is indexable only when the page can say
 * something real about it: a description of substance *and* at least one more
 * fact a traveller can act on.
 *
 * One predicate, used by both the sitemap (what we offer crawlers) and the
 * page's own `robots` metadata (what we tell them when they arrive anyway), so
 * the two can never disagree. A place that gains data (Atlas enriches
 * continuously) enters the sitemap on its own; none is hand-listed.
 */
export const MIN_DESCRIPTION_CHARS = 140;

export function placeIsIndexable(
  place: Pick<
    Place,
    | "name"
    | "description"
    | "imageUrl"
    | "address"
    | "hours"
    | "activities"
    | "keyFacts"
  >,
): boolean {
  if (!place.name?.trim()) return false;
  if ((place.description ?? "").trim().length < MIN_DESCRIPTION_CHARS)
    return false;
  const facts = [
    Boolean(place.imageUrl),
    Boolean(place.address?.trim()),
    Boolean(place.hours?.trim()),
    (place.activities?.length ?? 0) > 0,
    (place.keyFacts?.length ?? 0) >= 2,
  ].filter(Boolean).length;
  return facts >= 1;
}
