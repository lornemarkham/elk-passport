import type { Experience } from "@/domain/experience/types";
import { activitiesOf } from "@/domain/discovery/activities";
import { roleOf } from "@/domain/occasion/occasion";
import { onDay } from "@/domain/silverstar/filters";
import { stopFrom, type Origin, type Stop } from "@/domain/silverstar/stops";
import { childFit } from "@/lib/converse/ageFit";
import {
  groupBudget,
  hasKids,
  headcount,
  youngest,
  type Interest,
  type PlanRequest,
} from "./request";

/**
 * **What Atlas holds that could be part of this day** (M1983).
 *
 * Every candidate is one Atlas record, read by the SilverStar stop reader
 * (`stopFrom`: Atlas's own words about kind, indoors/outdoors, price, hours,
 * visit length and photograph, with what it does *not* say listed) and kept
 * only if it is inside the scope's circle. Passport adds two readings of its
 * own — a **slot** (eat, drink, do…) and the **activities** Atlas's words
 * evidence (Discovery's taxonomy) — and nothing else.
 *
 * Then the request decides what is *offered*, never what is true:
 *
 * - a dated thing not on the day is left out; a place shut that day is left
 *   out; a place whose hours Atlas does not state is kept and says so;
 * - a child changes what may be offered (`childFit`, Say It's own rule: a
 *   place a child can plainly go, or Atlas says so — never a bar);
 * - what they said no to is left out (skiing, alcohol, outdoors);
 * - a stated price over the whole budget is left out; an unstated price is
 *   kept and labelled, never guessed.
 */
export type Slot =
  "coffee" | "meal" | "treat" | "drink" | "do" | "outside" | "event";

export interface Candidate {
  readonly stop: Stop;
  readonly slot: Slot;
  /** Discovery's activity keys Atlas's words evidence. */
  readonly activities: readonly string[];
  /** Whether Atlas confirms it on the day (`match`) or does not say (`unsure`). */
  readonly onDay: "match" | "unsure";
  /** Why a child may go, in the weakest true words, where children are coming. */
  readonly childReason?: string;
  /** Stated dollars a person, where Atlas's price words give one number. */
  readonly dollars?: number;
  /** Adult and child prices, where Atlas's words label them. */
  readonly prices?: Prices;
  /** Stated as free. */
  readonly free: boolean;
  /** Set when the person asked for this place by name (their words, as said). */
  readonly asked?: string;
}

export interface Scope {
  readonly id: string;
  readonly name: string;
  readonly origin: Origin;
  readonly withinKm: number;
  /** Mountains: a village you walk; towns: places you drive between. */
  readonly travel: "walk" | "drive";
  /** The place's time zone; absent is the Okanagan's. */
  readonly zone?: string;
  /** A theme an experience brings with it (Christmas, Date Night…). */
  readonly leaning?: readonly Interest[];
}

const SKIING =
  /\b(ski|skiing|snowboard\w*|lift tickets?|night skiing|chairlift|ski school|ski lessons?|terrain park|race|racing|ski club|freestyle|alpine)\b/i;
const ALCOHOL =
  /\b(bar|pub|lounge|tavern|brewery|brewing|taproom|distillery|winery|vineyard|cidery|wine|beer|cocktails?|saloon|apr[eè]s)\b/i;
const NOT_AN_OUTING =
  /\b(school|hospital|clinic|church|office|government|fire (station|hall)|police|bank|dealership|storage|parking|ticket office|warming hut|gas station|pharmacy|laundromat)\b/i;
const COFFEE = /\b(caf[eé]|coffee|espresso|bakery|tea ?room|donut|doughnut)\b/i;
const TREAT =
  /\b(ice cream|gelato|chocolate|candy|dessert|creamery|fudge|sweets)\b/i;

function slotOf(e: Experience, s: Stop): Slot | undefined {
  if (s.type === "stay") return undefined;
  if (s.type === "shop") return "do";
  if (s.nature === "event") return s.type === "dining" ? "meal" : "event";
  const words = `${s.title} ${s.subtype ?? ""}`;
  if (NOT_AN_OUTING.test(s.subtype ?? "")) return undefined;
  if (COFFEE.test(words) && s.type === "dining") return "coffee";
  if (TREAT.test(words)) return "treat";
  const role = roleOf(e);
  if (role === "stay") return undefined;
  // A record Atlas gives no kind and no activity for is not offered as a thing to do.
  const subtype = (s.subtype ?? "").toLowerCase();
  const typed = s.type !== "other" && s.type !== "event";
  if (
    (!subtype || subtype === "unknown") &&
    !typed &&
    activitiesOf(e).length === 0
  )
    return undefined;
  // The whole mountain, a village or a neighbourhood is where the day is, not a stop in it.
  if (
    /^(mountain|hill|ski resort|resort|village|neighbourhood|neighborhood|area|town|city|district|region)$/.test(
      subtype,
    )
  )
    return undefined;
  if (s.type === "drinks" || role === "drink") return "drink";
  if (s.type === "dining" || role === "meal") return "meal";
  if (role === "treat") return "treat";
  if (role === "outside") return "outside";
  return "do";
}

