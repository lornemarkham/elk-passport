import {
  collapse,
  crewDayHref,
  hiddenGems,
  seriesTitle,
  type Happening,
} from "@/domain/silverstar/front";
import { addDays, weekendDays } from "@/domain/silverstar/filters";
import { dayLabel, seriesKey } from "@/domain/silverstar/series";
import type { Stop } from "@/domain/silverstar/stops";
import {
  ACTIVITIES,
  type Activity,
  type MountainDestination,
} from "./destinations";

/**
 * **A mountain's front page, composed from its own Atlas stops** (M1965,
 * Operation First Chair). Pure: the same stops, day and destination always
 * give the same page, for SilverStar and Big White alike. Nothing is
 * invented — a date, a time or a venue is Atlas's, and a pick is said to be
 * one. What is over is never offered.
 */

const day = (s: Stop): string | undefined => s.when.day;

/** Not over: undated, or dated today or later. */
export const current = (s: Stop, today: string): boolean =>
  !day(s) || day(s)! >= today;

const text = (s: Stop): string =>
  `${s.title} ${s.subtype ?? ""} ${s.description ?? ""}`;

const byWhen = (a: Stop, b: Stop): number =>
  day(a)!.localeCompare(day(b)!) ||
  (a.when.startMin ?? 24 * 60) - (b.when.startMin ?? 24 * 60) ||
  Number(!a.picture) - Number(!b.picture);

// ── C. What's happening ──────────────────────────────────────────────

export type WhenId = "today" | "tomorrow" | "weekend" | "upcoming";

export interface WhenTab {
  readonly id: WhenId;
  readonly label: string;
  readonly rows: readonly Happening[];
}

/** How far ahead "Upcoming" looks. */
const UPCOMING_DAYS = 21;

/**
 * Today · Tomorrow · This weekend · Upcoming, each series once per tab (the
 * first date, with how many more Atlas lists). Only dated, current records:
 * an event whose day has passed is never offered. A tab with nothing says so
 * on the page; it is still listed so the visitor sees the question answered.
 */
export function whatsOn(stops: readonly Stop[], today: string): WhenTab[] {
  const dated = stops.filter((s) => day(s) && day(s)! >= today).sort(byWhen);
  const tomorrow = addDays(today, 1);
  const weekend = new Set(
    weekendDays(today).filter((d) => d !== today && d !== tomorrow),
  );
  const horizon = addDays(today, UPCOMING_DAYS);
  const pick = (f: (d: string) => boolean) =>
    collapse(
      dated.filter((s) => f(day(s)!)),
      dated,
    );
  const t = pick((d) => d === today);
  const tm = pick((d) => d === tomorrow);
  const we = pick((d) => weekend.has(d));
  const shown = new Set(
    [...t, ...tm, ...we].map((h) => seriesKey(h.stop.title)),
  );
  const up = collapse(
    dated.filter(
      (s) =>
        day(s)! > tomorrow &&
        day(s)! <= horizon &&
        !weekend.has(day(s)!) &&
        !shown.has(seriesKey(s.title)),
    ),
    dated,
  ).slice(0, 12);
  return [
    { id: "today", label: "Today", rows: t },
    { id: "tomorrow", label: "Tomorrow", rows: tm },
    { id: "weekend", label: "This weekend", rows: we },
    { id: "upcoming", label: "Upcoming", rows: up },
  ];
}

