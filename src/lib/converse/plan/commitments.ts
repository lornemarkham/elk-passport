import type { Meal, NamedWish, PlanRequest } from "./request";

/**
 * **What a person pinned down in their words** (M2011) — the times, named
 * places and comparisons a plan must keep, read by rules and never by a model.
 *
 * > "Two adults skiing on December 19, from 8am to 7pm. Coffee before 9am,
 * > skiing until 1pm, late lunch at 1:30pm, drinks at Long John's at 4pm.
 * > Compare staying at Bulldog Friday night versus driving up Saturday."
 *
 * Each of those is a hard fact in the sense of `trust.ts`: the day's window
 * (8:00–19:00, not "until 1pm"), a meal's time (1:30, not 11:05), a place
 * named (Long John's, resolved against Atlas afterwards and said plainly when
 * Atlas does not hold it), a question to answer (stay or drive). A model may
 * understand the rest of the sentence; it cannot move these.
 */

const MERIDIEM = String.raw`(?:\s?(a\.?m\.?|p\.?m\.?))?`;
const CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?` + MERIDIEM;

/** "8am", "1:30 pm", "4", "noon". `hint` is the meridiem to assume when none is said. */
export function clockOf(
  hour: string | undefined,
  minute: string | undefined,
  meridiem: string | undefined,
  hint?: "am" | "pm",
): number | undefined {
  if (hour === undefined) return undefined;
  let h = Number(hour);
  const m = minute ? Number(minute) : 0;
  if (!Number.isInteger(h) || h > 24 || m > 59) return undefined;
  const md = meridiem?.toLowerCase().replace(/\./g, "") ?? hint;
  if (md === "pm" && h < 12) h += 12;
  if (md === "am" && h === 12) h = 0;
  if (!md && h >= 1 && h <= 6) h += 12; // "lunch at 1:30", "drinks at 4": afternoons
  return h * 60 + m;
}

const NOON = /\bnoon\b/gi;

function withNoon(text: string): string {
  return text.replace(NOON, "12:00 pm");
}

const MEAL_NOUNS: readonly [RegExp, Meal][] = [
  [/\b(breakfast)\b/i, "breakfast"],
  [/\b(coffee|espresso|latte)\b/i, "coffee"],
  [/\b(lunch)\b/i, "lunch"],
  [/\b(dinner|supper)\b/i, "dinner"],
  [/\b(drinks?|a drink|beers?|pints?|apr[eè]s|cocktails?)\b/i, "apres"],
  [/\b(dessert|treat)\b/i, "treat"],
];

const mealIn = (s: string): Meal | undefined =>
  MEAL_NOUNS.find(([re]) => re.test(s))?.[1];

/** A capitalised name after at/to/visit/try: "Long John's", "the Bulldog", "Raven Ridge Grill". */
const NAME = String.raw`((?:the\s+)?[A-Z][\p{L}0-9'’&.-]*(?:\s+(?:(?:of|the|and|&)\s+)?[A-Z][\p{L}0-9'’&.-]*){0,4})`;

const TIME_WORDS =
  /\s+(?:on\s+)?(?:(?:mon|tues?|wednes|thurs?|fri|satur|sun)day|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|tonight|tomorrow|morning|afternoon|evening|night)\b.*$/i;

/** A name as said, without the day or time that followed it ("Bulldog Friday" -> "Bulldog"). */
const cleanName = (n: string): string => n.replace(TIME_WORDS, "").trim();

export interface Commitments {
  readonly from?: number;
  readonly to?: number;
  readonly skiUntil?: number;
  readonly skiFrom?: number;
  readonly mealAt?: Partial<Record<Meal, number>>;
  readonly mealBy?: Partial<Record<Meal, number>>;
  readonly late?: readonly Meal[];
  readonly named?: readonly NamedWish[];
  readonly compareStay?: NonNullable<PlanRequest["compareStay"]>;
}

export function commitmentsIn(said: string): Commitments {
  const text = withNoon(said.slice(0, 600));
  const out: {
    -readonly [K in keyof Commitments]: Commitments[K];
  } = {};

  // The day's window: "from 8am to 7pm", "8am–7pm", "between 8 and 7".
  const range = new RegExp(
    String.raw`(?:\bfrom\s+|\bbetween\s+)?\b${CLOCK}\s*(?:-|–|—|to|until|till|and)\s*${CLOCK}`,
    "i",
  ).exec(text);
  if (range) {
    const [, h1, m1, md1, h2, m2, md2] = range;
    // "8 to 7": the second is evening when it is not after the first on a morning clock.
    const end = clockOf(h2, m2, md2);
    let start = clockOf(
      h1,
      m1,
      md1 ?? (md2 && end !== undefined ? undefined : undefined),
    );
    if (start !== undefined && end !== undefined) {
      // "8 to 7pm": the first number takes the morning.
      if (!md1 && Number(h1) >= 6 && Number(h1) <= 11)
        start = Number(h1) * 60 + (m1 ? Number(m1) : 0);
      if (end > start && end - start >= 60) {
        // A bare "until 1pm" is not a window; a window has "from"/"to" language.
        if (
          /\bfrom\b|\bbetween\b|\d\s*(?:-|–|—|to)\s*\d/i.test(range[0]) &&
          !/^until|^till/i.test(range[0])
        ) {
          out.from = start;
          out.to = end;
        }
      }
    }
  }

  // "skiing until 1pm", "ski until 1", "on the hill till 1pm".
  const skiUntil = new RegExp(
    String.raw`\b(?:ski(?:ing)?|snowboard(?:ing)?|on the (?:hill|mountain|slopes))\b[^.;,]{0,25}?\b(?:until|till|til|to|till about|until about)\s+${CLOCK}`,
    "i",
  ).exec(text);
  if (skiUntil) {
    const t = clockOf(skiUntil[1], skiUntil[2], skiUntil[3], "pm");
    if (t !== undefined) out.skiUntil = t;
  }
  const skiFrom = new RegExp(
    String.raw`\b(?:ski(?:ing)?|snowboard(?:ing)?)\b[^.;,]{0,25}?\b(?:from|starting|starting at|at)\s+${CLOCK}`,
    "i",
  ).exec(text);
  if (skiFrom) {
    const t = clockOf(skiFrom[1], skiFrom[2], skiFrom[3], "am");
    if (t !== undefined && (out.skiUntil === undefined || t < out.skiUntil))
      out.skiFrom = t;
  }

  // Meal times, clause by clause: "late lunch at 1:30pm", "coffee before 9am".
  const mealAt: Partial<Record<Meal, number>> = {};
  const mealBy: Partial<Record<Meal, number>> = {};
  const late: Meal[] = [];
  for (const clause of text.split(/[.;,]|\band\b|\bthen\b/i)) {
    const meal = mealIn(clause);
    if (!meal) continue;
    if (
      /\blate\b/i.test(clause) &&
      /\b(lunch|dinner|breakfast)\b/i.test(clause)
    )
      late.push(meal);
    const at = new RegExp(
      String.raw`\b(?:at|around|about|@|for)\s+${CLOCK}`,
      "i",
    ).exec(clause);
    const by = new RegExp(
      String.raw`\b(?:before|by|no later than)\s+${CLOCK}`,
      "i",
    ).exec(clause);
    const hint = meal === "coffee" || meal === "breakfast" ? "am" : undefined;
    if (by && !/\bski/i.test(clause)) {
      const t = clockOf(by[1], by[2], by[3], hint);
      if (t !== undefined) mealBy[meal] = t;
    } else if (at && !/\bski/i.test(clause)) {
      const t = clockOf(at[1], at[2], at[3], hint);
      if (t !== undefined) mealAt[meal] = t;
    }
  }
  if (Object.keys(mealAt).length) out.mealAt = mealAt;
  if (Object.keys(mealBy).length) out.mealBy = mealBy;
  if (late.length) out.late = [...new Set(late)];

  // Named places: "drinks at Long John's at 4pm", "dinner at Raven Ridge Grill".
  const named: NamedWish[] = [];
  const nameRe = new RegExp(
    String.raw`\b(?:(drinks?|a drink|beers?|pints?|apr[eè]s|coffee|breakfast|lunch|dinner|supper|dessert|stop|stopping|stay(?:ing)?|visit(?:ing)?|go(?:ing)? to|head(?:ing)? to|try(?:ing)?|eat(?:ing)?|drink(?:ing)?)\s+(?:at|in|to|by)\s+|\b(?:visit|try|see|go to)\s+)${NAME}(?:\s+(?:at|around|about|by)\s+${CLOCK})?`,
    "gu",
  );
  for (const m of text.matchAll(nameRe)) {
    const verb = m[1] ?? "";
    // "staying at Bulldog" is the stay comparison's, not a stop.
    if (/^stay/i.test(verb)) continue;
    const name = cleanName(m[2]!);
    if (name.length < 2) continue;
    if (
      /^(the\s+)?(village|mountain|hill|resort|town|lodge|morning|afternoon|evening|night|day|friday|saturday|sunday|monday|tuesday|wednesday|thursday|december|january|february|march|april|may|june|july|august|september|october|november)\b/i.test(
        name,
      )
    )
      continue;
    const at = clockOf(
      m[3],
      m[4],
      m[5],
      /drink|beer|pint|apr|cocktail/i.test(verb) ? "pm" : undefined,
    );
    const meal = mealIn(verb);
    named.push({
      name,
      ...(meal ? { meal } : {}),
      ...(at !== undefined ? { at } : {}),
    });
  }
  if (named.length) out.named = named.slice(0, 4);

  // "Compare staying at Bulldog Friday night versus driving up Saturday morning."
  if (
    /\b(compare|comparing|versus|vs\.?|or|rather than|instead of)\b/i.test(
      text,
    ) &&
    /\b(stay|staying|overnight|sleep|night before|friday night|book)\b/i.test(
      text,
    ) &&
    /\b(driv(?:e|ing)|commut|drive up|up (?:on|that) (?:the )?morning|day[- ]?trip)/i.test(
      text,
    )
  ) {
    const venue = new RegExp(
      String.raw`\b(?:stay(?:ing)?|sleep(?:ing)?|book(?:ing)?)\s+(?:at|in)\s+${NAME}`,
      "u",
    ).exec(text);
    const v = venue ? cleanName(venue[1]!) : "";
    out.compareStay = v.length >= 2 ? { venue: v } : {};
  }
  return out;
}

/** Fold what the words pinned into a request (the rules' reading). */
export function withCommitments(
  r: PlanRequest,
  c: Commitments,
  brief: { readonly homeBy?: number; readonly startAt?: number },
): PlanRequest {
  let from = c.from ?? r.from;
  let to = c.to ?? r.to;
  // "skiing until 1pm" ends the skiing, not the day.
  if (
    c.to === undefined &&
    c.skiUntil !== undefined &&
    to === c.skiUntil &&
    brief.homeBy === c.skiUntil
  )
    to = undefined;
  if (c.from === undefined && c.skiFrom !== undefined && from === c.skiFrom)
    from = undefined;
  // Hours the brief worked out from a start and a bound the words gave differently are stale.
  const hours =
    from !== undefined &&
    to !== undefined &&
    (c.from !== undefined || c.skiUntil !== undefined)
      ? undefined
      : r.hours;
  return {
    ...r,
    hours,
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
    ...(c.skiUntil !== undefined ? { skiUntil: c.skiUntil } : {}),
    ...(c.skiFrom !== undefined ? { skiFrom: c.skiFrom } : {}),
    ...(c.mealAt ? { mealAt: c.mealAt } : {}),
    ...(c.mealBy ? { mealBy: c.mealBy } : {}),
    ...(c.late ? { lateMeals: c.late } : {}),
    ...(c.named ? { named: c.named } : {}),
    ...(c.compareStay ? { compareStay: c.compareStay } : {}),
    meals: [
      ...new Set([
        ...(r.meals ?? []),
        ...Object.keys(c.mealAt ?? {}),
        ...Object.keys(c.mealBy ?? {}),
        ...(c.late ?? []),
        ...(c.named ?? []).flatMap((n) => (n.meal ? [n.meal] : [])),
      ] as Meal[]),
    ],
  };
}
