import {
  type Cost,
  type Nature,
  type Stop,
  type StopType,
  hasWhen,
} from "./stops";

/**
 * **Filtering the village, without pretending to know.**
 *
 * A filter answers one of three ways for a stop: it `matches`, it `fails`, or
 * Atlas `doesn't say`. A stop Atlas says nothing about is never silently
 * dropped (that would hide most of the village) and never silently passed
 * (that would claim a fact): it goes in a second group, "not confirmed", with
 * the filters it could not be checked against named on the card.
 *
 * Passport's rule for events is stricter, because a date is the point: a
 * dated event on another day fails the date filter, and an undated thing
 * isn't confirmed for it.
 */
export type Who = "any" | "family" | "couples";
export type Where = "any" | "indoor" | "outdoor";
export type Budget = "any" | "free" | "under-20" | "under-50";

export interface Filters {
  /** `YYYY-MM-DD`, or "" for any day. */
  readonly date: string;
  /** Minutes after midnight: only things on at or after this time. -1 = any. */
  readonly after: number;
  readonly who: Who;
  readonly where: Where;
  readonly budget: Budget;
  /** Empty = every type. */
  readonly types: readonly StopType[];
  /** Places that are there, or dated events: apart (M1266). */
  readonly nature: Nature | "any";
  /**
   * Several days at once, as "this weekend" is: a stop matches when it is on
   * any of them. Empty or absent = the single `date` above.
   */
  readonly window?: readonly string[];
  /**
   * "on": only what Atlas places on Silver Star Mountain. Anything Atlas places
   * elsewhere is left out; anything it places nowhere is not confirmed.
   */
  readonly mountain?: "any" | "on";
}

export const NO_FILTERS: Filters = {
  date: "",
  after: -1,
  who: "any",
  where: "any",
  budget: "any",
  types: [],
  nature: "any",
};

export type Verdict = "match" | "fail" | "unsure";

