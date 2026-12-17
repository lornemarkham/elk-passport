import { opensAt } from "@/domain/mountain/plan";
import { ESTIMATE_MIN } from "@/domain/silverstar/plan";
import type { Stop } from "@/domain/silverstar/stops";
import type { Candidate, Scope, Slot } from "./candidates";
import {
  groupBudget,
  hasKids,
  headcount,
  type Interest,
  type Meal,
  type PlanRequest,
} from "./request";

/**
 * **A day, laid out from Atlas's candidates** (M1983) — deterministic.
 *
 * It answers the question a family actually asked ("what should we do on
 * Saturday?") with an order of stops, a time for each, what it costs where
 * Atlas states a price, and two or three others for every stop. A model may
 * later *choose among* these same candidates and explain the choice
 * (`model.server.ts`); it can never add one.
 *
 * - **Times** are the publisher's where stated (a dated event starts when it
 *   starts), else Atlas's typical visit, else Passport's estimate — and the
 *   screen says which (the village guide's own rule, `silverstar/plan.ts`).
 * - **Travel** between stops is a stated estimate: walking in a village,
 *   driving between towns. Never a routed time.
 * - **Money** is only Atlas's price words. Where a stop states none, the day
 *   says so and does not guess; the total covers what is priced and says what
 *   is not.
 */
export type PlanSlot =
  | "coffee"
  | "morning"
  | "lunch"
  | "afternoon"
  | "treat"
  | "dinner"
  | "evening"
  | "apres"
  /** Their own time on the hill: no place, Passport plans around it. */
  | "hill";

export const SLOT_LABEL: Record<PlanSlot, string> = {
  coffee: "Coffee",
  morning: "Morning",
  lunch: "Lunch",
  afternoon: "Afternoon",
  treat: "A treat",
  dinner: "Dinner",
  evening: "Evening",
  apres: "Après",
  hill: "On the hill",
};

export type TimeBasis = "stated" | "visit" | "estimate";

export type Cost =
  | { readonly kind: "free" }
  | {
      readonly kind: "stated";
      readonly each: number;
      readonly people: number;
      readonly total: number;
      readonly words: string;
    }
  | { readonly kind: "unknown" };

export interface PlannedStop {
  readonly slot: PlanSlot;
  readonly id: string;
  readonly startMin: number;
  readonly endMin: number;
  readonly basis: TimeBasis;
  readonly travelMin: number;
  readonly travelBy: "walk" | "drive";
  readonly cost: Cost;
  /** True things, from Atlas's facts, about why this fits. */
  readonly reasons: readonly string[];
  /** They named this place (their words). */
  readonly asked?: string;
  /** The time is the one they gave, not Passport's. */
  readonly timeSaid?: true;
  /** Other candidates for the same slot, best first (ids). */
  readonly alternatives: readonly string[];
}

export interface Missing {
  readonly slot: PlanSlot;
  readonly why: string;
}

/** Time that is theirs, not a place's (skiing): drawn in the day, never filled. */
export interface OwnTime {
  readonly label: string;
  readonly startMin: number;
  readonly endMin: number;
}

export interface Itinerary {
  readonly own: readonly OwnTime[];
  readonly date: string;
  readonly fromMin: number;
  readonly toMin: number;
  readonly stops: readonly PlannedStop[];
  readonly missing: readonly Missing[];
  readonly budget: {
    readonly limit?: number;
    readonly priced: number;
    readonly unpriced: number;
    readonly people: number;
  };
}

/** Which candidates can fill which part of a day. */
const FILLS: Record<PlanSlot, readonly Slot[]> = {
  coffee: ["coffee", "treat"],
  morning: ["do", "outside", "event"],
  lunch: ["meal"],
  afternoon: ["do", "outside", "event"],
  treat: ["treat", "coffee"],
  dinner: ["meal"],
  evening: ["event", "do"],
  apres: ["drink", "meal"],
  hill: [],
};

const words = (c: Candidate): string =>
  `${c.stop.title} ${c.stop.subtype ?? ""}`;

