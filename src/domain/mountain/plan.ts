import { addDays, isoWeekday, onDay } from "@/domain/silverstar/filters";
import { dayLabel } from "@/domain/silverstar/series";
import type { Stop } from "@/domain/silverstar/stops";
import {
  dateChoices,
  liftHoursOn,
  seasonOn,
  type ResortFacts,
} from "@/domain/snow/resorts";
import type { MountainDestination, PracticalLink } from "./destinations";

/**
 * **A couple's Saturday, from what is stated** (M1970).
 *
 * Pure: the same stops, date and resort facts always give the same sheet.
 * A date is the visitor's; everything else is Atlas's or the resort's own
 * published words, with the caveat that travels with them. Nothing here
 * states a price or an availability, and a venue whose hours Atlas does not
 * hold says so rather than guessing.
 */

const YMD = /^\d{4}-\d{2}-\d{2}$/;
/** How far ahead a visitor may look: a season, not a calendar. */
export const HORIZON_DAYS = 180;

/** The date asked for, or today when it is missing, malformed, past or far off. */
export function resolveDate(
  param: string | undefined,
  today: string,
): { date: string; asked: boolean } {
  if (
    !param ||
    !YMD.test(param) ||
    Number.isNaN(new Date(`${param}T12:00:00Z`).getTime()) ||
    addDays(param, 0) !== param ||
    param < today ||
    param > addDays(today, HORIZON_DAYS)
  )
    return { date: today, asked: false };
  return { date: param, asked: true };
}

export interface DateChip {
  readonly date: string;
  readonly label: string;
}