/** ISO weekday (Mon 1) of a `YYYY-MM-DD`, read as the calendar date it is. */
export function isoWeekday(day: string): number {
  const d = new Date(`${day}T12:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

/** `YYYY-MM-DD` plus `n` calendar days, read as the calendar date it is. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * This weekend, as a visitor means it: the rest of the weekend when today is
 * part of one, otherwise the coming Saturday and Sunday.
 */
export function weekendDays(today: string): string[] {
  const wd = isoWeekday(today);
  if (wd >= 6)
    return Array.from({ length: 8 - wd }, (_, i) => addDays(today, i));
  const sat = 6 - wd;
  return [addDays(today, sat), addDays(today, sat + 1)];
}

/** Whether a stop is on a day, from what Atlas states: match, fail, or unsure. */
export function onDay(s: Stop, day: string): Verdict {
  if (!day) return "match";
  const w = s.when;
  if (w.day) return w.day === day ? "match" : "fail";
  if (w.days?.length) return w.days.includes(day) ? "match" : "fail";
  if (w.weekdays?.length)
    return w.weekdays.includes(isoWeekday(day)) ? "match" : "fail";
  // A place with only quoted hours is open or not by those sentences, which
  // Passport quotes and does not parse: it is not confirmed either way.
  return "unsure";
}

/** Whether a stop is still on at or after a time of day. */
export function atTime(s: Stop, after: number): Verdict {
  if (after < 0) return "match";
  const { startMin, endMin } = s.when;
  if (endMin !== undefined) return endMin >= after ? "match" : "fail";
  if (startMin !== undefined) return startMin >= after ? "match" : "fail";
  if (s.when.times?.length) {
    const ok = s.when.times.some((t) => {
      const m = /^(\d{1,2}):(\d{2})/.exec(t);
      return m ? Number(m[1]) * 60 + Number(m[2]) >= after : false;
    });
    return ok ? "match" : "fail";
  }
  return "unsure";
}

function whoVerdict(s: Stop, who: Who): Verdict {
  if (who === "any") return "match";
  if (who === "family") {
    if (s.kids === "suitable") return "match";
    if (s.kids === "not-suitable") return "fail";
    // Tubing, skating and Santa are what a family does, but Atlas states no
    // age for them: Passport's own suggestion, shown as such, not as a fact.
    return s.familyFit ? "match" : "unsure";
  }
  // Couples: Atlas holds no "for couples" fact. This is Passport's own
  // suggestion from what a stop is, and a thing Atlas says is for adults only
  // or not for children is the only hard yes.
  if (s.kids === "not-suitable") return "match";
  return s.dateNight ? "match" : "fail";
}

/** Atlas's own place for a stop: on the mountain, elsewhere, or not stated. */
export function mountainVerdict(s: Stop, scope?: "any" | "on"): Verdict {
  if (scope !== "on") return "match";
  if (!s.locality) return "unsure";
  return /silver\s*star/i.test(s.locality) ? "match" : "fail";
}

/** Over several days, a stop is on if it is on any of them. */
function dayVerdictOf(s: Stop, f: Filters): Verdict {
  if (!f.window?.length) return onDay(s, f.date);
  const v = f.window.map((d) => onDay(s, d));
  if (v.includes("match")) return "match";
  return v.includes("unsure") ? "unsure" : "fail";
}

function whereVerdict(s: Stop, where: Where): Verdict {
  if (where === "any") return "match";
  if (s.setting === "unknown") return "unsure";
  if (s.setting === "mixed") return "match";
  return s.setting === where ? "match" : "fail";
}

const COST_UNDER: Record<Exclude<Budget, "any">, readonly Cost[]> = {
  free: ["free"],
  "under-20": ["free", "under-20"],
  "under-50": ["free", "under-20", "20-50"],
};

function budgetVerdict(s: Stop, budget: Budget): Verdict {
  if (budget === "any") return "match";
  if (s.cost === "unknown") return "unsure";
  return COST_UNDER[budget].includes(s.cost) ? "match" : "fail";
}

export interface Checked {
  readonly stop: Stop;
  /** Filter names Atlas gave no answer for, in words. Empty on a full match. */
  readonly unsure: readonly string[];
}

export interface Result {
  readonly matches: readonly Checked[];
  readonly unconfirmed: readonly Checked[];
  readonly hidden: number;
}

export function applyFilters(stops: readonly Stop[], f: Filters): Result {
  const matches: Checked[] = [];
  const unconfirmed: Checked[] = [];
  let hidden = 0;
  for (const stop of stops) {
    if (
      (f.types.length && !f.types.includes(stop.type)) ||
      (f.nature !== "any" && stop.nature !== f.nature)
    ) {
      hidden++;
      continue;
    }
    const checks: [string, Verdict][] = [
      ["the day", dayVerdictOf(stop, f)],
      ["on the mountain", mountainVerdict(stop, f.mountain)],
      ["the time", atTime(stop, f.after)],
      ["who it suits", whoVerdict(stop, f.who)],
      ["indoor or outdoor", whereVerdict(stop, f.where)],
      ["the price", budgetVerdict(stop, f.budget)],
    ];
    if (checks.some(([, v]) => v === "fail")) {
      hidden++;
      continue;
    }
    const unsure = checks.filter(([, v]) => v === "unsure").map(([n]) => n);
    (unsure.length ? unconfirmed : matches).push({ stop, unsure });
  }
  return { matches, unconfirmed, hidden };
}

/** Is any filter narrowing the list? */
export const isFiltered = (f: Filters): boolean =>
  Boolean(f.date) ||
  Boolean(f.window?.length) ||
  f.mountain === "on" ||
  f.after >= 0 ||
  f.who !== "any" ||
  f.where !== "any" ||
  f.budget !== "any" ||
  f.nature !== "any" ||
  f.types.length > 0;

/** Everything Atlas states about when, kept for the weekly view. */
export function recurring(stops: readonly Stop[]): Stop[] {
  return stops.filter(
    (s) => !s.when.day && (s.when.weekdays?.length || s.when.hours?.length),
  );
}

/** How much of the village Atlas can answer a question about. */
export function coverage(stops: readonly Stop[]) {
  const n = stops.length;
  const count = (p: (s: Stop) => boolean) => stops.filter(p).length;
  return {
    total: n,
    withWhen: count((s) => hasWhen(s.when)),
    withPrice: count((s) => s.cost !== "unknown"),
    withSetting: count((s) => s.setting !== "unknown"),
    withPhoto: count((s) => Boolean(s.picture)),
    withPoint: count((s) => Boolean(s.at)),
  };
}

export const dayStops = (stops: readonly Stop[], day: string): Stop[] =>
  stops.filter((s) => onDay(s, day) === "match" && Boolean(s.when.day));
