import { z } from "zod";

/**
 * **What somebody asked for, as one checked structure** (M1983).
 *
 * > "We're a family of four with two kids aged 6 and 10. Nobody skis. We have
 * > $200 to spend on Saturday, including lunch. What should we do?"
 *
 * A sentence like that is read (by a model where one is configured, by rules
 * always) into this request, and only this request reaches the planner. Every
 * field is a number the person said, a date worked out from their words, or a
 * word from a **closed set** below — never a place, a price or an hour. Places
 * come from Atlas afterwards (`candidates.ts`), and nothing here can name one.
 *
 * The request is the conversation's memory: a refinement ("make it cheaper",
 * "we'd rather be indoors") is read against the previous request and changes
 * only what it mentions (doctrine §2.5: honour the change, leave the rest).
 */

/** Things to do or see, in a person's words, each one Passport can look for in Atlas. */
export const INTERESTS = [
  "skiing",
  "snowboarding",
  "tubing",
  "skating",
  "snowshoeing",
  "nordic",
  "sledding",
  "hiking",
  "nature",
  "views",
  "museums",
  "history",
  "art",
  "shopping",
  "markets",
  "live-music",
  "shows",
  "movies",
  "games",
  "bowling",
  "swimming",
  "animals",
  "farms",
  "spa",
  "coffee",
  "food",
  "dessert",
  "drinks",
  "wine",
  "beer",
  "christmas",
  "lights",
  "events",
  "play",
  "classes",
  "photography",
] as const;
export type Interest = (typeof INTERESTS)[number];

/** Things somebody said they will not do. A stop that is one of these is left out. */
export const AVOIDS = [
  "skiing",
  "alcohol",
  "outdoors",
  "indoors",
  "long-drive",
  "events",
  "shopping",
] as const;
export type Avoid = (typeof AVOIDS)[number];

export const MEALS = [
  "breakfast",
  "coffee",
  "lunch",
  "dinner",
  "treat",
  "apres",
] as const;
export type Meal = (typeof MEALS)[number];

export const MOODS = [
  "adventurous",
  "relaxed",
  "cozy",
  "romantic",
  "active",
  "festive",
  "budget",
] as const;
export type Mood = (typeof MOODS)[number];

export const PARTY_KINDS = ["solo", "couple", "family", "friends"] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];

export interface Party {
  readonly kind?: PartyKind;
  /** Everybody going, where a number was said ("family of four"). */
  readonly size?: number;
  readonly adults?: number;
  /** Each child said, with the age only where an age was given. */
  readonly kids?: readonly { readonly age?: number }[];
}

export interface Budget {
  /** Dollars for everybody, for the day. */
  readonly total?: number;
  /** Dollars a person, where that is how it was said. */
  readonly perPerson?: number;
  /** "Including lunch": the meals the money has to cover. */
  readonly includes?: readonly Meal[];
  /** "Free things only". */
  readonly freeOnly?: boolean;
}

/** A place they named ("drinks at Long John's at 4pm"): resolved against Atlas, never invented. */
export interface NamedWish {
  readonly name: string;
  readonly meal?: Meal;
  /** Minutes after midnight, where a time was said. */
  readonly at?: number;
}

export interface PlanRequest {
  /** `YYYY-MM-DD` the day is for. */
  readonly date?: string;
  /** How the day was said ("Saturday", "tomorrow"), to say it back. */
  readonly dateSaid?: string;
  /** Minutes after midnight the day starts / must end, where said. */
  readonly from?: number;
  readonly to?: number;
  /** Hours available, where said as a length. */
  readonly hours?: number;
  /** Their own skiing, as said: until / from these minutes after midnight. */
  readonly skiUntil?: number;
  readonly skiFrom?: number;
  /** A meal at exactly this time / done before this time, as said. */
  readonly mealAt?: Readonly<Partial<Record<Meal, number>>>;
  readonly mealBy?: Readonly<Partial<Record<Meal, number>>>;
  /** "Late lunch" with no time said: held to the afternoon. */
  readonly lateMeals?: readonly Meal[];
  /** Places they asked for by name. */
  readonly named?: readonly NamedWish[];
  /** "Compare staying the night before with driving up that morning." */
  readonly compareStay?: { readonly venue?: string };
  readonly party?: Party;
  readonly budget?: Budget;
  readonly interests?: readonly Interest[];
  readonly avoid?: readonly Avoid[];
  /** Meals the day should hold. */
  readonly meals?: readonly Meal[];
  /** Meals they said to leave out ("we'll have eaten"). */
  readonly skipMeals?: readonly Meal[];
  /** Indoors only after this meal ("keep us indoors after lunch"); the day before it is open. */
  readonly indoorsAfter?: Meal;
  readonly moods?: readonly Mood[];
  /** A town or mountain id from the scope list, where the words moved the day. */
  readonly place?: string;
  /** Longest drive they will make between stops or to get there, minutes. */
  readonly maxDriveMinutes?: number;
  /** No car: everything within walking distance. */
  readonly walkOnly?: boolean;
  /**
   * Things they care about that Atlas cannot check — an allergy, a
   * wheelchair, a dog. Said back as something to ask about, never as handled.
   */
  readonly cautions?: readonly string[];
  /** Atlas ids they turned down in this conversation. */
  readonly exclude?: readonly string[];
}