/** Today, tomorrow, the weekend, and opening weekend while it is ahead. */
export function dateChips(
  today: string,
  facts: ResortFacts | undefined,
): DateChip[] {
  const out: DateChip[] = [
    { date: today, label: "Today" },
    { date: addDays(today, 1), label: "Tomorrow" },
  ];
  const choices = dateChoices(today, facts);
  const sat = choices.find((c) => c.key === "this-weekend")!.date;
  const wd = isoWeekday(sat);
  out.push({ date: sat, label: wd === 7 ? "Sunday" : "Saturday" });
  if (wd === 6) out.push({ date: addDays(sat, 1), label: "Sunday" });
  const opening = choices.find((c) => c.key === "opening");
  if (opening) out.push({ date: opening.date, label: "Opening weekend" });
  const seen = new Set<string>();
  return out
    .filter((c) => !seen.has(c.date) && Boolean(seen.add(c.date)))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface DaySheet {
  readonly date: string;
  /** "Saturday, Dec 19"-style words for the date. */
  readonly label: string;
  readonly season: {
    readonly state: "open" | "before" | "after" | "unknown";
    readonly quote?: string;
    readonly caveat?: string;
    readonly source?: string;
    readonly checked?: string;
  };
  /** The resort's own published lift hours that cover the date. */
  readonly liftHours?: {
    readonly from: string;
    readonly to: string;
    readonly quote: string;
    readonly source: string;
    readonly checked: string;
  };
  /** Dated happenings on the date, earliest first. */
  readonly events: readonly Stop[];
  /** Things Atlas says recur on this weekday. */
  readonly weekly: readonly Stop[];
  /** Places to eat and drink, with whether Atlas holds hours for them. */
  readonly eats: readonly { readonly stop: Stop; readonly hours: string }[];
}

const clock = (hhmm: string): string => {
  const [h, m] = hhmm.split(":").map(Number);
  const ap = h! < 12 ? "a.m." : "p.m.";
  const h12 = h! % 12 === 0 ? 12 : h! % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${ap}` : `${h12} ${ap}`;
};
export const clockWords = clock;

const EAT = new Set(["dining", "drinks"]);

/** What Atlas states about hours on a date for one venue, in words. */
function hoursWords(s: Stop, date: string): string {
  const w = s.when;
  const v = onDay(s, date);
  if (v === "fail") return "Atlas says it isn't on this day.";
  if (w.hours?.length) {
    const wd = isoWeekday(date);
    const names = [
      "",
      "mon(day)?",
      "tue(s|sday)?",
      "wed(nesday)?",
      "thu(r|rs|rsday)?",
      "fri(day)?",
      "sat(urday)?",
      "sun(day)?",
    ];
    const re = new RegExp(`\\b${names[wd]}\\b[^;.]*`, "i");
    for (const line of w.hours) {
      const hit = re.exec(line);
      if (hit) return `As published: ${hit[0].trim()}`;
    }
    return `As published: ${w.hours[0]}`;
  }
  return "No hours in Atlas";
}

/** Dated first, then by clock time; unlisted times last. */
const early = (a: Stop, b: Stop): number =>
  (a.when.startMin ?? 24 * 60) - (b.when.startMin ?? 24 * 60);

export function daySheet(
  stops: readonly Stop[],
  facts: ResortFacts | undefined,
  date: string,
): DaySheet {
  const state = seasonOn(facts, date);
  const s = facts?.season;
  const lh = liftHoursOn(facts, date);
  return {
    date,
    label: dayLabel(date),
    season: {
      state,
      quote:
        state === "before"
          ? s?.opens.quote
          : state === "after"
            ? s?.closes?.quote
            : s?.opens.quote,
      caveat: s?.caveat,
      source: s?.opens.source,
      checked: s?.opens.checked,
    },
    liftHours:
      state === "open" && lh
        ? {
            from: lh.value.from,
            to: lh.value.to,
            quote: lh.quote,
            source: lh.source,
            checked: lh.checked,
          }
        : undefined,
    events: stops.filter((x) => x.when.day === date).sort(early),
    weekly: stops.filter(
      (x) =>
        !x.when.day && x.when.weekdays?.length && onDay(x, date) === "match",
    ),
    eats: stops
      .filter((x) => x.nature === "venue" && EAT.has(x.type))
      .map((stop) => ({ stop, hours: hoursWords(stop, date) })),
  };
}

/**
 * **Places to stay, in an order a visitor can use**: the ones Atlas has a
 * picture of first, resort-run places after, campgrounds last; ties by
 * distance to the village. Each carries the operator's booking page when the
 * destination names one — never a rate, never a vacancy.
 */
export function stays(
  stops: readonly Stop[],
  dest: MountainDestination,
): { stop: Stop; book?: PracticalLink }[] {
  const rank = (x: Stop): number =>
    /campground|camping/i.test(`${x.title} ${x.subtype ?? ""}`)
      ? 2
      : x.picture
        ? 0
        : 1;
  const seen = new Set<string>();
  return stops
    .filter((x) => x.type === "stay" && x.nature === "venue")
    .sort((a, b) => rank(a) - rank(b) || a.km - b.km)
    .filter((x) => {
      const k = x.title.toLowerCase().replace(/\s+/g, " ").trim();
      return !seen.has(k) && Boolean(seen.add(k));
    })
    .map((stop) => ({
      stop,
      book: dest.practical?.book?.[stop.title.toLowerCase().trim()],
    }));
}

/** Plain words for the Friday-night-or-Saturday-morning choice, from facts only. */
export function stayOrDrive(sheet: DaySheet): string[] {
  const out: string[] = [];
  if (sheet.season.state === "before")
    out.push("The resort's published season starts after this date.");
  out.push(
    "Staying in the village puts first chair a walk away; driving up means the Silver Star road on the morning, so check it before you leave.",
  );
  return out;
}

/**
 * Venues that say they are open come before ones that say nothing, and those
 * before ones that say they are shut that day. A reorder only: nothing is
 * dropped, and "no hours" is never read as closed.
 */
export const openRank = (hours: string | undefined): number =>
  !hours || /^No hours/i.test(hours)
    ? 1
    : /closed|isn't on/i.test(hours)
      ? 2
      : 0;

/**
 * The minute a venue says it opens, read from its own published words for the
 * day ("As published: Sat 7:30am - 4:30pm" → 450). Undefined when the words
 * carry no opening clock time: unknown, never midnight.
 */
export function opensAt(hours: string | undefined): number | undefined {
  if (!hours || openRank(hours) !== 0) return undefined;
  const m = /(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?/i.exec(
    hours.replace(/^As published:\s*/i, ""),
  );
  if (!m) return undefined;
  const h = Number(m[1]) % 12;
  return (m[3]!.toLowerCase() === "p" ? h + 12 : h) * 60 + Number(m[2] ?? 0);
}

/**
 * For the start of a day: venues that say they are open, earliest opening
 * first; then ones that say nothing; then ones shut that day. A reorder only.
 */
export const earliestFirst = (
  a: string | undefined,
  b: string | undefined,
): number =>
  openRank(a) - openRank(b) ||
  (opensAt(a) ?? 24 * 60) - (opensAt(b) ?? 24 * 60);

/** Weekday and day as a visitor says it: "Friday, Dec 18". */
export function longDay(date: string): string {
  const names = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const d = new Date(`${date}T12:00:00Z`);
  return `${names[d.getUTCDay()]}, ${dayLabel(date).replace(/^\w+, /, "")}`;
}

/** Just the weekday: "Friday". */
export const weekday = (date: string): string => longDay(date).split(",")[0]!;