/**
 * One name for records Atlas holds twice ("Terrace Restaurant at Mission
 * Hill Family Estate" and "The Terrace Restaurant at Mission Hill Family
 * Estate Winery"): lower case, no leading "the", no trailing "winery",
 * "restaurant", "inc" and the like.
 */
export const sameName = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/^the\s+/, "")
    .replace(/\b(winery|inc|ltd|bc|canada)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * **Prices from Atlas's own words, only where they can be read honestly.**
 *
 * "Adults $25" gives an adult price; "Youth (6-17): $12" a child's; one bare
 * "$25" is everybody's. A list Passport cannot attribute (three amounts, no
 * labels) gives nothing: the card quotes the words and the day says it can't
 * total them. A family or group pass is never read as a person's price.
 */
export interface Prices {
  readonly adult?: number;
  readonly child?: number;
}

export function pricesOf(price: string | undefined): Prices | undefined {
  if (!price) return undefined;
  const text = price
    .replace(/family[^$]*\$\s?\d+(?:\.\d{2})?/gi, "")
    .replace(/members?:?\s*free/gi, "");
  const amounts = [...text.matchAll(/\$\s?(\d{1,4}(?:\.\d{2})?)/g)].map((m) =>
    Number(m[1]),
  );
  if (amounts.length === 0) return undefined;
  const labelled = (re: RegExp): number | undefined => {
    const m = new RegExp(
      `(?:${re.source})[^$]{0,40}?\\$\\s?(\\d{1,4}(?:\\.\\d{2})?)`,
      "i",
    ).exec(text);
    return m ? Number(m[m.length - 1]) : undefined;
  };
  const adult = labelled(/\badults?\b|\bgeneral admission\b/);
  const child =
    labelled(/\byouth\b/) ??
    labelled(/\bchild(?:ren)?\b/) ??
    labelled(/\bkids?\b/) ??
    labelled(/\bstudents?\b/);
  if (adult !== undefined || child !== undefined)
    return {
      ...(adult !== undefined ? { adult } : {}),
      ...(child !== undefined ? { child } : {}),
    };
  if (amounts.length === 1 || new Set(amounts).size === 1)
    return { adult: amounts[0], child: amounts[0] };
  return undefined;
}

/** One number for a budget filter: the dearest price a person here could pay. */
export function dollarsOf(price: string | undefined): number | undefined {
  const p = pricesOf(price);
  if (!p) return undefined;
  return Math.max(p.adult ?? 0, p.child ?? 0) || undefined;
}

const NOISE: ReadonlySet<string> = new Set([
  "the",
  "pub",
  "bar",
  "restaurant",
  "cafe",
  "grill",
  "hotel",
  "lodge",
  "inn",
  "and",
]);
const tokens = (t: string): string[] => sameName(t).split(" ").filter(Boolean);

/**
 * Whether an Atlas title is the place somebody named. "Long John's" is "Long
 * Johns Pub": every distinctive word they said is in the title (possessives
 * folded). A name made only of common words ("the pub") matches nothing.
 */
export function namesPlace(title: string, said: string): boolean {
  const want = tokens(said).filter((w) => !NOISE.has(w));
  if (want.length === 0) return false;
  const has = new Set(tokens(title));
  return want.every((w) => has.has(w));
}

export interface Retrieval {
  /** What happened to each place they named: held, shut that day, or not in Atlas's records here. */
  readonly named: Readonly<Record<string, "found" | "closed" | "missing">>;
  readonly candidates: readonly Candidate[];
  /** How many Atlas records were inside the circle before the request spoke. */
  readonly inScope: number;
  /** Counts of what was set aside, and why — said, never silent. */
  readonly setAside: Readonly<Record<string, number>>;
}

