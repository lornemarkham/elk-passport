import type { Experience } from "@/domain/experience/types";
import { intentOf, type IntentKey } from "@/domain/discovery/intents";
import { statedDay } from "@/domain/experience/eventTime";
import { legalInstant } from "@/domain/experience/legalTime";
import { subjectHref } from "@/domain/experience/destination";
import { MARKET_EDITORIAL, type MarketEditorial } from "./editorial";

/**
 * **A market is somewhere Go Have a Day is offered outside British Columbia,
 * and it is only as real as what Atlas holds there.**
 *
 * Go Have a Day is a North American brand, but Atlas's corpus is not yet. When
 * this was written (2026-12-21, measured on the production Discovery corpus of
 * 10,842 records) Atlas held, for the two launch markets:
 *
 * ```
 * Denver         384 Events, 0 Places, 0 Organizations, 0 Activities
 * Park City       74 Events, 0 of anything else
 * Salt Lake City   1 Event
 * ```
 *
 * So the honest product for a person in Denver or Utah today is **what is on**
 * — dated, placed, mostly pictured, read by Atlas from the tourism boards'
 * own listings — and nothing else. A date night, a family day, a ski day, a
 * road trip, somewhere to eat: none can be offered, because there is no place
 * to send anybody. Offering them anyway would be a database with a nice font
 * (doctrine §7), and worse, a recommendation of nothing.
 *
 * This module is the gate. It reads a pool and *measures* what is there; a
 * capability is `live` only on that evidence, and the page says plainly which
 * are not. When Atlas gains Denver restaurants the "Eat & drink" row turns on
 * by itself; no one edits a flag.
 */
export interface Market {
  readonly id: string;
  /** "Denver" */
  readonly name: string;
  /** "Colorado" */
  readonly region: string;
  /** The Atlas area names this market reads, exactly as Atlas spells them. */
  readonly areas: readonly string[];
  /** IANA zone the market's own days are counted in. */
  readonly timeZone: string;
  /** What the page calls the area ("the Denver area"). */
  readonly place: string;
  /**
   * Town-centre points a visitor can be near (Wikipedia's P625 for each,
   * to a few hundred metres, which is all "near" needs).
   */
  readonly centres: readonly { latitude: number; longitude: number }[];
}

export const MARKETS: readonly Market[] = [
  {
    id: "denver",
    name: "Denver",
    region: "Colorado",
    areas: ["Denver"],
    timeZone: "America/Denver",
    place: "Denver",
    centres: [{ latitude: 39.7392, longitude: -104.9903 }],
  },
  {
    id: "utah",
    name: "Utah",
    region: "Utah",
    // Atlas names these two areas. Park City holds nearly all of it today.
    areas: ["Park City", "Salt Lake City"],
    timeZone: "America/Denver",
    place: "Utah (Park City and Salt Lake City)",
    centres: [
      { latitude: 40.7608, longitude: -111.891 },
      { latitude: 40.6461, longitude: -111.498 },
    ],
  },
];

export const marketById = (id: string): Market | undefined =>
  MARKETS.find((market) => market.id === id);

/** How far from a market's centre a visitor still counts as being near it. */
export const NEAR_MARKET_KM = 120;

/**
 * The market a position is near, if any. `distance` is injected so this stays
 * pure; the caller passes `distanceKm`. Nothing is guessed beyond the radius:
 * a visitor in Calgary is near no market.
 */
export function marketNear(
  position: { latitude: number; longitude: number },
  distance: (
    a: { latitude: number; longitude: number },
    b: { latitude: number; longitude: number },
  ) => number,
): Market | undefined {
  let best: { market: Market; km: number } | undefined;
  for (const market of MARKETS)
    for (const centre of market.centres) {
      const km = distance(position, centre);
      if (km <= NEAR_MARKET_KM && (!best || km < best.km))
        best = { market, km };
    }
  return best?.market;
}

/** Dated things a market needs before it is more than a name. */
export const MIN_MARKET_EVENTS = 12;
export const MIN_MARKET_VENUES = 3;
/** Real records of a kind a capability needs before it is switched on. */
export const MIN_CAPABILITY_RECORDS = 12;

export interface MarketEvent {
  readonly id: string;
  readonly title: string;
  readonly when: string;
  readonly venue?: string;
  readonly area: string;
  readonly description?: string;
  readonly picture?: { readonly src: string; readonly alt: string };
  readonly href: string;
  /** First and last stated day, `YYYY-MM-DD`. */
  readonly start: string;
  readonly end: string;
  /** More than one day: "Ongoing", never "tonight". */
  readonly runs: boolean;
}

export type CapabilityId =
  | "happening"
  | "weekend"
  | "date-night"
  | "family"
  | "ski"
  | "road-trip"
  | "game-day"
  | "eat-drink"
  | "itinerary";