const INTEREST_TEST: Record<Interest, (c: Candidate) => boolean> = {
  skiing: (c) => c.stop.type === "skiing" || c.activities.includes("skiing"),
  snowboarding: (c) => c.activities.includes("snowboarding"),
  tubing: (c) => c.stop.type === "tubing",
  skating: (c) => c.stop.type === "skating" || c.activities.includes("skating"),
  snowshoeing: (c) =>
    c.activities.includes("snowshoeing") || c.stop.type === "snowshoe",
  nordic: (c) =>
    c.activities.includes("cross-country-skiing") || c.stop.type === "snowshoe",
  sledding: (c) =>
    c.activities.includes("sledding") || c.stop.type === "tubing",
  hiking: (c) =>
    c.activities.includes("hiking") || /\btrail|walk|hike/i.test(words(c)),
  nature: (c) =>
    c.slot === "outside" ||
    c.activities.some((a) =>
      ["hiking", "wildlife", "viewpoints", "gardens"].includes(a),
    ),
  views: (c) =>
    c.activities.includes("viewpoints") ||
    /view|lookout/i.test(c.stop.subtype ?? ""),
  museums: (c) =>
    c.activities.includes("museums") ||
    /museum|science cent|heritage|historic site/i.test(words(c)),
  history: (c) =>
    /histor|heritage|museum/i.test(`${c.stop.title} ${c.stop.subtype ?? ""}`),
  art: (c) =>
    c.stop.type === "art" ||
    c.activities.includes("art") ||
    /\b(art|gallery|studio)\b/i.test(words(c)),
  shopping: (c) =>
    c.stop.type === "shop" ||
    /\b(shop|boutique|store|mall|gift)\b/i.test(words(c)),
  markets: (c) =>
    c.activities.includes("markets") || /market/i.test(c.stop.title),
  "live-music": (c) =>
    c.stop.type === "music" ||
    c.activities.includes("live-music") ||
    /concert|live music|symphony|orchestra|band\b/i.test(words(c)),
  shows: (c) =>
    c.activities.some((a) => ["theatre", "live", "comedy"].includes(a)),
  movies: (c) => c.activities.includes("movies"),
  games: (c) =>
    c.activities.some((a) => ["games", "escape-rooms", "bowling"].includes(a)),
  bowling: (c) => c.activities.includes("bowling"),
  swimming: (c) =>
    c.activities.some((a) => ["swimming", "water-parks"].includes(a)),
  animals: (c) =>
    c.activities.some((a) =>
      ["wildlife", "farms", "wildlife-watching"].includes(a),
    ),
  farms: (c) => c.activities.includes("farms"),
  spa: (c) =>
    c.stop.type === "spa" ||
    c.activities.includes("spa") ||
    /\b(spa|massage|sauna|wellness)\b/i.test(words(c)),
  coffee: (c) => c.slot === "coffee",
  food: (c) => c.slot === "meal",
  dessert: (c) =>
    c.slot === "treat" ||
    /bakery|dessert|gelato|ice cream|chocolat|donut|doughnut|patisserie/i.test(
      words(c),
    ),
  drinks: (c) => c.slot === "drink",
  wine: (c) => c.activities.some((a) => ["wine", "wineries"].includes(a)),
  beer: (c) => c.activities.includes("breweries"),
  christmas: (c) =>
    /christmas|santa|holiday|festive|light ?up|lights/i.test(
      `${c.stop.title} ${c.stop.description}`,
    ),
  lights: (c) => /lights|light ?up|illuminat/i.test(c.stop.title),
  events: (c) => c.stop.nature === "event",
  play: (c) =>
    c.activities.includes("playgrounds") ||
    /play|trampoline|arcade|science cent|discovery/i.test(words(c)),
  // (christmas below reads the title and description)
  classes: (c) => c.activities.includes("classes") || c.stop.type === "art",
  photography: (c) =>
    c.activities.some((a) => ["photography", "viewpoints"].includes(a)),
};

/**
 * How long a stop takes. A published event lasts as published (to four hours);
 * a visit is Atlas's typical length held to two hours, because a day of four
 * stops is not three viewpoints of three hours each — said as Atlas's figure.
 */
