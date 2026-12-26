import type { Experience } from "@/domain/experience/types";
import { doesActivity } from "@/domain/discovery/activities";
import { ZONE, statedDay } from "@/domain/experience/eventTime";
import { wallMinutes } from "@/domain/experience/legalTime";
import { priceOf } from "@/domain/christmas/discover";
import { servesFoodOrDrink } from "@/domain/christmas/eat";
import { cardPictures, type CardPicture } from "@/lib/media/cardPicture";
import { distanceKm } from "@/lib/environment/geo";

/**
 * **A SilverStar village stop: one Atlas record, read for a visit.**
 *
 * Atlas is the only source. A stop is an Atlas entity, and every field below
 * is either something Atlas stated or absent. Where a field is absent the stop
 * lists it in `unknown`, so the screen can say "Atlas doesn't say" instead of
 * guessing: that is the whole transparency rule of this Experience.
 *
 * Two things here are Passport's own reading, and are labelled as such where
 * they reach the screen: `type` (which of our own groupings Atlas's words put
 * it in) and `dateNight` (a suggestion from what it is, never an Atlas fact).
 */
/** A point a mountain's records are measured from (M1965: any mountain). */
export interface Origin {
  readonly latitude: number;
  readonly longitude: number;
}
export const VILLAGE: Origin = { latitude: 50.359, longitude: -119.061 };
/**
 * Everything inside this is "in the village" for a visitor. 3.5 km, not 2.5
 * (M1266): Paradise Lodge and Paradise Camp, where the snowcat dinners are,
 * sit 2.9 km out and were silently left off the guide.
 */
export const VILLAGE_KM = 3.5;

export const TYPES = [
  "tubing",
  "skating",
  "snowshoe",
  "dining",
  "drinks",
  "music",
  "art",
  "spa",
  "stay",
  "shop",
  "skiing",
  "mountain",
  "event",
  "other",
] as const;
export type StopType = (typeof TYPES)[number];

export const TYPE_LABEL: Record<StopType, string> = {
  tubing: "Tubing",
  skating: "Skating",
  snowshoe: "Snowshoe & Nordic",
  dining: "Dining",
  drinks: "Pubs & après",
  music: "Live music",
  art: "Art & workshops",
  spa: "Spa & warm-up",
  stay: "Places to stay",
  shop: "Shops",
  skiing: "Skiing & riding",
  mountain: "Lifts, huts & views",
  event: "Events",
  other: "Other",
};

export const TYPE_EMOJI: Record<StopType, string> = {
  tubing: "🛷",
  skating: "⛸️",
  snowshoe: "🥾",
  dining: "🍽️",
  drinks: "🍺",
  music: "🎶",
  art: "🎨",
  spa: "♨️",
  stay: "🛏️",
  shop: "🛍️",
  skiing: "🎿",
  mountain: "🚠",
  event: "🎟️",
  other: "📍",
};

/**
 * What a stop *is*, apart from what it is about. A **venue** is somewhere that
 * is there: a restaurant, a pub, the tubing park. An **event** is a dated
 * happening that Atlas publishes (a Light Up night, a snowcat dinner). The two
 * were mixed in one list; a visitor deciding where to eat needs the first, and
 * one deciding what to do on Saturday needs the second.
 */
export type Nature = "venue" | "event";

export type Setting = "indoor" | "outdoor" | "mixed" | "unknown";
export type Kids = "suitable" | "not-suitable" | "unknown";
/** What Atlas states a visit costs, as a bracket of its own price words. */
export type Cost = "free" | "under-20" | "20-50" | "over-50" | "unknown";

export interface StopWhen {
  /** `YYYY-MM-DD`: the day a dated event is on (the publisher's own date). */
  readonly day?: string;
  /** Minutes after local midnight, when the publisher stated a clock time. */
  readonly startMin?: number;
  readonly endMin?: number;
  /** ISO weekdays (Mon 1) a recurring thing is on, as Atlas states them. */
  readonly weekdays?: readonly number[];
  /** Exact days a schedule listed, when Atlas listed them. */
  readonly days?: readonly string[];
  /** Start times the publisher printed (`HH:MM`). */
  readonly times?: readonly string[];
  /** The publisher's own sentences about hours, quoted. */
  readonly hours?: readonly string[];
}

export interface Stop {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
  readonly subtype?: string;
  readonly type: StopType;
  readonly nature: Nature;
  readonly description: string;
  readonly km: number;
  readonly at?: { readonly lat: number; readonly lng: number };
  readonly setting: Setting;
  readonly kids: Kids;
  /** Passport's suggestion for a couple's evening. Never an Atlas fact. */
  readonly dateNight: boolean;
  /** Passport's suggestion for a family (Atlas states no age). Never an Atlas fact. */
  readonly familyFit: boolean;
  readonly cost: Cost;
  /** The organiser's own price words, where stated. */
  readonly price?: string;
  readonly when: StopWhen;
  /** Typical visit, minutes (Atlas), when held. */
  readonly minutes?: readonly [number, number];
  /** Atlas's picture, with what it must say about whose picture it is. */
  readonly picture?: CardPicture;
  /** Who the picture is credited to, in Atlas's words. */
  readonly credit?: string;
  /** Where Atlas could place it, in words. */
  readonly locality?: string;
  /** Plain-language list of what Atlas does not say about this stop. */
  readonly unknown: readonly string[];
}

