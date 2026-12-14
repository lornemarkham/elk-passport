import type { Experience } from "@/domain/experience/types";
import { distanceTo } from "@/domain/discovery/proximity";
import type { Point } from "@/domain/discovery/situation";
import { inSeason } from "./inseason";
import { servesFoodOrDrink } from "./eat";
import { readChristmas } from "./themes";
import { askedDay, DISTANCES, youngest, type Ask } from "./discover";

/**
 * **The part of Atlas's pool the Christmas page reads** (M1225). The page
 * asks the whole corpus — six thousand subjects, 6 MB and seconds cold — and keeps two
 * things from it: what reads as Christmas (`findsIn`) and the places to eat and drink
 * within reach (`diningNear`). This keeps exactly those, so the answer is
 * small enough to share between server instances and a cold one does not
 * hand the Atlas wait to whoever arrives first.
 *
 * Nothing is decided here that the page would decide differently: a find is
 * the same find, a restaurant the same restaurant (`slice.test.ts` checks
 * both against a real corpus).
 */
export function christmasSlice(
  experiences: readonly Experience[],
  origin: Point | undefined,
  km: number,
): Experience[] {
  return experiences.filter((e) => {
    if (readChristmas(inSeason(e))) return true;
    if (!servesFoodOrDrink(e)) return false;
    const d = distanceTo(e, origin);
    return d !== undefined && d <= km;
  });
}

/**
 * **The radius Atlas's distance reading is asked at** (QA-461f05c7daf72c2e).
 * Christmas reads only the kilometres of a reading, never its `within` flag,
 * and `beyond=flag` returns every measured subject whatever the radius, so
 * one reading per town answers every How far. Asked at the smallest choice so
 * an area-only bound is kept for as many subjects as Atlas holds one (the
 * radius only decides which bounds arrive; none is ever a number to filter).
 * Before, each radius was its own cold Atlas read and its own shared slice: a
 * customer who chose "Within 10 km" waited 18 s on production, the menu
 * showing 30 km the whole time, and moved on to 30 km's answer.
 */
export const READING_KM: number = DISTANCES[0];

/** The widest How far: one shared slice keeps the dining for all of them. */
export const SLICE_KM: number = DISTANCES[DISTANCES.length - 1];

/**
 * **How many subjects one stored piece of the shared slice holds** (M1225).
 * One Data Cache item holds at most 2 MB ("items larger won't be cached",
 * Vercel's limits table), so `corpus.ts` stores the slice in pieces of this
 * many. Measured 2026-12-09 on the production corpus (10,051 subjects):
 * Vernon's whole slice is 1,521 subjects and 3.07 MB, its largest piece
 * 363 KB; an age's `forAge` and a day's `onDate` add under 50 KB a piece.
 * The whole slice is bound by nothing here — only a piece must fit.
 */
export const SLICE_PIECE = 150;

/**
 * **What the shared slice depends on, and nothing else** — so changing How
 * far, or the older child's age, or the days of a range, reads the slice
 * already filled instead of making a cold one (QA-01511970097ceab3). Atlas is
 * asked only the youngest age and a single day (`youngest`, `askedDay`); the
 * page cuts the dining to the asked radius itself (`christmasSlice`).
 */
export function sliceKey(
  ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">,
): {
  readonly at?: string;
  readonly km: number;
  readonly ages: readonly number[];
  readonly from?: string;
} {
  const age = youngest({ ...ask, themes: [], budget: "any" });
  const day = askedDay({ ...ask, themes: [], budget: "any" });
  return {
    ...(ask.at ? { at: ask.at } : {}),
    km: Math.max(ask.km, SLICE_KM),
    ages: age === undefined ? [] : [age],
    ...(day ? { from: day } : {}),
  };
}

/**
 * **The slice Tonight will ask for, while the page answers something else**
 * (QA-67a9ff718cdd58b6). A single day is its own Atlas read, so the first
 * "Tonight" of the day in a town waited ~20 s cold on production, longer than
 * a customer (or the journey robot's 15 s) waits; the address never changed
 * and the page went on showing every date. The page warms this key in the
 * background while it answers the undated ask, so the choice is already
 * held when it is made. Nothing to warm when the ask is already today.
 */
export function tonightKey(
  ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">,
  today: string,
): ReturnType<typeof sliceKey> | null {
  const key = sliceKey({ ...ask, from: today, to: today });
  return sliceKey(ask).from === today ? null : key;
}

/**
 * **The slice a weekend, tomorrow or any range will ask for, while the page
 * answers one day** (QA-4749e7385b7645fd). A range asks Atlas no day
 * (`askedDay`), so it reads the undated slice with the same youngest age;
 * a page opened on a single day (Tonight, a chosen date) never filled it,
 * and the first "This weekend" waited on a cold corpus read. Nothing to warm
 * when the page already asks no day.
 */
export function rangeKey(
  ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">,
): ReturnType<typeof sliceKey> | null {
  if (sliceKey(ask).from === undefined) return null;
  const key = sliceKey(ask);
  return { at: key.at, km: key.km, ages: key.ages };
}

/**
 * **The first answer if it is back in time, else another** (QA-dca7ad3551639201).
 * `late` says which. The first read is never cancelled — its caller decides
 * whether to keep it going — and its failure after the wait is swallowed
 * here, so a late outage is never an unhandled rejection.
 */
export async function answerWithin<T>(
  first: Promise<T>,
  ms: number,
  instead: () => Promise<T>,
): Promise<{ readonly value: T; readonly late: boolean }> {
  const LATE = Symbol("late");
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = new Promise<typeof LATE>((resolve) => {
    timer = setTimeout(() => resolve(LATE), ms);
  });
  try {
    const won = await Promise.race([first, wait]);
    if (won !== LATE) return { value: won as T, late: false };
  } finally {
    clearTimeout(timer);
  }
  first.catch(() => undefined);
  return { value: await instead(), late: true };
}
