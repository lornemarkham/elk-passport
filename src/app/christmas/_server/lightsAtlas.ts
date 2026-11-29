import "server-only";
import { christmasFinds, christmasPool } from "./corpus";
import { activityByKey, activityEvidence } from "@/domain/discovery/activities";
import { favouritesNear } from "@/domain/featured/locals";
import {
  dedupe,
  type Refresh,
  type RefreshKind,
} from "@/domain/christmas/lights/refresh";
import { DEFAULT_KM } from "@/domain/christmas/discover";
import { inArea } from "@/domain/christmas/lights/model";
import { CONFIDENCE_LABEL } from "@/domain/christmas/when";
import { subjectHref } from "@/domain/experience/destination";

/** A Christmas thing Atlas holds, with a point Atlas states, inside the map. */
export interface FestiveStop {
  readonly id: string;
  readonly name: string;
  readonly at: { readonly lat: number; readonly lng: number };
  readonly line: string;
  readonly href: string;
  readonly theme: string;
  readonly emoji: string;
}

const THEME_EMOJI: Record<string, string> = {
  markets: "🛍️",
  lights: "✨",
  santa: "🎅",
  festivals: "🎉",
  shows: "🎭",
  food: "☕",
  winter: "⛸️",
};

/**
 * **Markets, Santa and festive food from Atlas**, for the map and the tour —
 * only where Atlas states a coordinate inside the five towns' box and its
 * dates are not last year's. Passport places nothing itself.
 */
export async function festiveStops(today: string): Promise<{
  stops: FestiveStop[];
  outage: boolean;
}> {
  const { finds, outage } = await christmasFinds(
    { km: DEFAULT_KM, ages: [] },
    today,
  );
  const stops: FestiveStop[] = [];
  for (const f of finds) {
    if (!f.reading.christmas || f.when.confidence === "past") continue;
    const e = f.experience;
    const c = e.geography?.coordinates;
    const lng = c?.[0] ?? e.location?.longitude;
    const lat = c?.[1] ?? e.location?.latitude;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    const at = { lat, lng };
    if (!inArea(at)) continue;
    stops.push({
      id: `atlas:${e.id}`,
      name: e.title,
      at,
      line: [f.when.line, CONFIDENCE_LABEL[f.when.confidence]]
        .filter(Boolean)
        .join(" · "),
      href: subjectHref(e.kind, e.id),
      theme: f.reading.themes[0] ?? "markets",
      emoji: THEME_EMOJI[f.reading.themes[0] ?? ""] ?? "🎁",
    });
  }
  return { stops, outage: !!outage };
}

/**
 * **Somewhere warm to stop, from Atlas and our own picks** (M1179): cafés,
 * restaurants, pubs and breweries Atlas places inside the map, with the
 * publisher's own hours where it holds them, our local favourites, and
 * festive food listings with this year's dates. The tour builder offers the
 * ones near its route (`suggestAlong`); nothing is described as open that
 * does not say so itself.
 */
export async function refreshmentStops(today: string): Promise<Refresh[]> {
  const { experiences } = await christmasPool({
    at: "vernon",
    km: 60,
    ages: [],
  });
  const kinds: [string, RefreshKind][] = [
    ["coffee", "coffee"],
    ["bars", "pub"],
    ["breweries", "pub"],
    ["restaurants", "food"],
  ];
  const list: Refresh[] = [];
  for (const e of experiences) {
    const hit = kinds.find(([key]) => {
      const a = activityByKey(key as never);
      return a && activityEvidence(e, a).length > 0;
    });
    if (!hit) continue;
    const c = e.geography?.coordinates;
    const lng = c?.[0] ?? e.location?.longitude;
    const lat = c?.[1] ?? e.location?.latitude;
    if (typeof lat !== "number" || typeof lng !== "number") continue;
    if (!inArea({ lat, lng })) continue;
    const statements = e.schedule?.statements;
    list.push({
      id: `rest:${e.id}`,
      name: e.title,
      at: { lat, lng },
      kind: hit[1],
      href: subjectHref(e.kind, e.id),
      ...(statements?.length ? { statements } : {}),
    });
  }
  for (const { favourite: f } of favouritesNear(
    "christmas",
    { latitude: 50.267, longitude: -119.272 },
    60,
  ))
    list.unshift({
      id: `rest:fav-${f.slug}`,
      name: f.name,
      at: { lat: f.at.value.latitude, lng: f.at.value.longitude },
      kind: "pub",
      href: `/favourites/${f.slug}`,
      favourite: true,
    });
  const { stops } = await festiveStops(today).catch(() => ({ stops: [] }));
  for (const s of stops)
    if (s.theme === "food" && s.line.includes(CONFIDENCE_LABEL.dated))
      list.push({
        id: s.id.replace(/^atlas:/, "rest:"),
        name: s.name,
        at: s.at,
        kind: "festive",
        href: s.href,
        line: s.line,
      });
  return dedupe(list);
}