/** Minutes since local midnight (the resort's legal time) for a stated clock time. */
function clockMinutes(
  iso: string | undefined,
  zone: string,
): number | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : wallMinutes(d, zone);
}

const MUSIC = /\b(live music|concert|dj|karaoke|open mic|choir|live band)\b/i;
const ART = /\b(paint|art|craft|workshop|pottery|gallery)\b/i;
const SHOP = /\b(shop|gift|boutique|store|retail|grocery|gear)\b/i;
const LODGING =
  /\b(hotel|lodge|inn|chalet|accommodation|condo|resort|b&b|suites?|campground|camping)\b/i;
const MOUNTAIN =
  /\b(gondola|chairlift|chair lift|ticket office|warming hut|cabin|viewpoint|lookout)\b/i;
const WELLNESS = /\b(massage|spa|sauna|hot tub)\b/i;

/** Atlas's own words about what something is: affordances and its subtype. */
const words = (e: Experience): string[] => [
  ...(e.knowledge?.affordances ?? []).map((a) => a.name),
  ...(e.subtype ? [e.subtype] : []),
];

/**
 * Which of our groupings Atlas's words put this in. A title is never
 * evidence ("Tube Town" is tubing because Atlas lists Tubing), except for the
 * music reading of a *dated event*, where the title is the only description a
 * publisher gave and is quoted as such.
 */
export function typeOf(e: Experience): StopType {
  const w = words(e);
  const text = w.join(" ");
  if (/\btubing\b|tube park/i.test(text)) return "tubing";
  if (doesActivity(e, "skating") || /\bskat/i.test(text)) return "skating";
  if (doesActivity(e, "snowshoeing") || doesActivity(e, "cross-country-skiing"))
    return "snowshoe";
  if (doesActivity(e, "spa") || WELLNESS.test(text)) return "spa";
  if (
    LODGING.test(text) ||
    /accommodation|lodging|hotel/i.test(e.subtype ?? "")
  )
    return "stay";
  const isEvent = String(e.kind).toLowerCase() === "event";
  if (isEvent && /night skiing/i.test(`${e.title} ${text}`)) return "skiing";
  if (isEvent && /\bdinner\b/i.test(`${e.title} ${text}`)) return "dining";
  if (isEvent && MUSIC.test(`${e.title} ${text}`)) return "music";
  if (isEvent && ART.test(`${e.title} ${text}`)) return "art";
  if (isEvent) return "event";
  if (doesActivity(e, "bars") || doesActivity(e, "breweries")) return "drinks";
  if (/\b(pub|bar|lounge|brewery)\b/i.test(text)) return "drinks";
  // One reading of "somewhere to eat" for Christmas and the village (M1263):
  // it knows the accented café that `\b` cannot see.
  if (servesFoodOrDrink(e)) return "dining";
  if (doesActivity(e, "skiing") || doesActivity(e, "snowboarding"))
    return "skiing";
  if (MOUNTAIN.test(text)) return "mountain";
  if (SHOP.test(text)) return "shop";
  if (ART.test(text)) return "art";
  return "other";
}

function settingOf(e: Experience): Setting {
  const x = e.environment?.exposure?.value;
  const s = e.environment?.setting;
  const v = x && x !== "unknown" ? x : s;
  if (v === "indoor") return "indoor";
  if (v === "outdoor") return "outdoor";
  if (v === "mixed" || v === "sheltered-outdoor") return "mixed";
  return "unknown";
}

function kidsOf(e: Experience): Kids {
  const says = (e.suitability?.statements ?? []).map((s) => s.says);
  if (says.includes("adults-only")) return "not-suitable";
  if (says.includes("all-ages")) return "suitable";
  return "unknown";
}

export function costOf(e: Experience): { cost: Cost; price?: string } {
  const { price, free } = priceOf(e);
  if (free) return { cost: "free", price };
  const dollars = [...(price ?? "").matchAll(/\$\s?(\d+(?:\.\d+)?)/g)].map(
    (m) => Number(m[1]),
  );
  if (dollars.length === 0) return { cost: "unknown", price };
  const low = Math.min(...dollars);
  return {
    cost: low < 20 ? "under-20" : low <= 50 ? "20-50" : "over-50",
    price,
  };
}

const WEEKDAY_NUM: Record<string, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