export const EMPTY_REQUEST: PlanRequest = {};

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const minutes = z
  .number()
  .int()
  .min(0)
  .max(24 * 60);
const shortText = z.string().trim().min(1).max(80);
/** Ids are Atlas's (uuids, or the stand-in's ids in tests). */
const atlasId = z.string().regex(/^[0-9a-zA-Z_-]{4,64}$/);

/** Parse a closed-set array, keeping the known words and dropping the rest. */
const closed = <T extends readonly [string, ...string[]]>(set: T) =>
  z
    .array(z.unknown())
    .max(40)
    .transform((xs) => {
      const allowed = new Set<string>(set);
      return [
        ...new Set(
          xs.filter(
            (x): x is T[number] => typeof x === "string" && allowed.has(x),
          ),
        ),
      ];
    });

const partySchema = z
  .object({
    kind: z.enum(PARTY_KINDS).optional().catch(undefined),
    size: z.number().int().min(1).max(40).optional().catch(undefined),
    adults: z.number().int().min(0).max(40).optional().catch(undefined),
    kids: z
      .array(
        z.object({
          age: z.number().int().min(0).max(17).optional().catch(undefined),
        }),
      )
      .max(12)
      .optional()
      .catch(undefined),
  })
  .partial();

const budgetSchema = z
  .object({
    total: z.number().min(0).max(100_000).optional().catch(undefined),
    perPerson: z.number().min(0).max(10_000).optional().catch(undefined),
    includes: closed(MEALS).optional().catch(undefined),
    freeOnly: z.boolean().optional().catch(undefined),
  })
  .partial();

/**
 * The one gate every request passes, wherever it came from — the browser's
 * copy of the last turn, or a model's reading. Unknown words are dropped, not
 * refused: a model that adds "museums-ish" loses that word and keeps the rest.
 */
export const requestSchema = z
  .object({
    date: day.optional().catch(undefined),
    dateSaid: shortText.optional().catch(undefined),
    from: minutes.optional().catch(undefined),
    to: minutes.optional().catch(undefined),
    hours: z.number().min(0.5).max(16).optional().catch(undefined),
    skiUntil: minutes.optional().catch(undefined),
    skiFrom: minutes.optional().catch(undefined),
    mealAt: z.record(z.enum(MEALS), minutes).optional().catch(undefined),
    mealBy: z.record(z.enum(MEALS), minutes).optional().catch(undefined),
    lateMeals: closed(MEALS).optional().catch(undefined),
    named: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(60),
          meal: z.enum(MEALS).optional().catch(undefined),
          at: minutes.optional().catch(undefined),
        }),
      )
      .max(4)
      .optional()
      .catch(undefined),
    compareStay: z
      .object({
        venue: z.string().trim().min(2).max(60).optional().catch(undefined),
      })
      .optional()
      .catch(undefined),
    party: partySchema.optional().catch(undefined),
    budget: budgetSchema.optional().catch(undefined),
    interests: closed(INTERESTS).optional().catch(undefined),
    avoid: closed(AVOIDS).optional().catch(undefined),
    meals: closed(MEALS).optional().catch(undefined),
    skipMeals: closed(MEALS).optional().catch(undefined),
    indoorsAfter: z.enum(MEALS).optional().catch(undefined),
    moods: closed(MOODS).optional().catch(undefined),
    place: z
      .string()
      .regex(/^[a-z0-9-]{2,40}$/)
      .optional()
      .catch(undefined),
    maxDriveMinutes: z
      .number()
      .int()
      .min(5)
      .max(600)
      .optional()
      .catch(undefined),
    walkOnly: z.boolean().optional().catch(undefined),
    cautions: z.array(shortText).max(4).optional().catch(undefined),
    exclude: z.array(atlasId).max(40).optional().catch(undefined),
  })
  .partial();

/** A request from anywhere, made safe; anything unreadable is the empty request. */
export function parseRequest(raw: unknown): PlanRequest {
  const parsed = requestSchema.safeParse(raw ?? {});
  return parsed.success ? prune(parsed.data as PlanRequest) : EMPTY_REQUEST;
}