export interface Capability {
  readonly id: CapabilityId;
  readonly label: string;
  readonly live: boolean;
  /** One plain sentence, with the number behind it. */
  readonly evidence: string;
}

export interface MarketPage {
  readonly market: Market;
  readonly editorial?: MarketEditorial;
  /** The market's own calendar day, `YYYY-MM-DD`. */
  readonly today: string;
  readonly tonight: readonly MarketEvent[];
  readonly weekend: readonly MarketEvent[];
  readonly weekendDays: readonly string[];
  readonly soon: readonly MarketEvent[];
  readonly ongoing: readonly MarketEvent[];
  readonly capabilities: readonly Capability[];
  readonly coverage: {
    readonly events: number;
    readonly upcoming: number;
    readonly venues: number;
    readonly pictured: number;
    readonly otherRecords: number;
    readonly byArea: Readonly<Record<string, number>>;
  };
  readonly indexable: boolean;
}

/* ───────────────────────────── days ───────────────────────────── */

const addDays = (day: string, n: number): string => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * The calendar day an instant is on in a zone, through `legalTime.ts` like
 * every other zoned clock (a server and a browser must not disagree on which
 * day it is; `legalTime.guard.test.ts`).
 */
export function dayIn(zone: string, at: Date): string {
  return legalInstant(at, zone).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a `YYYY-MM-DD`. */
const weekday = (day: string): number =>
  new Date(`${day}T00:00:00Z`).getUTCDay();

/**
 * The days "this weekend" means from `today`: Saturday and Sunday, or what is
 * left of them. Friday evening is not a stated day, so it is not guessed at.
 */
export function weekendDays(today: string): string[] {
  const dow = weekday(today);
  if (dow === 0) return [today];
  if (dow === 6) return [today, addDays(today, 1)];
  const sat = addDays(today, 6 - dow);
  return [sat, addDays(sat, 1)];
}

const label = (day: string): string =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${day}T00:00:00Z`));

/**
 * **Which days Atlas says an event is on, said without a clock.**
 *
 * Atlas stores one instant per event in one timezone, and the publisher's own
 * offset is gone by then (`eventTime.ts`). For a stated *date* (457 of the 459
 * Denver and Utah events) the date is the fact. For a stated *time* the
 * instant's zone is not known to be Mountain, so a clock is not printed at
 * all; only the Mountain-time day is. A reader is sent to the organiser for
 * the hour, which is the only place that has it right.
 */
function daysOf(
  e: Experience,
  zone: string,
): { start: string; end: string } | undefined {
  if (!e.startTime) return undefined;
  const read = (iso: string): string =>
    e.timePrecision === "day"
      ? statedDay(iso, "day")
      : dayIn(zone, new Date(iso));
  const start = read(e.startTime);
  if (!start) return undefined;
  const end = e.endTime ? read(e.endTime) || start : start;
  return { start, end: end < start ? start : end };
}

/* ─────────────────────────── membership ─────────────────────────── */

/** Atlas's own word for the area, observed: never a Passport radius. */
function areaOf(e: Experience, market: Market): string | undefined {
  const g = e.geography;
  if (!g || (g.state !== "observed" && g.state !== "derived")) return undefined;
  const name = g.area?.name;
  return name && market.areas.includes(name) ? name : undefined;
}

const whenLine = (start: string, end: string): string =>
  start === end ? label(start) : `${label(start)} – ${label(end)}`;

function toEvent(
  e: Experience,
  area: string,
  days: { start: string; end: string },
): MarketEvent {
  const description = (e.description ?? e.shortDescription ?? "").trim();
  return {
    id: e.id,
    title: e.title,
    when: whenLine(days.start, days.end),
    venue: e.venue?.name?.trim() || undefined,
    area,
    // Atlas sometimes holds only a price ("$48") here; that is not a description.
    description: description.length >= 40 ? description : undefined,
    picture:
      e.heroMedia?.type === "image"
        ? { src: e.heroMedia.src, alt: e.heroMedia.alt ?? e.title }
        : undefined,
    href: subjectHref(e.kind, e.id),
    start: days.start,
    end: days.end,
    runs: days.end > days.start,
  };
}

const NEEDS: ReadonlyArray<{
  id: CapabilityId;
  label: string;
  intents: readonly IntentKey[];
  say: string;
}> = [
  {
    id: "eat-drink",
    label: "Eat & drink",
    intents: ["eat"],
    say: "restaurants, cafés, bars or breweries",
  },
  {
    id: "ski",
    label: "Ski days",
    intents: ["outside"],
    say: "ski areas, trails or parks",
  },
  {
    id: "family",
    label: "Family adventures",
    intents: ["outside", "culture", "local"],
    say: "parks, museums or farms",
  },
  {
    id: "date-night",
    label: "Date night",
    intents: ["eat", "culture"],
    say: "somewhere to eat and somewhere to go after",
  },
  {
    id: "road-trip",
    label: "Road trips",
    intents: ["outside"],
    say: "places worth the drive",
  },
  {
    id: "game-day",
    label: "Sports and game days",
    intents: ["outside"],
    say: "venues and places around a game",
  },
  {
    id: "itinerary",
    label: "Complete day itineraries",
    intents: ["eat", "outside", "culture"],
    say: "places to build a day from",
  },
];

/* ───────────────────────────── compose ───────────────────────────── */

export function composeMarket(
  pool: readonly Experience[],
  market: Market,
  now: Date,
): MarketPage {
  const zone = market.timeZone;
  const today = dayIn(zone, now);
  const weekend = weekendDays(today);

  const events: MarketEvent[] = [];
  const places: Experience[] = [];
  const byArea: Record<string, number> = {};
  const seen = new Set<string>();

  for (const e of pool) {
    const area = areaOf(e, market);
    if (!area) continue;
    byArea[area] = (byArea[area] ?? 0) + 1;
    if (e.kind === "Event") {
      const days = daysOf(e, zone);
      // Over is not offered, whatever the pool's own hygiene let through.
      if (!days || days.end < today) continue;
      // One card per name and day: Atlas can hold a listing twice.
      const key = `${e.title.trim().toLowerCase()}|${days.start}|${e.venue?.name ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push(toEvent(e, area, days));
    } else {
      places.push(e);
    }
  }

  // Pictured first, then the nearest day: a card with a photograph leads.
  const order = (a: MarketEvent, b: MarketEvent): number =>
    (a.picture ? 0 : 1) - (b.picture ? 0 : 1) ||
    a.start.localeCompare(b.start) ||
    a.title.localeCompare(b.title);
  const byDay = (a: MarketEvent, b: MarketEvent): number =>
    a.start.localeCompare(b.start) || order(a, b);

  const single = events.filter((e) => !e.runs);
  const ongoing = events.filter((e) => e.runs && e.start <= today).sort(order);
  const tonight = single.filter((e) => e.start === today).sort(order);
  const weekendEvents = events
    .filter((e) => weekend.some((d) => e.start <= d && d <= e.end))
    .filter((e) => !e.runs)
    .sort(byDay);
  const horizon = addDays(today, 30);
  const soon = single
    .filter((e) => e.start > today && e.start <= horizon)
    .filter((e) => !weekend.includes(e.start))
    .sort(byDay);

  const venues = new Set(
    events.map((e) => e.venue?.toLowerCase()).filter(Boolean),
  );

  const listable = places.filter(
    (p) => (p.description ?? "").trim().length >= 140,
  );
  const countIntent = (keys: readonly IntentKey[]): number =>
    listable.filter((p) => {
      const k = intentOf(p);
      return k !== undefined && keys.includes(k);
    }).length;

  const capabilities: Capability[] = [
    {
      id: "happening",
      label: "What's happening",
      live: events.length >= MIN_MARKET_EVENTS,
      evidence: `${events.length} dated events from Atlas, ${tonight.length} on today.`,
    },
    {
      id: "weekend",
      label: "This weekend",
      live: events.length >= MIN_MARKET_EVENTS,
      evidence: `${weekendEvents.length} on ${weekend.map(label).join(" and ")}.`,
    },
    ...NEEDS.map((need): Capability => {
      const n = countIntent(need.intents);
      const live = n >= MIN_CAPABILITY_RECORDS;
      return {
        id: need.id,
        label: need.label,
        live,
        evidence: live
          ? `${n} records in Atlas (${need.say}).`
          : `Atlas holds ${n} records for this here (${need.say}); it needs ${MIN_CAPABILITY_RECORDS}.`,
      };
    }),
  ];

  const editorial = MARKET_EDITORIAL[market.id];
  const indexable =
    Boolean(editorial) &&
    events.length >= MIN_MARKET_EVENTS &&
    venues.size >= MIN_MARKET_VENUES;

  return {
    market,
    editorial,
    today,
    tonight,
    weekend: weekendEvents,
    weekendDays: weekend,
    soon,
    ongoing,
    capabilities,
    coverage: {
      events: events.length,
      upcoming: single.filter((e) => e.start >= today).length,
      venues: venues.size,
      pictured: events.filter((e) => e.picture).length,
      otherRecords: places.length,
      byArea,
    },
    indexable,
  };
}

/** A market with nothing to show is a 404, not a page that apologises. */
export const marketIsLive = (page: MarketPage): boolean =>
  page.coverage.events >= MIN_MARKET_EVENTS;
