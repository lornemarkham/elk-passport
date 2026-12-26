import { DESTINATIONS } from "@/domain/mountain/destinations";
import { DISCOVERY_TOWNS } from "@/domain/discovery/towns";
import type { Scope } from "./candidates";
import type { Interest } from "./request";

/**
 * **Where a day can be planned, and what an experience brings to it** (M1983).
 *
 * The capability is Passport's, not SilverStar's: a scope is a place Atlas's
 * records are read around and how people get between them, and a theme is
 * what an Experience leans towards. Any page — a mountain, Christmas, Date
 * Night, Discovery — asks with `{ at, theme }` and gets the same planner.
 *
 * - **Mountains** (`destinations.ts`) are villages you walk, in their own
 *   circle (SilverStar, Big White, and any added later).
 * - **Towns** (Discovery's list) are places you drive between, 25 km around.
 */
export const THEMES = [
  "general",
  "christmas",
  "date-night",
  "family",
  "snow",
] as const;
export type Theme = (typeof THEMES)[number];

const LEANING: Record<Theme, readonly Interest[]> = {
  general: [],
  christmas: ["christmas", "lights"],
  "date-night": [],
  family: ["play"],
  snow: ["tubing", "skating"],
};

/** A town's planning circle: far enough for a day's drives, near enough to matter. */
export const TOWN_KM = 25;

export function scopeFor(
  at: string | undefined,
  theme: Theme = "general",
): Scope | undefined {
  const leaning = LEANING[theme];
  const mountain = DESTINATIONS.find((d) => d.id === at);
  if (mountain)
    return {
      id: mountain.id,
      name: mountain.name,
      origin: mountain.centre,
      withinKm: mountain.withinKm,
      travel: "walk",
      ...(mountain.timeZone ? { zone: mountain.timeZone } : {}),
      leaning,
    };
  const town = DISCOVERY_TOWNS.find((t) => t.id === at);
  if (town)
    return {
      id: town.id,
      name: town.name.replace(/, BC$/, ""),
      origin: { latitude: town.latitude, longitude: town.longitude },
      withinKm: TOWN_KM,
      travel: "drive",
      leaning,
    };
  return undefined;
}

/** Every scope id a request may move the day to (a model's closed set). */
export const SCOPE_IDS: readonly string[] = [
  ...DESTINATIONS.map((d) => d.id),
  ...DISCOVERY_TOWNS.map((t) => t.id),
];
