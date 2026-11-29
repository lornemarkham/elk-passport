import type { Experience } from "@/domain/experience/types";
import { distanceKm } from "@/lib/environment/geo";
import { activityByKey, activityEvidence } from "@/domain/discovery/activities";
import { distanceTo } from "@/domain/discovery/proximity";
import { clockWords, statedCloseOn } from "@/domain/occasion/hours";
import { isLightDisplay, onThatDay, type PinView } from "./lights/model";
import { bestOf } from "./lights/rank";
import { addDays } from "./when";
import { titleKey } from "./discover";
import { hasChristmasCardPicture as hasCardPicture } from "./pictures";

/**
 * **What else is near, beside Atlas's Christmas listings** (owner brief
 * "Christmas discovery UX repair", 2026-11-22):
 *
 * ```
 * lights on        the community map's displays, confirmed lit this
 *                  season by a person, on the days asked
 * popular nearby   displays families rated — the only popularity evidence
 *                  Passport holds; nothing is ranked "popular" without it
 * dining           restaurants within reach that are not shut on the day
 *                  asked, before or after whatever the day holds; hours
 *                  are their own or "not listed", never guessed
 * ```
 *
 * Movies are deliberately absent: Atlas holds no showtimes, and a cinema
 * being open is not a film being on.
 */

type Point = { readonly latitude: number; readonly longitude: number };

export interface PinNear {
  readonly pin: PinView;
  readonly km: number;
}

/** Displays rated by at least this many people may be called popular. */
export const POPULAR_RATINGS = 3;
const POPULAR_SHELF = 6;
const LIGHTS_SHELF = 12;

function daysIn(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to && out.length < 14; d = addDays(d, 1)) out.push(d);
  return out;
}

export function lightsNear(
  pins: readonly PinView[],
  origin: Point,
  km: number,
  days?: { readonly from: string; readonly to: string },
): { readonly on: readonly PinNear[]; readonly popular: readonly PinNear[] } {
  const inside = new Map<string, number>();
  for (const p of pins) {
    if (p.status !== "approved" || !isLightDisplay(p.kind)) continue;
    const d = distanceKm(origin, { latitude: p.at.lat, longitude: p.at.lng });
    if (d <= km) inside.set(p.id, d);
  }
  const near = pins.filter((p) => inside.has(p.id));
  const withKm = (pin: PinView) => ({ pin, km: inside.get(pin.id)! });
  const popular = bestOf(
    near,
    (v) => (v.rating?.count ?? 0) >= POPULAR_RATINGS,
    POPULAR_SHELF,
  ).map(withKm);
  // Lit this season, and — where days were asked — on one of them.
  const on = near
    .filter(
      (p) =>
        p.season === "lit" &&
        (!days || daysIn(days.from, days.to).some((d) => onThatDay(p, d))),
    )
    .map(withKm)
    .sort((a, b) => a.km - b.km)
    .slice(0, LIGHTS_SHELF);
  return { on, popular };
}

export interface Dining {
  readonly experience: Experience;
  readonly km: number;
  /** What its own published hours say for the day, or that they are not listed. */
  readonly hours: string;
  /** Its published hours cover the day; false is "hours not listed". */
  readonly stated: boolean;
}

/** A restaurant that shuts before this has no meal left for an evening out. */
const EARLIEST_CLOSE = 16 * 60;
/** Cards in the row; the rest is "View all restaurants". */
export const DINING_ROW = 12;

/** Whether two records are one restaurant: the same name, in the same place. */
function sameRestaurant(a: Experience, b: Experience): boolean {
  if (titleKey(a.title) !== titleKey(b.title)) return false;
  const ca = a.geography?.coordinates;
  const cb = b.geography?.coordinates;
  if (ca && cb)
    return (
      distanceKm(
        { latitude: ca[1]!, longitude: ca[0]! },
        { latitude: cb[1]!, longitude: cb[0]! },
      ) <= 2
    );
  return (
    (a.geography?.locality ?? "").toLowerCase() ===
    (b.geography?.locality ?? "").toLowerCase()
  );
}

/**
 * **Somewhere to eat before or after** (M1179, "Make an evening of it").
 * Every restaurant within reach that is not shut on the day, the ones whose
 * published hours say they are open first, then nearest. There is no hour
 * after which dinner counts: a family might eat before the lights or after
 * the show. A restaurant whose hours Atlas does not hold is still offered,
 * and says so — "hours not listed" — rather than being hidden or guessed
 * open. One restaurant is one card: Atlas keeps a venue and its organisation
 * as separate records, and the one with the hours (then the picture) is kept.
 */
export function diningNear(
  experiences: readonly Experience[],
  origin: Point,
  km: number,
  day: string | undefined,
): readonly Dining[] {
  const restaurants = activityByKey("restaurants");
  if (!restaurants) return [];
  const weekday = day
    ? new Intl.DateTimeFormat("en-CA", {
        weekday: "long",
        timeZone: "UTC",
      }).format(new Date(`${day}T12:00:00Z`))
    : undefined;
  const found: Dining[] = [];
  for (const e of experiences) {
    if (activityEvidence(e, restaurants).length === 0) continue;
    const d = distanceTo(e, origin);
    if (d === undefined || d > km) continue;
    if (
      day &&
      e.schedule?.onDate?.date === day &&
      e.schedule.onDate.reading === "not-on"
    )
      continue;
    const close = day ? statedCloseOn(e, day) : undefined;
    if (close?.closed) continue;
    if (close && close.minutes >= 4 * 60 && close.minutes < EARLIEST_CLOSE)
      continue;
    found.push({
      experience: e,
      km: d,
      stated: Boolean(close),
      hours: close
        ? `Open till ${clockWords(close.minutes)} ${weekday}, by its own hours`
        : "Hours not listed — check before you go",
    });
  }
  const rank = (a: Dining, b: Dining) =>
    Number(b.stated) - Number(a.stated) ||
    Number(hasCardPicture(b.experience)) -
      Number(hasCardPicture(a.experience)) ||
    a.km - b.km;
  const kept: Dining[] = [];
  for (const r of [...found].sort(rank))
    if (!kept.some((k) => sameRestaurant(k.experience, r.experience)))
      kept.push(r);
  return kept.sort(
    (a, b) => Number(b.stated) - Number(a.stated) || a.km - b.km,
  );
}

/**
 * What a card needs of a restaurant, to go to the visitor's phone: the
 * description cut to a line and Atlas's environment reading left behind
 * (the same trim `slim` gives a find).
 */
export function slimDining(list: readonly Dining[]): Dining[] {
  return list.map((d) => ({
    ...d,
    experience: {
      ...d.experience,
      shortDescription: "",
      description: undefined,
      environment: undefined,
    },
  }));
}