/** Christmas words, as Christmas Discovery reads them (doctrine §10, M1046). */
const FESTIVE =
  /\b(christmas|santa|holidays?|carol|gingerbread|new year'?s|nye|fireworks|torchlight|festive|reindeer|elf|elves)\b/i;

/** The Christmas season Passport runs (to January 3), as `MM-DD`. */
export const inChristmasSeason = (today: string): boolean => {
  const md = today.slice(5);
  return md >= "11-15" || md <= "01-03";
};

/**
 * **Christmas on the mountain**: dated, current, festive records, soonest
 * first, each series once. Empty out of season. Expired Christmas events
 * never lead: they are not offered at all (owner brief M1965 §9).
 */
export function christmasOn(
  stops: readonly Stop[],
  today: string,
): Happening[] {
  if (!inChristmasSeason(today)) return [];
  const dated = stops.filter((s) => day(s) && day(s)! >= today).sort(byWhen);
  return collapse(
    dated.filter((s) => FESTIVE.test(s.title)),
    dated,
  ).slice(0, 8);
}

// ── D. Explore the mountain ──────────────────────────────────────────

export interface ActivityGroup {
  readonly activity: Activity;
  /** Venues first, then the next dated sessions, each series once. */
  readonly rows: readonly Happening[];
  /** How many Atlas records belong here (every date counted). */
  readonly count: number;
}

export function belongs(s: Stop, a: Activity): boolean {
  const t = text(s);
  if (a.not?.test(t)) return false;
  return a.types.includes(s.type) || Boolean(a.words?.test(t));
}

/**
 * Things to do, in the destination's order. A group shows only when Atlas
 * holds at least one current record for it on this mountain: an activity the
 * mountain is known for but Atlas has nothing on is left off, not faked.
 */
export function thingsToDo(
  stops: readonly Stop[],
  dest: MountainDestination,
  today: string,
): ActivityGroup[] {
  const live = stops.filter(
    (s) => current(s, today) && s.type !== "stay" && s.type !== "dining",
  );
  const dated = live.filter((s) => day(s)).sort(byWhen);
  return dest.activities.flatMap((id) => {
    const a = ACTIVITIES[id];
    const mine = live.filter((s) => belongs(s, a));
    if (!mine.length) return [];
    const venues = mine
      .filter((s) => !day(s))
      .sort((x, y) => x.km - y.km)
      .map((stop) => ({ stop, more: 0 }));
    const sessions = collapse(mine.filter((s) => day(s)).sort(byWhen), dated);
    // Pictured first, so a group opens on a photograph; then places that are
    // always there, then the next dated sessions.
    const rows = [...venues, ...sessions]
      .map((h, i) => ({ h, i }))
      .sort(
        (x, y) =>
          Number(!x.h.stop.picture) - Number(!y.h.stop.picture) || x.i - y.i,
      )
      .map((x) => x.h);
    return [
      {
        activity: a,
        rows: rows.slice(0, 9),
        count: mine.length,
      },
    ];
  });
}

// ── E. Eat, drink & après ────────────────────────────────────────────

export type EatId = "coffee" | "lunch" | "dinner" | "apres" | "experiences";

export interface EatGroup {
  readonly id: EatId;
  readonly label: string;
  readonly rows: readonly Happening[];
}

const COFFEE =
  /\b(caf[eé]s?|coffee|bakery|bakeries|breakfast|espresso|bagels?|brunch|donuts?|crepes?)\b/i;
const LUNCH =
  /\b(pizza|fries|gelato|deli|bistro|lunch|burgers?|grill|sandwich(es)?|soup|market|noodles?|tacos?|poutine|food truck|day lodge|cafeteria|snacks?)\b/i;
const APRES =
  /\b(pubs?|bar|lounge|apr[eè]s|brew(ery|pub)?|social|saloon|night ?club|taproom|beer)\b/i;
const DINNER = /\b(restaurant|dinner|dining|fondue|steak|italian|bistro)\b/i;

const food = (s: Stop): boolean => s.type === "dining" || s.type === "drinks";

/**
 * Where to eat, by the meal a visitor is thinking of. A venue may sit under
 * more than one (a café that does lunch); one with no words for a meal is a
 * restaurant. Dated dinners (a snowcat dinner tour) are their own group, each
 * series once and never past. Groups Atlas has nothing for are left off.
 */
export function eatAndDrink(stops: readonly Stop[], today: string): EatGroup[] {
  const venues = stops
    .filter((s) => food(s) && !day(s))
    .sort((a, b) => Number(!a.picture) - Number(!b.picture) || a.km - b.km);
  const as = (xs: readonly Stop[]) => xs.map((stop) => ({ stop, more: 0 }));
  const coffee = venues.filter((s) => COFFEE.test(text(s)));
  const lunch = venues.filter(
    (s) => s.type === "dining" && LUNCH.test(text(s)),
  );
  const apres = venues.filter(
    (s) => s.type === "drinks" || APRES.test(s.title + " " + (s.subtype ?? "")),
  );
  const dinner = venues.filter(
    (s) =>
      s.type === "dining" &&
      (DINNER.test(text(s)) ||
        !(coffee.includes(s) || lunch.includes(s) || apres.includes(s))),
  );
  const datedFood = stops
    .filter((s) => food(s) && day(s) && day(s)! >= today)
    .sort(byWhen);
  const experiences = collapse(datedFood, datedFood).slice(0, 8);
  const groups: EatGroup[] = [
    { id: "coffee", label: "Coffee & breakfast", rows: as(coffee) },
    { id: "lunch", label: "Lunch", rows: as(lunch) },
    { id: "dinner", label: "Restaurants", rows: as(dinner) },
    { id: "apres", label: "Pubs, après & nightlife", rows: as(apres) },
    { id: "experiences", label: "Dining experiences", rows: experiences },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

/** Every venue to eat or drink at, once, for the "All" view. */
export function allEats(groups: readonly EatGroup[]): Happening[] {
  const seen = new Set<string>();
  return groups
    .flatMap((g) => g.rows)
    .filter((h) => !seen.has(h.stop.id) && Boolean(seen.add(h.stop.id)));
}

// ── F. Off the beaten path ───────────────────────────────────────────

/**
 * The mountain's quieter corners: hidden-gem venues (snowshoe, huts, a spa,
 * art) and upcoming specialty sessions, a different handful each day — equal
 * cards beside the featured locals, never a banner.
 */
export function offBeaten(
  stops: readonly Stop[],
  today: string,
  n = 5,
): Happening[] {
  const gems = hiddenGems(stops, today, n).map((stop) => ({ stop, more: 0 }));
  if (gems.length >= n) return gems;
  const programs = stops
    .filter((s) => current(s, today) && belongs(s, ACTIVITIES.programs))
    .filter((s) => !gems.some((g) => g.stop.id === s.id));
  const dated = programs.filter((s) => day(s)).sort(byWhen);
  return [...gems, ...collapse(dated, dated)].slice(0, n);
}

// ── G. Make it a day ─────────────────────────────────────────────────

export interface DayIdea {
  readonly id:
    "first-to-last" | "family" | "apres" | "date" | "no-ski" | "christmas";
  readonly emoji: string;
  readonly title: string;
  readonly line: string;
  readonly href: string;
  readonly cta: string;
  /** Atlas records the idea names, said to be Passport's pick. */
  readonly picks: readonly Stop[];
}

const first = <T>(xs: readonly T[]): T[] => (xs[0] ? [xs[0]] : []);

/**
 * **Curated ways to spend the day**, each a door into planning Passport
 * already has: a Snow Day for the crew (seeded with the picks where the
 * mountain supports it), Date Night, the village guide, Christmas. The picks
 * are Atlas's records; choosing them is Passport's idea, and says so.
 */
export function dayIdeas(
  stops: readonly Stop[],
  dest: MountainDestination,
  today: string,
  eat: readonly EatGroup[],
): DayIdea[] {
  const group = (id: EatId) => eat.find((g) => g.id === id)?.rows ?? [];
  const lunch = first(group("lunch").map((h) => h.stop));
  const apres = first(group("apres").map((h) => h.stop));
  const coffee = first(group("coffee").map((h) => h.stop));
  const live = stops.filter((s) => current(s, today));
  const family = live
    .filter((s) => s.familyFit)
    .sort((a, b) => Number(Boolean(day(a))) - Number(Boolean(day(b))))
    .slice(0, 2);
  const noSki = live
    .filter(
      (s) =>
        !day(s) &&
        ["tubing", "skating", "snowshoe", "spa", "art", "shop"].includes(
          s.type,
        ),
    )
    .slice(0, 3);
  const date = live.filter((s) => s.dateNight && !day(s)).slice(0, 2);
  const crew = (picks: readonly Stop[]) =>
    crewDayHref(
      picks.map((s) => s.id),
      dest.id,
    );
  const names = (picks: readonly Stop[]) =>
    picks.map((s) => seriesTitle(s.title)).join(", then ");
  const ideas: DayIdea[] = [
    {
      id: "first-to-last",
      emoji: "🌅",
      title: "First chair to last call",
      line: [...coffee, ...lunch, ...apres].length
        ? `Ride till your legs quit. Passport's pick for the breaks: ${names([...coffee, ...lunch, ...apres])}.`
        : "Ride till your legs quit, then let the crew vote lunch and après.",
      href: crew([...coffee, ...lunch, ...apres]),
      cta: "Start this day",
      picks: [...coffee, ...lunch, ...apres],
    },
    {
      id: "family",
      emoji: "👨‍👩‍👧",
      title: "Family snow day",
      line: family.length
        ? `Small legs, big day. Passport's pick: ${names(family)}.`
        : "Small legs, big day: lessons in the morning, something warm after.",
      href: crew(family),
      cta: "Plan it with the family",
      picks: family,
    },
    {
      id: "apres",
      emoji: "🍻",
      title: "Just here for the après",
      line: apres.length
        ? `Boots off by three. Passport's pick: ${names(apres)}.`
        : "Boots off by three. See where the mountain eats and drinks.",
      href: "#eat",
      cta: "Where to go",
      picks: apres,
    },
    {
      id: "date",
      emoji: "💞",
      title: "Mountain date",
      line: date.length
        ? `Just the two of you. Passport's idea: ${names(date)}.`
        : "Just the two of you: plan the night and text it to them.",
      href: "/datenight",
      cta: "Plan a date night",
      picks: date,
    },
    {
      id: "no-ski",
      emoji: "☕",
      title: "I don't ski",
      line: noSki.length
        ? `A whole day up here without skis. Passport's pick: ${names(noSki)}.`
        : "A whole day up here without skis.",
      href: "#do",
      cta: "See what else there is",
      picks: noSki,
    },
  ];
  if (dest.christmasAt && inChristmasSeason(today))
    ideas.push({
      id: "christmas",
      emoji: "🎄",
      title: `Christmas on the mountain`,
      line: `Lights, Santa, carols and New Year's Eve around ${dest.name} — dated only where Atlas confirms it.`,
      href: `/christmas?at=${encodeURIComponent(dest.christmasAt)}`,
      cta: "Christmas around here",
      picks: [],
    });
  return ideas;
}

// ── The card's own line ──────────────────────────────────────────────

/**
 * What a card says about when and where, in one short line. A dated thing is
 * its day (and its time when stated); a venue is where it is — its hours are
 * on its own page, never pasted onto the picture.
 */
export function cardWhen(s: Stop, today: string): string {
  const w = s.when;
  if (w.day) {
    const time =
      w.startMin !== undefined
        ? ` · ${clock(w.startMin)}`
        : " · time not listed";
    const d =
      w.day === today
        ? "Today"
        : w.day === addDays(today, 1)
          ? "Tomorrow"
          : dayLabel(w.day);
    return `${d}${time}`;
  }
  if (/silver\s*star|big\s*white/i.test(s.locality ?? "") || s.km <= 1.5)
    return "In the village";
  return `${s.km} km from the village`;
}

const clock = (min: number): string => {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const ap = h < 12 ? "a.m." : "p.m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${ap}` : `${h12} ${ap}`;
};

/**
 * Pictures Atlas has given to many records at once (one photograph of the
 * village on 84 SilverStar events, 2026-12-15). Such a picture is not the
 * thing's own, so on a page of equal cards it is shown once and the other
 * cards get the plain frame. HYPOTHESIS (M1965): reversible by passing an
 * empty set.
 */
export function sharedPictures(
  stops: readonly Stop[],
  atLeast = 3,
): ReadonlySet<string> {
  const n = new Map<string, number>();
  for (const s of stops)
    if (s.picture) n.set(s.picture.src, (n.get(s.picture.src) ?? 0) + 1);
  return new Set([...n].filter(([, c]) => c >= atLeast).map(([u]) => u));
}
