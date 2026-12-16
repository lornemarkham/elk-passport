import { addDays } from "@/domain/silverstar/filters";
import { HORIZON_DAYS } from "@/domain/mountain/plan";
import { prune, type PlanRequest } from "./request";

/**
 * **What a model's reading is trusted with** (M1983) — the boundary, measured.
 *
 * Run against today's production corpus with a 14B local model, the model's
 * whole reading moved Vernon requests to SilverStar, added "free things only"
 * to four requests nobody said it in, started days at midnight, gave three
 * students "children", and dropped a stated $200 when asked to "make it
 * cheaper". The words had all of those right.
 *
 * So the line is drawn by kind of fact, not by trust in a model:
 *
 * - **Fuzzy, closed-set meaning** — interests, things they won't do, meals,
 *   moods, cautions, whether it's a family or friends — is where a model reads
 *   better than rules ("nothing too strenuous", "the little one gets bored"),
 *   and every word it can return is from a closed set. Taken, joined with the
 *   rules' reading.
 * - **Hard facts** — the date, the times, the money, how many people, the
 *   children's ages, where — are the rules' reading of the person's words.
 *   A model may fill one only where the rules found none *and* the number is
 *   one the person actually said. A place is only ever moved by the words.
 */
const NUMBER_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  hundred: 100,
  couple: 2,
  pair: 2,
};

/** Every number a person's words contain, in digits or words. */
export function numbersSaid(...texts: string[]): Set<number> {
  const out = new Set<number>();
  for (const t of texts) {
    const lower = t.toLowerCase().replace(/,(?=\d{3})/g, "");
    for (const m of lower.matchAll(/\d+(?:\.\d+)?/g)) out.add(Number(m[0]));
    for (const m of lower.matchAll(/[a-z]+/g))
      if (NUMBER_WORDS[m[0]] !== undefined) out.add(NUMBER_WORDS[m[0]]!);
  }
  return out;
}

/** Numbers written just before an adult word: "2 adults", "three grown-ups". */
export function adultsSaid(said: string): Set<number> {
  const out = new Set<number>();
  const lower = said.toLowerCase();
  for (const m of lower.matchAll(
    /\b([a-z]+|\d+)\s+(?:of us\s+)?(?:adults?|grown[- ]?ups?|parents|grandparents)\b/g,
  ))
    for (const n of numbersSaid(m[1]!)) out.add(n);
  return out;
}

const KID_WORDS =
  /\b(kids?|children|child|son|daughter|boys?|girls?|teens?|teenagers?|toddlers?|baby|babies|niece|nephew|grand(kids|children|son|daughter)|year[- ]old)\b/i;
const MONEY_WORDS = /\$|\b(dollars?|bucks|budget|spend|cad)\b/i;
const DATE_WORDS =
  /\b(today|tonight|tomorrow|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*|\d{1,2}(st|nd|rd|th))\b/i;

const NEEDS =
  /\b(?:allerg|wheelchair|stroller|pram|walker|mobility|step|stairs|access|cane|crutch|diet|gluten|celiac|coeliac|vegan|vegetarian|halal|kosher|dairy|nut|pregnan|nap|dog|pet|asthma|diabet|epilep|autis|sensory|hearing|deaf|blind|sight|medical|medicat|injur|knee|hip|back pain)/i;

export function trustedReading(
  model: PlanRequest,
  rules: PlanRequest,
  said: string,
  today: string,
): PlanRequest {
  const nums = numbersSaid(said);
  const said_ = (n: number | undefined) => n !== undefined && nums.has(n);

  // Party: the rules' counts; the model's kind where the rules have none;
  // the model's counts only where they are numbers the person said.
  const kidsSaid = KID_WORDS.test(said);
  const rp = rules.party ?? {};
  const mp = model.party ?? {};
  const kids =
    rp.kids ??
    (kidsSaid && mp.kids?.length
      ? mp.kids.map((k) => (said_(k.age) ? { age: k.age } : {}))
      : undefined);
  const party = prune({
    kind:
      rp.kind ??
      (mp.kind === "family" && !kidsSaid && !/\bfamily\b/i.test(said)
        ? undefined
        : mp.kind),
    size: rp.size ?? (said_(mp.size) ? mp.size : undefined),
    // "Two teenagers" says two people, not two adults.
    adults:
      rp.adults ??
      (adultsSaid(said).has(mp.adults ?? -1) ? mp.adults : undefined),
    kids,
  });

  // Money: the rules' reading; else a number the person said beside money words.
  const budget =
    rules.budget ??
    (MONEY_WORDS.test(said) &&
    (said_(model.budget?.total) || said_(model.budget?.perPerson))
      ? prune({
          ...(said_(model.budget?.total) ? { total: model.budget!.total } : {}),
          ...(said_(model.budget?.perPerson)
            ? { perPerson: model.budget!.perPerson }
            : {}),
        })
      : undefined);

  // The day: the rules' date; else the model's, where the words name a day.
  const dateOk =
    model.date !== undefined &&
    model.date >= today &&
    model.date <= addDays(today, HORIZON_DAYS) &&
    DATE_WORDS.test(said);
  const date = rules.date ?? (dateOk ? model.date : undefined);

  return prune({
    ...rules,
    ...(date ? { date, dateSaid: rules.dateSaid ?? model.dateSaid } : {}),
    ...(Object.keys(party).length ? { party } : {}),
    ...(budget ? { budget } : {}),
    interests: [
      ...new Set([...(rules.interests ?? []), ...(model.interests ?? [])]),
    ],
    // A model's all-day "indoors" doesn't override the words' "indoors after lunch".
    avoid: [
      ...new Set([
        ...(rules.avoid ?? []),
        ...(model.avoid ?? []).filter(
          (a) => !(rules.indoorsAfter && a === "outdoors"),
        ),
      ]),
    ],
    ...(rules.indoorsAfter ? { indoorsAfter: rules.indoorsAfter } : {}),
    meals: [
      ...new Set([...(rules.meals ?? []), ...(model.meals ?? [])]),
    ].filter((m) => !(rules.skipMeals ?? []).includes(m)),
    skipMeals: [
      ...new Set([...(rules.skipMeals ?? []), ...(model.skipMeals ?? [])]),
    ].filter((m) => !(rules.meals ?? []).includes(m)),
    moods: [...new Set([...(rules.moods ?? []), ...(model.moods ?? [])])],
    // A caution is free text: it must name a need (access, diet, health, a pet)
    // and share a real word with what was said. Preferences go elsewhere.
    cautions: [
      ...new Set([
        ...(rules.cautions ?? []),
        ...(model.cautions ?? []).filter(
          (c) =>
            NEEDS.test(c) &&
            c
              .toLowerCase()
              .split(/[^a-z]+/)
              .some(
                (w) =>
                  w.length >= 4 && said.toLowerCase().includes(w.slice(0, 5)),
              ),
        ),
      ]),
    ].slice(0, 4),
    ...(rules.maxDriveMinutes === undefined && said_(model.maxDriveMinutes)
      ? { maxDriveMinutes: model.maxDriveMinutes }
      : {}),
  });
}