/** Drop empty arrays and undefined fields, so two equal requests compare equal. */
export function prune<T extends object>(r: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    if (
      typeof v === "object" &&
      !Array.isArray(v) &&
      Object.keys(prune(v as object)).length === 0
    )
      continue;
    out[k] =
      typeof v === "object" && !Array.isArray(v) ? prune(v as object) : v;
  }
  return out as T;
}

/**
 * **Later words win, the rest stays** (doctrine §2.5). `next` holds only what
 * the latest sentence said; anything it did not mention is kept from `prior`.
 * Lists that are about the same thing (interests, avoid, meals) are joined,
 * except that saying a thing now removes its opposite from before.
 */
export function mergeRequest(
  prior: PlanRequest,
  next: PlanRequest,
): PlanRequest {
  const join = <T>(a?: readonly T[], b?: readonly T[]): T[] | undefined =>
    a || b ? [...new Set([...(a ?? []), ...(b ?? [])])] : undefined;
  let avoid = join(prior.avoid, next.avoid);
  let interests = join(prior.interests, next.interests);
  // "Actually, let's go outside" lifts an earlier "indoors only", and back.
  if (next.interests?.length)
    avoid = avoid?.filter(
      (a) => !(next.interests as readonly string[]).includes(a),
    );
  if (next.avoid?.length)
    interests = interests?.filter(
      (i) => !(next.avoid as readonly string[]).includes(i),
    );
  if (next.interests?.some((i) => OUTDOOR_INTERESTS.has(i)))
    avoid = avoid?.filter((a) => a !== "outdoors");
  if (next.avoid?.includes("outdoors"))
    avoid = avoid?.filter((a) => a !== "indoors");
  if (next.avoid?.includes("indoors"))
    avoid = avoid?.filter((a) => a !== "outdoors");
  // "Indoors after lunch" narrows an earlier all-day "indoors"; all-day or
  // wanting the outdoors again replaces it.
  let indoorsAfter = next.indoorsAfter ?? prior.indoorsAfter;
  if (next.indoorsAfter) avoid = avoid?.filter((a) => a !== "outdoors");
  if (
    !next.indoorsAfter &&
    (next.avoid?.includes("outdoors") ||
      next.avoid?.includes("indoors") ||
      next.interests?.some((i) => OUTDOOR_INTERESTS.has(i)))
  )
    indoorsAfter = undefined;
  let meals = join(prior.meals, next.meals);
  if (next.skipMeals?.length)
    meals = meals?.filter((m) => !next.skipMeals!.includes(m));
  const skipMeals = join(
    prior.skipMeals?.filter((m) => !next.meals?.includes(m)),
    next.skipMeals,
  );
  return prune({
    ...prior,
    ...next,
    party: next.party ? { ...prior.party, ...next.party } : prior.party,
    budget: next.budget ? { ...prior.budget, ...next.budget } : prior.budget,
    interests,
    avoid,
    meals,
    skipMeals,
    indoorsAfter,
    moods: join(prior.moods, next.moods),
    cautions: join(prior.cautions, next.cautions)?.slice(-4),
    exclude: join(prior.exclude, next.exclude)?.slice(-40),
  });
}

/** Wanting one of these lifts an earlier "indoors only". */
const OUTDOOR_INTERESTS: ReadonlySet<Interest> = new Set([
  "nature",
  "hiking",
  "views",
  "sledding",
  "snowshoeing",
  "nordic",
  "tubing",
  "skating",
  "skiing",
  "snowboarding",
]);

/** Everybody going, as far as the words say; one where nobody said. */
export function headcount(r: PlanRequest): number {
  const p = r.party;
  if (!p) return 1;
  const kids = p.kids?.length ?? 0;
  if (p.size) return Math.max(p.size, kids + (p.adults ?? 0));
  if (p.adults !== undefined) return p.adults + kids;
  if (p.kind === "couple") return 2 + kids;
  if (kids) return kids + 1;
  return p.kind === "solo" ? 1 : 1;
}

export const kidAges = (r: PlanRequest): number[] =>
  (r.party?.kids ?? []).flatMap((k) => (k.age === undefined ? [] : [k.age]));

export const hasKids = (r: PlanRequest): boolean =>
  (r.party?.kids?.length ?? 0) > 0 || r.party?.kind === "family";

/** The youngest stated age: what a stop has to suit. */
export const youngest = (r: PlanRequest): number | undefined => {
  const ages = kidAges(r);
  return ages.length ? Math.min(...ages) : undefined;
};

/** Dollars available for the whole group, where it can be worked out. */
export function groupBudget(r: PlanRequest): number | undefined {
  if (r.budget?.freeOnly) return 0;
  if (r.budget?.total !== undefined) return r.budget.total;
  if (r.budget?.perPerson !== undefined)
    return r.budget.perPerson * headcount(r);
  return undefined;
}
