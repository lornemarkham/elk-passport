import type { LatLng } from "./model";
import { metres } from "./actions";
import { clockWords, statedCloseOn } from "@/domain/occasion/hours";
import type { Experience } from "@/domain/experience/types";

/**
 * **Refreshment stops on a lights tour** (M1179): somewhere warm to stop
 * between displays — hot chocolate, coffee, a meal, a pub, a festive
 * offering — suggested only where it is near the actual route and not known
 * to be shut. Hours come from the place's own published sentences
 * (`statedCloseOn`); where there are none the stop says "hours not listed"
 * and is never described as open. Pure.
 */

export type RefreshKind = "coffee" | "food" | "pub" | "festive";

export const REFRESH_LABEL: Record<RefreshKind, string> = {
  coffee: "Coffee & hot drinks",
  food: "Food",
  pub: "Pub",
  festive: "Festive treat",
};
export const REFRESH_EMOJI: Record<RefreshKind, string> = {
  coffee: "☕",
  food: "🍽️",
  pub: "🍺",
  festive: "🍪",
};

export interface Refresh {
  /** `rest:<atlas id>` — a tour link can name it. */
  readonly id: string;
  readonly name: string;
  readonly at: LatLng;
  readonly kind: RefreshKind;
  readonly href: string;
  /** Atlas's own opening-hours sentences, where it holds any. */
  readonly statements?: NonNullable<Experience["schedule"]>["statements"];
  /** Chosen by us, not found in the pool. */
  readonly favourite?: boolean;
  /** For a festive offering: its own dates, in Atlas's words. */
  readonly line?: string;
}

/** How far from the route a stop may be, in metres. */
export const ROUTE_REACH_M = 1500;
/** A tour is taken after dark: the evening a family sets out. */
export const TOUR_START = 17 * 60;
/** Open for at least this long after arriving. */
const STAY_MIN = 30;

/** Shortest distance from `p` to the polyline, metres. */
export function metresToRoute(route: readonly LatLng[], p: LatLng): number {
  if (route.length === 0) return Infinity;
  if (route.length === 1) return metres(route[0]!, p);
  // Local flat projection around p: accurate to a few metres at town scale.
  const kx = Math.cos((p.lat * Math.PI) / 180) * 111_320;
  const ky = 110_540;
  const xy = (q: LatLng) => ({
    x: (q.lng - p.lng) * kx,
    y: (q.lat - p.lat) * ky,
  });
  let best = Infinity;
  for (let i = 0; i < route.length - 1; i++) {
    const a = xy(route[i]!);
    const b = xy(route[i + 1]!);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t =
      len2 === 0 ? 0 : Math.max(0, Math.min(1, (-a.x * dx + -a.y * dy) / len2));
    best = Math.min(best, Math.hypot(a.x + t * dx, a.y + t * dy));
  }
  return best;
}

export type Opening =
  | { readonly state: "closed"; readonly text: string }
  | { readonly state: "open"; readonly text: string }
  | { readonly state: "unknown"; readonly text: string };

const weekdayName = (day: string) =>
  new Intl.DateTimeFormat("en-CA", { weekday: "long", timeZone: "UTC" }).format(
    new Date(`${day}T12:00:00Z`),
  );

/**
 * Is it open on `day` when a tour arrives (`arriveMin`, minutes after
 * midnight)? "open" only when its own hours say so.
 */
export function openingOn(
  r: Pick<Refresh, "statements">,
  day: string,
  arriveMin: number = TOUR_START,
): Opening {
  const unknown: Opening = {
    state: "unknown",
    text: "Hours not listed — check before you go",
  };
  if (!r.statements?.length) return unknown;
  const close = statedCloseOn(
    { schedule: { stated: "stated", statements: r.statements } } as Experience,
    day,
  );
  if (!close) return unknown;
  if (close.closed)
    return { state: "closed", text: `Closed ${weekdayName(day)}` };
  // After midnight ("till 1:00 am") is open all evening.
  const late = close.minutes < 4 * 60;
  if (!late && close.minutes < arriveMin + STAY_MIN)
    return {
      state: "closed",
      text: `Closes ${clockWords(close.minutes)} ${weekdayName(day)}`,
    };
  return {
    state: "open",
    text: `Open till ${clockWords(close.minutes)} ${weekdayName(day)}, by its own hours`,
  };
}

/** Where in `path` a stop adds the least distance. */
export function bestInsertion(
  from: LatLng,
  path: readonly LatLng[],
  p: LatLng,
): number {
  const pts = [from, ...path];
  let best = 0;
  let cost = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1];
    const added = b ? metres(a, p) + metres(p, b) - metres(a, b) : metres(a, p);
    if (added < cost) {
      cost = added;
      best = i;
    }
  }
  return best; // insert at index `best` of `path`
}

export interface Suggestion {
  readonly refresh: Refresh;
  /** Metres from the route. */
  readonly offRoute: number;
  readonly opening: Opening;
  /** Index in the tour's stops to insert at. */
  readonly at: number;
}

/**
 * **What to offer along a route**: near it, not known shut, hours-stated
 * first, then ours and festive offerings, then nearest. Never one already on
 * the tour.
 */
export function suggestAlong(
  from: LatLng,
  path: readonly LatLng[],
  pool: readonly Refresh[],
  day: string,
  opts: {
    readonly have?: ReadonlySet<string>;
    readonly kind?: RefreshKind;
    readonly limit?: number;
    readonly arriveMin?: number;
  } = {},
): Suggestion[] {
  const route = [from, ...path];
  const out: Suggestion[] = [];
  for (const r of pool) {
    if (opts.have?.has(r.id)) continue;
    if (opts.kind && r.kind !== opts.kind) continue;
    const off = metresToRoute(route, r.at);
    if (off > ROUTE_REACH_M) continue;
    const opening = openingOn(r, day, opts.arriveMin);
    if (opening.state === "closed") continue;
    out.push({
      refresh: r,
      offRoute: Math.round(off),
      opening,
      at: bestInsertion(from, path, r.at),
    });
  }
  const rank = (s: Suggestion) =>
    (s.opening.state === "open" ? 0 : 4) +
    (s.refresh.favourite ? 0 : 1) +
    (s.refresh.kind === "festive" ? 0 : 1);
  return out
    .sort((a, b) => rank(a) - rank(b) || a.offRoute - b.offRoute)
    .slice(0, opts.limit ?? 6);
}

/** Alike enough to be one place: the same name within 150 m. */
const keyOf = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, "");
export function dedupe(list: readonly Refresh[]): Refresh[] {
  const kept: Refresh[] = [];
  for (const r of list) {
    const twin = kept.find(
      (k) => keyOf(k.name) === keyOf(r.name) && metres(k.at, r.at) < 150,
    );
    if (!twin) kept.push(r);
    // Prefer the twin that knows its hours.
    else if (!twin.statements?.length && r.statements?.length)
      kept[kept.indexOf(twin)] = {
        ...r,
        ...(twin.favourite ? { favourite: true as const } : {}),
      };
  }
  return kept;
}
