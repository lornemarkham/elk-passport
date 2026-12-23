import type { MetadataRoute } from "next";
import { listPlaces } from "@/lib/data/atlas-repo";
import { placeIsIndexable } from "@/lib/seo/indexable";
import { siteUrl } from "@/lib/seo/site";
import { MUNICIPALITIES } from "@/domain/discovery/towns";
import { composeTownPage, townForPage } from "@/domain/towns/townPage";
import { townPool } from "@/lib/towns/pool";
import { MARKETS, composeMarket } from "@/domain/markets/markets";
import { ORIGINS } from "@/domain/markets/near";
import {
  ALL_GUIDES,
  guideIsIndexable,
  guidePath,
} from "@/domain/markets/guides";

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
  ["/off-the-beaten-path", 0.6],
  ["/off-the-beaten-path/avaware", 0.6],
];

const MAX_PLACES = 40_000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const doors = DOORS.map(([path, priority]) => ({
    url: siteUrl(path),
    changeFrequency: "daily" as const,
    priority,
  }));
  const [towns, markets, places] = await Promise.all([
    townPages(),
    marketPages(),
    placePages(),
  ]);
  return [...doors, ...towns, ...markets, ...guidePages(), ...places];
}

/**
 * Town pages that pass `townIsIndexable`, the same predicate the page's own
 * `robots` reads. None if Atlas cannot be read.
 */
async function townPages(): Promise<MetadataRoute.Sitemap> {
  try {
    const pool = await townPool();
    return MUNICIPALITIES.flatMap((candidate) => {
      const town = townForPage(candidate.id);
      if (!town || !composeTownPage(town, pool).indexable) return [];
      return [
        {
          url: siteUrl(`/places/in/${town.id}`),
          changeFrequency: "weekly" as const,
          priority: 0.7,
        },
      ];
    });
  } catch {
    return [];
  }
}

/**
 * Market pages (`/markets/denver`) that pass `composeMarket().indexable`: a
 * written, sourced lead and enough dated events across enough venues. None if
 * Atlas cannot be read, and none for a market Atlas holds too little of.
 */
async function marketPages(): Promise<MetadataRoute.Sitemap> {
  try {
    const pool = await townPool();
    const now = new Date();
    return MARKETS.flatMap((market) =>
      composeMarket(pool, market, now).indexable
        ? [
            {
              url: siteUrl(`/markets/${market.id}`),
              changeFrequency: "daily" as const,
              priority: 0.7,
            },
          ]
        : [],
    );
  } catch {
    return [];
  }
}

/**
 * Market guides and itineraries (`/markets/<market>/guides/...`): written,
 * sourced content that needs no Atlas read, so it is listed even when Atlas
 * cannot be reached. Same predicate as each page's own `robots`.
 */
function guidePages(): MetadataRoute.Sitemap {
  const hubs = MARKETS.map((m) => ({
    url: siteUrl(`/markets/${m.id}/guides`),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));
  const pages = ALL_GUIDES.filter(guideIsIndexable).map((g) => ({
    url: siteUrl(guidePath(g)),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  const near = ORIGINS.map((o) => ({
    url: siteUrl(`/markets/${o.market}/near/${o.slug}`),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
  return [...hubs, ...pages, ...near];
}

async function placePages(): Promise<MetadataRoute.Sitemap> {
  try {
    return (await listPlaces())
      .filter(placeIsIndexable)
      .slice(0, MAX_PLACES)
      .map((p) => ({
        url: siteUrl(`/places/${encodeURIComponent(p.id)}`),
        changeFrequency: "weekly" as const,
        priority: 0.5,
      }));
  } catch {
    return [];
  }
}