function whenOf(e: Experience, zone: string): StopWhen {
  const out: { -readonly [K in keyof StopWhen]: StopWhen[K] } = {};
  if (e.startTime) {
    const day = statedDay(e.startTime, e.timePrecision, zone);
    if (/^\d{4}-\d{2}-\d{2}$/.test(day)) out.day = day;
    // A publisher who printed only a date has no clock time to quote.
    if (e.timePrecision === "minute") {
      out.startMin = clockMinutes(e.startTime, zone);
      out.endMin = clockMinutes(e.endTime, zone);
    }
  }
  const a = e.availability;
  const weekdays = [
    ...(a?.weekdays ?? []),
    ...(e.occurrence?.weekdays ?? []).flatMap(
      (w) => WEEKDAY_NUM[w.toLowerCase()] ?? [],
    ),
  ];
  if (weekdays.length) out.weekdays = [...new Set(weekdays)].sort();
  const days = [...(a?.days ?? []), ...(e.occurrence?.days ?? [])];
  if (days.length) out.days = [...new Set(days)].sort();
  if (a?.timesOfDay?.length) out.times = a.timesOfDay;
  const hours = (e.schedule?.statements ?? []).map((s) => s.text);
  if (hours.length) out.hours = hours;
  return out;
}

/** True when a stop has any statement of when it is on or open. */
export const hasWhen = (w: StopWhen): boolean =>
  Boolean(w.day || w.weekdays || w.days || w.times || w.hours);

/**
 * Whether Atlas's words suggest a couple's evening. Passport's reading:
 * dining, drinks, music, spa and skating after dark are what a date is
 * made of; a family-only (kids-suitable, adult-not-stated) tubing park is not
 * claimed either way.
 */
const DATE_TYPES: ReadonlySet<StopType> = new Set([
  "dining",
  "drinks",
  "music",
  "spa",
  "art",
  "skating",
]);

const FAMILY_TYPES: ReadonlySet<StopType> = new Set(["tubing", "skating"]);
const FAMILY_WORDS = /\b(santa|gingerbread|kids?|family|children)\b/i;

export function stopFrom(
  e: Experience,
  origin: Origin = VILLAGE,
  zone: string = ZONE,
): Stop | undefined {
  const g = e.geography?.coordinates;
  const lat = e.location?.latitude ?? g?.[1];
  const lng = e.location?.longitude ?? g?.[0];
  const hasPoint = lat !== undefined && lng !== undefined;
  if (!hasPoint) return undefined;
  const km = distanceKm(origin, { latitude: lat, longitude: lng });
  const type = typeOf(e);
  const { cost, price } = costOf(e);
  const when = whenOf(e, zone);
  const setting = settingOf(e);
  const kids = kidsOf(e);
  const unknown: string[] = [];
  if (setting === "unknown") unknown.push("indoor or outdoor");
  if (cost === "unknown") unknown.push("price");
  if (!hasWhen(when)) unknown.push("hours or dates");
  if (kids === "unknown") unknown.push("who it suits");
  const picture = cardPictures(e).find(
    (p) => !/illustrative|representative/i.test(p.label ?? ""),
  );
  if (!picture) unknown.push("a photo of the place itself");
  const minutes = e.visitDuration?.minutes;
  return {
    id: e.id,
    title: e.title,
    kind: String(e.kind),
    subtype: e.subtype,
    type,
    nature: String(e.kind).toLowerCase() === "event" ? "event" : "venue",
    description: e.shortDescription,
    km: Math.round(km * 10) / 10,
    at: { lat, lng },
    setting,
    kids,
    dateNight: DATE_TYPES.has(type),
    familyFit: FAMILY_TYPES.has(type) || FAMILY_WORDS.test(e.title),
    cost,
    price,
    when,
    minutes,
    picture,
    credit:
      picture && picture.src === e.presentationImage?.url
        ? e.presentationImage.attribution
        : undefined,
    locality: e.geography?.locality ?? e.location?.region,
    unknown,
  };
}

/**
 * Every Atlas record inside the village, as stops. The same Atlas thing held
 * twice ("Spirit Lodge", "Spirit Lodge at Silver Star") is shown once, and an
 * event series is kept as separate dated stops, because each date is a real
 * thing a visitor can plan.
 */
export function villageStops(
  pool: readonly Experience[],
  opts: { withinKm?: number; origin?: Origin; zone?: string } = {},
): Stop[] {
  const within = opts.withinKm ?? VILLAGE_KM;
  const seen = new Set<string>();
  const out: Stop[] = [];
  for (const e of pool) {
    const s = stopFrom(e, opts.origin, opts.zone);
    if (!s || s.km > within || s.type === "other") continue;
    const key = `${s.title.toLowerCase()}|${s.when.day ?? ""}|${s.km.toFixed(1)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out.sort((a, b) => a.km - b.km || a.title.localeCompare(b.title));
}

/**
 * Atlas records inside the village that the guide has no honest group for (a
 * creek, the fire hall). They are not hidden: the page lists them by name
 * under "Also in Atlas", so nothing Atlas holds is dropped without being said.
 */
export function otherStops(
  pool: readonly Experience[],
  opts: { withinKm?: number; origin?: Origin; zone?: string } = {},
): Stop[] {
  const within = opts.withinKm ?? VILLAGE_KM;
  const seen = new Set<string>();
  return pool
    .flatMap((e) => stopFrom(e, opts.origin, opts.zone) ?? [])
    .filter((s) => s.type === "other" && s.km <= within)
    .filter((s) => !seen.has(s.id) && seen.add(s.id))
    .sort((a, b) => a.km - b.km || a.title.localeCompare(b.title));
}