/** Every Atlas record that could be offered for this request in this scope. */
export function retrieve(
  pool: readonly Experience[],
  scope: Scope,
  request: PlanRequest,
  date: string,
): Retrieval {
  const kids = hasKids(request);
  const age = youngest(request);
  const avoid = new Set(request.avoid ?? []);
  const exclude = new Set(request.exclude ?? []);
  const budget = groupBudget(request);
  const people = headcount(request);
  const radius =
    request.walkOnly && scope.travel === "drive"
      ? Math.min(scope.withinKm, 2.5)
      : request.maxDriveMinutes !== undefined && scope.travel === "drive"
        ? Math.min(scope.withinKm, Math.max(3, request.maxDriveMinutes * 0.8))
        : scope.withinKm;
  const setAside: Record<string, number> = {};
  const aside = (why: string) => (setAside[why] = (setAside[why] ?? 0) + 1);
  const seen = new Set<string>();
  const out: Candidate[] = [];
  let inScope = 0;
  const wishes = request.named ?? [];
  const named: Record<string, "found" | "closed" | "missing"> = {};
  for (const w of wishes) named[w.name] = "missing";

  for (const e of pool) {
    const s = stopFrom(e, scope.origin, scope.zone);
    if (!s || s.km > radius) continue;
    const asked = wishes.find((w) => namesPlace(s.title, w.name))?.name;
    const key = `${sameName(s.title)}|${s.when.day ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    inScope++;
    const slot = slotOf(e, s);
    if (!slot) continue;
    if (exclude.has(s.id)) {
      aside("you turned it down");
      continue;
    }
    const verdict = onDay(s, date);
    if (verdict === "fail") {
      if (asked && named[asked] !== "found") named[asked] = "closed";
      aside(s.nature === "event" ? "not on that day" : "closed that day");
      continue;
    }
    // A place they named is theirs to ask for: only a closed day turns it away.
    if (asked) {
      named[asked] = "found";
      out.push({
        stop: s,
        slot,
        activities: activitiesOf(e).map((a) => a.key),
        onDay: verdict,
        ...(dollarsOf(s.price) !== undefined
          ? { dollars: dollarsOf(s.price)! }
          : {}),
        ...(pricesOf(s.price) ? { prices: pricesOf(s.price) } : {}),
        free: s.cost === "free",
        asked,
      });
      continue;
    }
    const text = `${s.title} ${s.subtype ?? ""} ${(e.knowledge?.affordances ?? []).map((a) => a.name).join(" ")}`;
    if (avoid.has("skiing") && (s.type === "skiing" || SKIING.test(text))) {
      aside("skiing");
      continue;
    }
    if (
      avoid.has("alcohol") &&
      (slot === "drink" || ALCOHOL.test(`${s.title} ${s.subtype ?? ""}`))
    ) {
      aside("alcohol");
      continue;
    }
    if (
      avoid.has("outdoors") &&
      (s.setting === "outdoor" || slot === "outside")
    ) {
      aside("outdoors");
      continue;
    }
    if (avoid.has("shopping") && s.type === "shop") {
      aside("shopping");
      continue;
    }
    if (avoid.has("events") && s.nature === "event") continue;
    let childReason: string | undefined;
    if (kids) {
      const fit = childFit(e, age);
      if (!fit.ok || slot === "drink") {
        aside("not for children");
        continue;
      }
      childReason = fit.reason;
      // Teenagers are not taken to a tot lot.
      if (
        (age ?? 0) >= 11 &&
        /\b(tot lot|toddler|preschool|story ?time|playground|baby)\b/i.test(
          `${s.title} ${s.subtype ?? ""}`,
        )
      ) {
        aside("for little ones");
        continue;
      }
    }
    const dollars = dollarsOf(s.price);
    const free = s.cost === "free";
    if (request.budget?.freeOnly && !free) {
      if (dollars !== undefined || slot === "meal" || slot === "drink") {
        aside("not free");
        continue;
      }
    }
    if (
      budget !== undefined &&
      dollars !== undefined &&
      dollars * people > budget
    ) {
      aside("over budget");
      continue;
    }
    out.push({
      stop: s,
      slot,
      activities: activitiesOf(e).map((a) => a.key),
      onDay: verdict,
      ...(childReason ? { childReason } : {}),
      ...(dollars !== undefined ? { dollars } : {}),
      ...(pricesOf(s.price) ? { prices: pricesOf(s.price) } : {}),
      free,
    });
  }
  return { candidates: out, inScope, setAside, named };
}