function lengthOf(s: Stop): { min: number; basis: TimeBasis } {
  const w = s.when;
  if (
    w.startMin !== undefined &&
    w.endMin !== undefined &&
    w.endMin > w.startMin
  )
    return { min: Math.min(w.endMin - w.startMin, 240), basis: "stated" };
  if (s.minutes)
    return {
      min: Math.min(Math.round((s.minutes[0] + s.minutes[1]) / 2), 120),
      basis: "visit",
    };
  return { min: Math.min(ESTIMATE_MIN[s.type], 120), basis: "estimate" };
}

/** Straight-line km between two stops, or the distance from the centre. */
const between = (a: Stop | undefined, b: Stop): number => {
  if (!a?.at || !b.at) return b.km;
  const dLat = (a.at.lat - b.at.lat) * 111;
  const dLng =
    (a.at.lng - b.at.lng) * 111 * Math.cos((a.at.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
};

/** Minutes to get there: a stated estimate, walking under 1.5 km, else driving. */
export function travel(
  km: number,
  mode: Scope["travel"],
): { min: number; by: "walk" | "drive" } {
  if (mode === "walk" || km <= 1.5)
    return { min: Math.round(5 + km * 13), by: "walk" };
  return { min: Math.round(8 + km * 1.4), by: "drive" };
}

/** The day's window: what they said, else a family day or an evening. */
export function windowOf(
  r: PlanRequest,
  nowMinutes?: number,
  skiing = false,
): { from: number; to: number } {
  const evening =
    (r.moods?.includes("romantic") && !r.meals?.includes("lunch")) ||
    (r.meals?.includes("dinner") &&
      !r.meals?.includes("lunch") &&
      r.from === undefined);
  // A ski day starts at first chair (Passport's usual 8:30, said as an estimate).
  let from = r.from ?? (evening ? 17 * 60 : skiing ? 8 * 60 + 30 : 10 * 60);
  let to =
    r.to ??
    (r.hours
      ? from + Math.round(r.hours * 60)
      : from >= 16 * 60 || evening
        ? hasKids(r)
          ? 20 * 60 + 30
          : 22 * 60
        : hasKids(r)
          ? 16 * 60 + 30
          : 17 * 60);
  if (nowMinutes !== undefined && nowMinutes > from) {
    from = Math.ceil(nowMinutes / 15) * 15;
    if (r.hours && r.to === undefined) to = from + Math.round(r.hours * 60);
  }
  if (to <= from) to = Math.min(24 * 60, from + 180);
  return { from, to };
}

const covers = (from: number, to: number, a: number, b: number) =>
  from <= a && to >= b;

/** Which parts the day has, in time order. */
export function slotsFor(
  r: PlanRequest,
  from: number,
  to: number,
  skiing = false,
): { slot: PlanSlot; at: number }[] {
  const meals = new Set(r.meals ?? []);
  const skip = new Set(r.skipMeals ?? []);
  const kids = hasKids(r);
  const out: { slot: PlanSlot; at: number }[] = [];
  const wantCoffee =
    !skip.has("coffee") &&
    (meals.has("coffee") ||
      meals.has("breakfast") ||
      (r.interests?.includes("coffee") ?? false) ||
      from <= 9 * 60 + 30);
  const said = (m: Meal): number | undefined => r.mealAt?.[m];
  const lateLunch = r.lateMeals?.includes("lunch") ?? false;
  const lateDinner = r.lateMeals?.includes("dinner") ?? false;
  // "Coffee before 9": it starts early enough to be done by then.
  const coffeeAt = Math.max(from, said("coffee") ?? said("breakfast") ?? from);
  if (wantCoffee && coffeeAt < 11 * 60)
    out.push({ slot: "coffee", at: coffeeAt });
  const lunch =
    !skip.has("lunch") &&
    (meals.has("lunch") ||
      said("lunch") !== undefined ||
      (r.budget?.includes?.includes("lunch") ?? false) ||
      covers(from, to, 12 * 60, 13 * 60 + 15));
  const dinner =
    !skip.has("dinner") &&
    (meals.has("dinner") ||
      said("dinner") !== undefined ||
      // A day pinned by its own times (skiing until 1pm, drinks at 4) keeps its shape.
      (r.skiUntil === undefined && covers(from, to, 18 * 60, 19 * 60 + 15)));
  // A lunch they timed is at that time; "late" is after 1:15; after skiing it follows the last run.
  const lunchAt = Math.max(
    from,
    Math.min(
      said("lunch") ??
        (r.skiUntil !== undefined
          ? Math.max(r.skiUntil + 30, lateLunch ? 13 * 60 + 30 : 0)
          : lateLunch
            ? 13 * 60 + 30
            : 12 * 60),
      to - 60,
    ),
  );
  const dinnerAt = Math.max(
    from,
    Math.min(said("dinner") ?? (lateDinner ? 19 * 60 : 18 * 60), to - 75),
  );
  // Activities fill the room between the meals, about one per two hours.
  const addActivities = (a: number, b: number, slot: PlanSlot) => {
    const room = b - a;
    // A skier's day between meals is the mountain's, not a list of places.
    if (skiing && slot !== "evening") {
      // Once they said when the skiing ends, nothing is invented after it.
      if (r.skiUntil !== undefined && a >= r.skiUntil) return;
      if (room >= 60)
        out.push({ slot: "hill", at: Math.max(a, r.skiFrom ?? 0) });
      return;
    }
    const n = room >= 210 ? 2 : room >= 75 ? 1 : 0;
    for (let i = 0; i < n; i++)
      out.push({ slot, at: a + Math.round((room / n) * i) });
  };
  let cursor = wantCoffee && from < 11 * 60 ? from + 45 : from;
  if (lunch && lunchAt >= cursor) {
    addActivities(cursor, lunchAt, "morning");
    out.push({ slot: "lunch", at: lunchAt });
    cursor = lunchAt + 75;
  }
  const wantTreat =
    !skip.has("treat") &&
    (meals.has("treat") || (r.interests?.includes("dessert") ?? false));
  if (dinner && dinnerAt >= cursor) {
    // An evening out keeps its treat for after dinner; a day has it mid-afternoon.
    const treatAfter = wantTreat && from >= 16 * 60;
    addActivities(
      cursor,
      dinnerAt - (wantTreat && !treatAfter ? 45 : 0),
      cursor < 15 * 60 ? "afternoon" : "evening",
    );
    if (wantTreat && !treatAfter)
      out.push({ slot: "treat", at: dinnerAt - 45 });
    out.push({ slot: "dinner", at: dinnerAt });
    cursor = dinnerAt + 90;
    addActivities(cursor, to - (treatAfter ? 45 : 0), "evening");
    if (treatAfter) out.push({ slot: "treat", at: Math.max(cursor, to - 45) });
  } else {
    const end = to - (wantTreat ? 45 : 0);
    addActivities(cursor, end, cursor >= 17 * 60 ? "evening" : "afternoon");
    if (wantTreat) out.push({ slot: "treat", at: end });
  }
  const apresAt = said("apres");
  const apres =
    !skip.has("apres") &&
    meals.has("apres") &&
    !kids &&
    !r.avoid?.includes("alcohol") &&
    (apresAt !== undefined || to >= 15 * 60);
  if (apres && (apresAt !== undefined || !out.some((s) => s.slot === "dinner")))
    out.push({ slot: "apres", at: apresAt ?? Math.max(from, 15 * 60 + 30) });
  // A named place with no meal of its own is a stop at the time they said.
  for (const w of r.named ?? []) {
    if (w.meal || w.at === undefined) continue;
    out.push({ slot: w.at >= 17 * 60 ? "evening" : "afternoon", at: w.at });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** How well a candidate answers the request, from facts only. */
export function scoreOf(
  c: Candidate,
  r: PlanRequest,
  scope: Scope,
  context: {
    prev?: Stop;
    at: number;
    chosenTypes: ReadonlySet<string>;
    slot?: PlanSlot;
  },
): number {
  const wants = [...(r.interests ?? []), ...(scope.leaning ?? [])];
  let score = 0;
  const hits = wants.filter((w) => INTEREST_TEST[w]?.(c)).length;
  score += hits * 35;
  // What they asked for leads; a thing that answers none of it has to earn its place.
  const asked = (r.interests ?? []).filter(
    (w) => !["coffee", "food", "drinks"].includes(w),
  );
  if (asked.length && hits === 0 && c.slot !== "meal" && c.slot !== "coffee")
    score -= 25;
  const moods = new Set(r.moods ?? []);
  const moodFit =
    (moods.has("romantic") && c.stop.dateNight) ||
    (moods.has("cozy") &&
      (c.stop.setting === "indoor" || c.slot === "coffee")) ||
    ((moods.has("adventurous") || moods.has("active")) &&
      (c.slot === "outside" ||
        ["tubing", "snowshoe", "skating"].includes(c.stop.type) ||
        /sport|climb|trampoline|adventure|zip/i.test(words(c)))) ||
    (moods.has("relaxed") && (c.stop.type === "spa" || c.slot === "coffee")) ||
    (moods.has("festive") && INTEREST_TEST.christmas(c));
  if (c.stop.nature === "event") {
    // A dated thing on the day is a real find — when it is the kind of thing asked for.
    const relevant =
      hits > 0 || (asked.length === 0 && (moods.size === 0 || moodFit));
    if (c.stop.when.startMin !== undefined)
      score +=
        Math.abs(c.stop.when.startMin - context.at) <= 90
          ? relevant
            ? 25
            : 5
          : -30;
    score += relevant ? 15 : 0;
  } else if (c.onDay === "match") score += 20;
  if (hasKids(r)) {
    if (c.childReason && /Atlas (says|lists|has)/.test(c.childReason))
      score += 15;
    if (c.stop.familyFit) score += 12;
  }
  if (c.stop.picture) score += 8;
  if (moods.has("romantic") && c.stop.dateNight) score += 15;
  if (
    moods.has("cozy") &&
    (c.stop.setting === "indoor" ||
      c.slot === "coffee" ||
      c.stop.type === "spa")
  )
    score += 8;
  if (
    moods.has("adventurous") &&
    (c.slot === "outside" ||
      ["tubing", "snowshoe", "skating"].includes(c.stop.type))
  )
    score += 12;
  if (
    moods.has("active") &&
    ["tubing", "snowshoe", "skating"].includes(c.stop.type)
  )
    score += 10;
  if (moods.has("relaxed") && (c.stop.type === "spa" || c.slot === "coffee"))
    score += 8;
  const budget = groupBudget(r);
  if (r.budget?.freeOnly || moods.has("budget"))
    score += c.free ? 15 : c.dollars === undefined ? 0 : -10;
  else if (budget !== undefined)
    score += c.free ? 6 : c.dollars !== undefined ? 3 : -2;
  if (context.chosenTypes.has(c.stop.type) && c.slot !== "meal") score -= 40;
  if (context.slot === "apres" && c.slot === "drink") score += 25;
  if (
    (context.slot === "evening" || context.slot === "dinner") &&
    c.stop.setting === "outdoor"
  )
    score -= 15;
  const km = between(context.prev, c.stop);
  score -= scope.travel === "walk" ? km * 6 : km * 2;
  if (c.stop.nature === "venue" && c.stop.unknown.includes("hours or dates"))
    score -= 4;
  // A place that publishes a first opening after the slot should wait.
  const opens = opensAt(c.stop.when.hours?.join(" "));
  if (opens !== undefined && opens > context.at + 30) score -= 25;
  return score;
}

function costOf(c: Candidate, r: PlanRequest): Cost {
  if (c.free) return { kind: "free" };
  const people = headcount(r);
  const kids = r.party?.kids?.length ?? 0;
  const adults = Math.max(0, people - kids);
  const p = c.prices;
  if (p) {
    const adult = p.adult;
    const child = p.child ?? p.adult;
    // Every person must have a price, or the day does not pretend to a total.
    if (
      (adults === 0 || adult !== undefined) &&
      (kids === 0 || child !== undefined)
    ) {
      const total = Math.round(adults * (adult ?? 0) + kids * (child ?? 0));
      return {
        kind: "stated",
        each: adult ?? child ?? 0,
        people,
        total,
        words: c.stop.price ?? "",
      };
    }
  }
  return { kind: "unknown" };
}

/** True things about why a stop fits, from Atlas's facts and the request. */
export function reasonsFor(
  c: Candidate,
  r: PlanRequest,
  scope: Scope,
  date: string,
): string[] {
  const out: string[] = [];
  const wants = [...(r.interests ?? []), ...(scope.leaning ?? [])];
  const hits = wants.filter((w) => INTEREST_TEST[w]?.(c));
  if (hits.length)
    out.push(
      `You asked for ${hits.slice(0, 2).join(" and ").replace(/-/g, " ")}`,
    );
  if (c.stop.nature === "event" && c.stop.when.day === date)
    out.push("Dated for that day by its publisher");
  else if (c.onDay === "match") out.push("Atlas says it's open that day");
  if (c.childReason) out.push(c.childReason);
  if (c.stop.setting === "indoor") out.push("Indoors");
  if (c.free) out.push("Free, by Atlas's listing");
  else if (c.dollars !== undefined) out.push(`Price listed: ${c.stop.price}`);
  if (r.avoid?.includes("skiing") && c.stop.type !== "skiing")
    out.push("No skis needed");
  if (out.length < 2)
    out.push(
      c.stop.km <= 1
        ? `${c.stop.km} km from the centre of ${scope.name}`
        : `${c.stop.km} km from ${scope.name}`,
    );
  return out.slice(0, 4);
}

/** When a meal is over, for "indoors after lunch". */
const MEAL_SLOT: Readonly<Record<Meal, PlanSlot>> = {
  breakfast: "coffee",
  coffee: "coffee",
  lunch: "lunch",
  dinner: "dinner",
  treat: "treat",
  apres: "apres",
};
const MEAL_OF: Readonly<Partial<Record<PlanSlot, Meal>>> = {
  coffee: "coffee",
  lunch: "lunch",
  dinner: "dinner",
  treat: "treat",
  apres: "apres",
};
const MEAL_DONE: Readonly<Record<Meal, number>> = {
  breakfast: 10 * 60,
  coffee: 10 * 60,
  lunch: 13 * 60,
  dinner: 19 * 60 + 30,
  treat: 21 * 60,
  apres: 18 * 60,
};

/** Lay the day out. */
export function compose(
  candidates: readonly Candidate[],
  r: PlanRequest,
  scope: Scope,
  date: string,
  nowMinutes?: number,
): Itinerary {
  const skiing =
    scope.travel === "walk" &&
    (r.interests ?? []).some((i) => i === "skiing" || i === "snowboarding") &&
    !r.avoid?.includes("skiing");
  const { from, to } = windowOf(r, nowMinutes, skiing);
  const people = headcount(r);
  const slots = slotsFor(r, from, to, skiing);
  const own: OwnTime[] = [];
  const used = new Set<string>();
  const chosenTypes = new Set<string>();
  const stops: PlannedStop[] = [];
  const missing: Missing[] = [];
  let cursor = from;
  let prev: Stop | undefined;
  const wished = new Set<string>();

  for (const [i, { slot, at }] of slots.entries()) {
    const start = Math.max(cursor, at);
    if (start >= to && slot !== "dinner") continue;
    if (slot === "hill") {
      const end = Math.min(
        to,
        r.skiUntil !== undefined && r.skiUntil > start
          ? r.skiUntil
          : (slots[i + 1]?.at ?? to),
      );
      if (end - start >= 45)
        own.push({ label: SLOT_LABEL.hill, startMin: start, endMin: end });
      cursor = Math.max(cursor, end);
      continue;
    }
    const indoorsNow =
      r.indoorsAfter !== undefined && start >= MEAL_DONE[r.indoorsAfter];
    const pool = candidates.filter(
      (c) =>
        FILLS[slot].includes(c.slot) &&
        !(
          indoorsNow &&
          (c.stop.setting === "outdoor" || c.slot === "outside")
        ) &&
        !used.has(c.stop.id) &&
        // A published start time must fit the day.
        (c.stop.when.startMin === undefined ||
          c.stop.nature !== "event" ||
          (c.stop.when.startMin >= from - 15 && c.stop.when.startMin <= to)),
    );
    const ranked = pool
      .map((c) => ({
        c,
        s: scoreOf(c, r, scope, { prev, at: start, chosenTypes, slot }),
      }))
      .sort(
        (a, b) =>
          b.s - a.s ||
          a.c.stop.km - b.c.stop.km ||
          a.c.stop.title.localeCompare(b.c.stop.title),
      );
    // A place they asked for by name takes its part of the day before any ranking.
    const wish = (r.named ?? []).find(
      (w) =>
        !wished.has(w.name) &&
        (w.meal
          ? MEAL_SLOT[w.meal] === slot
          : w.at !== undefined && w.at === at),
    );
    const forced = wish
      ? candidates.find((c) => c.asked === wish.name && !used.has(c.stop.id))
      : undefined;
    if (wish && forced) wished.add(wish.name);
    const best = forced ?? ranked[0]?.c;
    if (!best) {
      if (missing.some((m) => m.slot === slot)) continue;
      missing.push({
        slot,
        why: `Atlas lists nothing for ${SLOT_LABEL[slot].toLowerCase()} here that fits what you said`,
      });
      continue;
    }
    used.add(best.stop.id);
    chosenTypes.add(best.stop.type);
    const km = between(prev, best.stop);
    const move = stops.length
      ? travel(km, scope.travel)
      : { min: 0, by: "walk" as const };
    const len = lengthOf(best.stop);
    const pinned =
      best.stop.nature === "event" &&
      best.stop.when.day === date &&
      best.stop.when.startMin !== undefined;
    // A time they gave is the time: walking over is absorbed before it, never added to it.
    const said = MEAL_OF[slot] ? r.mealAt?.[MEAL_OF[slot]!] : undefined;
    const begin = pinned
      ? best.stop.when.startMin!
      : said !== undefined && said >= cursor
        ? said
        : start + move.min;
    const mealLen =
      slot === "lunch"
        ? 60
        : slot === "dinner"
          ? 90
          : slot === "coffee"
            ? 30
            : undefined;
    const length = mealLen ?? len.min;
    stops.push({
      slot,
      id: best.stop.id,
      startMin: begin,
      endMin: begin + length,
      basis: pinned ? "stated" : mealLen ? "estimate" : len.basis,
      travelMin: move.min,
      travelBy: move.by,
      cost: costOf(best, r),
      reasons: reasonsFor(best, r, scope, date),
      alternatives: ranked
        .filter((x) => x.c !== best)
        .slice(0, 3)
        .map((x) => x.c.stop.id),
      ...(forced ? { asked: forced.asked } : {}),
      ...(said !== undefined && !pinned ? { timeSaid: true } : {}),
    });
    cursor = Math.max(cursor, begin + length);
    prev = best.stop;
  }

  stops.sort((a, b) => a.startMin - b.startMin);
  const priced = stops.reduce(
    (sum, s) => sum + (s.cost.kind === "stated" ? s.cost.total : 0),
    0,
  );
  const unpriced = stops.filter((s) => s.cost.kind === "unknown").length;
  const limit = groupBudget(r);
  return {
    own,
    date,
    fromMin: from,
    toMin: to,
    stops,
    missing,
    budget: {
      ...(limit !== undefined ? { limit } : {}),
      priced,
      unpriced,
      people,
    },
  };
}

/**
 * **One stop changed, every other stop kept** (doctrine §2.5): a model's
 * different pick among the same candidates, or a person's tap on "swap".
 * The time stays the slot's; the cost and reasons are the new stop's own.
 */
export function replaceStop(
  it: Itinerary,
  index: number,
  next: Candidate,
  r: PlanRequest,
  scope: Scope,
): Itinerary {
  const stops = it.stops.map((s, i) =>
    i !== index || s.id === next.stop.id
      ? s
      : {
          ...s,
          id: next.stop.id,
          cost: costOf(next, r),
          reasons: reasonsFor(next, r, scope, it.date),
          alternatives: [
            s.id,
            ...s.alternatives.filter((a) => a !== next.stop.id),
          ].slice(0, 3),
        },
  );
  const priced = stops.reduce(
    (sum, s) => sum + (s.cost.kind === "stated" ? s.cost.total : 0),
    0,
  );
  return {
    ...it,
    stops,
    budget: {
      ...it.budget,
      priced,
      unpriced: stops.filter((s) => s.cost.kind === "unknown").length,
    },
  };
}

/** Interests they asked for that no stop in the day answers — said, not hidden. */
export function unanswered(
  r: PlanRequest,
  chosen: readonly Candidate[],
): Interest[] {
  return (r.interests ?? []).filter(
    (i) =>
      !["skiing", "snowboarding", "coffee", "food", "drinks"].includes(i) &&
      !chosen.some((c) => INTEREST_TEST[i]?.(c)),
  );
}
