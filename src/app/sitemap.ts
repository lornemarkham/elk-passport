import type { MetadataRoute } from "next";
import { listPlaces } from "@/lib/data/atlas-repo";
import { placeIsIndexable } from "@/lib/seo/indexable";
import { siteUrl } from "@/lib/seo/site";

/**
 * `/sitemap.xml`: the public front doors, then every Atlas place whose page
 * has something real to say (`placeIsIndexable`). Nothing is hand-listed per
 * place, so enriching Atlas grows the sitemap on its own and a thin entity
 * never enters it. Private and per-person pages are never listed (see
 * `robots.ts`); Hockey publishes its own at `/hockey/sitemap.xml`.
 *
 * If Atlas cannot be read the front doors are still served: a sitemap that
 * 500s is worse for a crawler than a short one.
 */
export const revalidate = 21600;

const DOORS: readonly [path: string, priority: number][] = [
  ["/", 1],
  ["/discovery", 0.9],
  ["/christmas", 0.9],
  ["/christmas/lights", 0.8],
  ["/christmas/advent", 0.7],
  ["/christmas/movies", 0.7],
  ["/snow/silverstar", 0.8],
  ["/snow/silverstar/explore", 0.7],
  ["/snow/mountains", 0.6],
  ["/local", 0.6],
];

const MAX_PLACES = 40_000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const doors = DOORS.map(([path, priority]) => ({
    url: siteUrl(path),
    changeFrequency: "daily" as const,
    priority,
  }));
  try {
    const places = (await listPlaces())
      .filter(placeIsIndexable)
      .slice(0, MAX_PLACES)
      .map((p) => ({
        url: siteUrl(`/places/${encodeURIComponent(p.id)}`),
        changeFrequency: "weekly" as const,
        priority: 0.5,
      }));
    return [...doors, ...places];
  } catch {
    return doors;
  }
}
