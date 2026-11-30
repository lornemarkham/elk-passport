import { isoWeekday } from "./filters";
import type { Stop } from "./stops";

/**
 * **A schedule that repeats, read from Atlas's dated sessions.**
 *
 * Atlas holds "Night Skiing (Friday, January 8)" as one dated event per night.
 * A visitor wants "Friday and Saturday nights, December 11 to March 13". That
 * is one reading of the dates and nothing more: it names the weekdays the
 * dated sessions fall on and the first and last date, says how many dates
 * Atlas holds, and lists them. A week Atlas lists no date for is not claimed.
 */
export interface Series {
  readonly key: string;
  readonly title: string;
  readonly stops: readonly Stop[];
  /** Sorted `YYYY-MM-DD`. */
  readonly days: readonly string[];
  /** ISO weekdays the sessions fall on. */
  readonly weekdays: readonly number[];
  /** The clock time every session shares, when they all state the same one. */
  readonly startMin?: number;
}

/** "Night Skiing (Friday, December 11)" and "(Jan 8)" share one series key. */
export const seriesKey = (title: string): string =>
  title
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Series of at least `min` dated sessions. */
export function seriesOf(stops: readonly Stop[], min = 3): Series[] {
  const groups = new Map<string, Stop[]>();
  for (const s of stops) {
    if (!s.when.day) continue;
    const k = seriesKey(s.title);
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups.entries()]
    .filter(([, g]) => g.length >= min)
    .map(([key, g]) => {
      const sorted = [...g].sort((a, b) =>
        a.when.day!.localeCompare(b.when.day!),
      );
      const days = sorted.map((s) => s.when.day!);
      const starts = new Set(sorted.map((s) => s.when.startMin));
      const only = starts.size === 1 ? [...starts][0] : undefined;
      return {
        key,
        title: sorted[0].title.replace(/\s*\([^)]*\)\s*$/, "").trim(),
        stops: sorted,
        days,
        weekdays: [...new Set(days.map(isoWeekday))].sort(),
        startMin: only,
      };
    })
    .sort((a, b) => a.days[0].localeCompare(b.days[0]));
}

const NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG = [
  "",
  "Mondays",
  "Tuesdays",
  "Wednesdays",
  "Thursdays",
  "Fridays",
  "Saturdays",
  "Sundays",
];

export const weekdayShort = (n: number): string => NAMES[n] ?? "";

/** "Fridays and Saturdays". */
export function weekdaysText(days: readonly number[]): string {
  const names = days.map((d) => LONG[d]);
  return names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The series' session on a day, else its next one on or after `from`. */
export function nextSession(s: Series, from: string): Stop | undefined {
  return s.stops.find((x) => x.when.day! >= from);
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "Fri, Dec 11": a calendar date with no zone, read as the date it is. */
export function dayLabel(day: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return day;
  return `${NAMES[isoWeekday(day)]}, ${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}`;
}
