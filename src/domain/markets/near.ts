import { ALL_GUIDES, STOPS, guideIsIndexable, stopsOf } from "./guides";
import type { Guide, MarketId, Stop } from "./guides";

/**
 * **A named starting point inside a market, and what is close to it.**
 *
 * The first is Park Meadows, Lone Tree: the public business-area address the
 * Denver south-metro launch tests from (10350 Park Meadows Drive). It is a
 * public commercial address, not a person's. Distances are straight-line from
 * the stop's published coordinates, so a page says "as the crow flies": a
 * road distance or a drive time is a claim this data cannot back.
 */
export interface Origin {
  readonly slug: string;
  readonly market: MarketId;
  readonly name: string;
  readonly address: string;
  readonly lat: number;
  readonly lng: number;
  /** Stops inside this radius count as "close". */
  readonly closeKm: number;
}

export const ORIGINS: readonly Origin[] = [
  {
    slug: "park-meadows",
    market: "denver",
    name: "Park Meadows, Lone Tree",
    address: "10350 Park Meadows Drive, Lone Tree, Colorado",
    lat: 39.5626,
    lng: -104.8774,
    closeKm: 16,
  },
];

export const originBySlug = (market: string, slug: string) =>
  ORIGINS.find((o) => o.market === market && o.slug === slug);

export function kmBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface NearStop {
  readonly stop: Stop;
  readonly km: number;
}

/** Stops with coordinates in the origin's market, nearest first. */
export function stopsByDistance(origin: Origin): NearStop[] {
  return STOPS.filter(
    (s) => s.market === origin.market && s.lat != null && s.lng != null,
  )
    .map((stop) => ({
      stop,
      km: kmBetween(origin, { lat: stop.lat!, lng: stop.lng! }),
    }))
    .sort((a, b) => a.km - b.km);
}

export const closeStops = (origin: Origin): NearStop[] =>
  stopsByDistance(origin).filter((n) => n.km <= origin.closeKm);

/** Guides with a stop close to the origin, business ones first. */
export function guidesNear(origin: Origin): Guide[] {
  const close = new Set(closeStops(origin).map((n) => n.stop.id));
  return ALL_GUIDES.filter(
    (g) =>
      g.market === origin.market &&
      guideIsIndexable(g) &&
      stopsOf(g).some(({ stop }) => close.has(stop.id)),
  ).sort(
    (a, b) =>
      Number(b.theme === "business") - Number(a.theme === "business") ||
      a.title.localeCompare(b.title),
  );
}

export const kmLabel = (km: number): string =>
  km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
