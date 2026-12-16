import { isoWeekday, onDay } from "./filters";
import type { Stop, StopType } from "./stops";

/**
 * **A SilverStar day, built by the visitor from Atlas's stops.**
 *
 * "Arrive at 3 PM. Go tubing. Have dinner. Go skating. Enjoy live music."
 *
 * A plan is the order of the stops and when the visitor arrives; everything
 * else is laid out from it. A time comes from one of three places and the
 * screen says which: `stated` (the publisher printed it for that day),
 * `visit` (Atlas's typical length for the kind) or `estimate` (Passport's
 * default when Atlas holds none). An estimate is never shown as a fact.
 */
export interface PlanItem {
  readonly id: string;
  /** The visitor's own earliest start (minutes): "dinner, not before 5". */
  readonly notBefore?: number;
}

export interface Plan {
  /** `YYYY-MM-DD`, "" when not chosen yet. */
  readonly date: string;
  /** Minutes after midnight the visitor arrives. */
  readonly arriveMin: number;
  readonly items: readonly PlanItem[];
}

export const EMPTY_PLAN: Plan = { date: "", arriveMin: 15 * 60, items: [] };

/** A visit's length when Atlas holds none. An estimate, and labelled one. */
export const ESTIMATE_MIN: Record<StopType, number> = {
  tubing: 90,
  skating: 60,
  snowshoe: 90,
  dining: 75,
  drinks: 60,
  music: 90,
  art: 120,
  spa: 90,
  stay: 30,
  shop: 30,
  skiing: 180,
  mountain: 30,
  event: 90,
  other: 60,
};

/** Walking between village stops, minutes per straight-line km (about 4.5 km/h) plus a fixed 5. */
const WALK_MIN_PER_KM = 13;
const WALK_BASE_MIN = 5;
const walkMin = (a: Stop | undefined, b: Stop): number => {
  if (!a?.at || !b.at) return WALK_BASE_MIN;
  const dLat = (a.at.lat - b.at.lat) * 111;
  const dLng =
    (a.at.lng - b.at.lng) * 111 * Math.cos((a.at.lat * Math.PI) / 180);
  const km = Math.hypot(dLat, dLng);
  return Math.round(WALK_BASE_MIN + km * WALK_MIN_PER_KM);
};

export type TimeBasis = "stated" | "visit" | "estimate";
export type Flag =
  | { readonly kind: "overlap"; readonly with: string }
  | { readonly kind: "wrong-day"; readonly day: string }
  | { readonly kind: "no-time" }
  | { readonly kind: "hours-unconfirmed" }
  | { readonly kind: "before-arrival" }
  | { readonly kind: "unknown-stop" };

export interface Placed {
  readonly id: string;
  readonly stop?: Stop;
  readonly startMin: number;
  readonly endMin: number;
  readonly walkMin: number;
  /** Where the *length* came from. */
  readonly basis: TimeBasis;
  /** Whether the start is the publisher's own time for that day. */
  readonly pinned: boolean;
  readonly flags: readonly Flag[];
}

export const clock = (min: number): string => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, "0");
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${h < 12 ? "a.m." : "p.m."}`;
};

/** "1 h 15 min", "45 min". */
export const span = (min: number): string => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
};

function lengthOf(s: Stop): { min: number; basis: TimeBasis } {
  const e = s.when;
  if (
    e.startMin !== undefined &&
    e.endMin !== undefined &&
    e.endMin > e.startMin
  )
    return { min: e.endMin - e.startMin, basis: "stated" };
  if (s.minutes) return { min: s.minutes[1], basis: "visit" };
  return { min: ESTIMATE_MIN[s.type], basis: "estimate" };
}

/**
 * Lay the plan out. Stops run in the visitor's order from their arrival; a
 * dated event with a stated clock time on the plan's day starts when the
 * publisher says, and anything before it is flagged if it will not fit.
 */
export function layout(plan: Plan, byId: ReadonlyMap<string, Stop>): Placed[] {
  const out: Placed[] = [];
  let cursor = plan.arriveMin;
  let prev: Stop | undefined;
  for (const { id, notBefore } of plan.items) {
    const stop = byId.get(id);
    if (!stop) {
      out.push({
        id,
        startMin: cursor,
        endMin: cursor,
        walkMin: 0,
        basis: "estimate",
        pinned: false,
        flags: [{ kind: "unknown-stop" }],
      });
      continue;
    }
    const walk = out.length ? walkMin(prev, stop) : 0;
    const len = lengthOf(stop);
    const flags: Flag[] = [];
    const sameDay = !stop.when.day || !plan.date || stop.when.day === plan.date;
    const pinned =
      sameDay &&
      stop.when.day !== undefined &&
      stop.when.startMin !== undefined;
    let start = Math.max(cursor + walk, notBefore ?? 0);
    if (pinned && stop.when.startMin !== undefined) {
      if (start > stop.when.startMin) {
        flags.push({
          kind: "overlap",
          with: out.length
            ? (out[out.length - 1].stop?.title ?? "the last stop")
            : "your arrival",
        });
      }
      // A published event happens when it happens: it is shown at its own
      // time, with the clash flagged, never moved to suit the plan.
      start = stop.when.startMin;
    }
    if (stop.when.day && plan.date && stop.when.day !== plan.date)
      flags.push({ kind: "wrong-day", day: stop.when.day });
    else if (stop.when.day && stop.when.startMin === undefined)
      flags.push({ kind: "no-time" });
    if (!stop.when.day && plan.date && onDay(stop, plan.date) === "fail")
      flags.push({ kind: "wrong-day", day: "" });
    if (!stop.when.day && stop.when.hours?.length)
      flags.push({ kind: "hours-unconfirmed" });
    if (
      pinned &&
      stop.when.startMin !== undefined &&
      stop.when.startMin < plan.arriveMin
    )
      flags.push({ kind: "before-arrival" });
    const end = start + len.min;
    out.push({
      id,
      stop,
      startMin: start,
      endMin: end,
      walkMin: walk,
      basis: pinned ? "stated" : len.basis,
      pinned,
      flags,
    });
    cursor = Math.max(cursor, end);
    prev = stop;
  }
  return out;
}

/** What a visitor asked to do, in order, and what Atlas had for each. */
export interface Starter {
  readonly plan: Plan;
  /** Wanted types Atlas had nothing for on that day. Said, never filled. */
  readonly missing: readonly StopType[];
}

const score = (s: Stop, date: string): number =>
  (onDay(s, date) === "match" ? 100 : onDay(s, date) === "unsure" ? 0 : -1000) -
  s.km * 10 +
  (s.picture ? 2 : 0) +
  (s.when.day ? 5 : 0);

/**
 * "Arrive at 3, tubing, dinner, skating, live music": one stop per wanted type,
 * the best Atlas holds for that day. A type with nothing is reported missing,
 * not replaced by an invention or by a different kind of thing.
 */
export function starter(
  stops: readonly Stop[],
  date: string,
  arriveMin: number,
  wanted: readonly StopType[],
): Starter {
  const used = new Set<string>();
  const items: PlanItem[] = [];
  const missing: StopType[] = [];
  for (const type of wanted) {
    const pick = stops
      .filter(
        (s) => s.type === type && !used.has(s.id) && onDay(s, date) !== "fail",
      )
      .sort((a, b) => score(b, date) - score(a, date))[0];
    if (!pick) {
      missing.push(type);
      continue;
    }
    used.add(pick.id);
    items.push({ id: pick.id });
  }
  // Dinner is not at 4 p.m.: the sample asks for it from 5.
  const flexible = items
    .filter((i) => byId(stops, i.id)?.when.startMin === undefined)
    .map((i) =>
      byId(stops, i.id)?.type === "dining"
        ? { ...i, notBefore: DINNER_FROM }
        : i,
    );
  // A published event goes where its time falls in the day, not at the end.
  const pinned = items
    .filter((i) => byId(stops, i.id)?.when.startMin !== undefined)
    .sort(
      (a, b) =>
        byId(stops, a.id)!.when.startMin! - byId(stops, b.id)!.when.startMin!,
    );
  const index = new Map(stops.map((s) => [s.id, s]));
  let ordered = flexible;
  for (const ev of pinned) {
    const at = index.get(ev.id)!.when.startMin!;
    const laid = layout({ date, arriveMin, items: ordered }, index);
    // The latest slot after something else that the visitor can still walk
    // from in time. If there is none the event goes last in the visitor's
    // own order and the day flags the clash: nothing is quietly rearranged.
    let slot = -1;
    for (let k = laid.length; k >= 1; k--)
      if (laid[k - 1].endMin + laid[k - 1].walkMin + 10 <= at) {
        slot = k;
        break;
      }
    ordered =
      slot === -1
        ? [...ordered, ev]
        : [...ordered.slice(0, slot), ev, ...ordered.slice(slot)];
  }
  return { plan: { date, arriveMin, items: ordered }, missing };
}

const DINNER_FROM = 17 * 60;
const byId = (stops: readonly Stop[], id: string) =>
  stops.find((s) => s.id === id);

export const SAMPLE_WANTS: readonly StopType[] = [
  "tubing",
  "dining",
  "skating",
  "music",
];

/** `?plan=` form: `2026-12-04.900.id,id`. IDs are Atlas's. */
export function encodePlan(p: Plan): string {
  return [
    p.date || "-",
    p.arriveMin,
    p.items
      .map((i) => (i.notBefore === undefined ? i.id : `${i.id}@${i.notBefore}`))
      .join(","),
  ].join(".");
}

export function decodePlan(raw: string | null | undefined): Plan {
  if (!raw) return EMPTY_PLAN;
  const [date, arrive, ids] = raw.split(".");
  const arriveMin = Number(arrive);
  return {
    date: /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : "",
    arriveMin:
      Number.isFinite(arriveMin) && arriveMin >= 0 && arriveMin < 1440
        ? arriveMin
        : EMPTY_PLAN.arriveMin,
    items: (ids ?? "")
      .split(",")
      .map((part) => /^([0-9a-f-]{8,40})(?:@(\d{1,4}))?$/i.exec(part))
      .flatMap((m) =>
        m ? [m[2] ? { id: m[1], notBefore: Number(m[2]) } : { id: m[1] }] : [],
      )
      .slice(0, 12),
  };
}

export const weekdayName = (day: string): string =>
  ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][isoWeekday(day)];

/** Where a phone keeps its SilverStar day: the guide and the front page share it. */
export const PLAN_STORE = "silverstar-day-v1";

/**
 * A stop added to the end of a day. The day's date is kept if it has one,
 * else the stop's own date, else today: the guide's own rule, shared so the
 * front page and the guide add a stop the same way.
 */
export function withStop(
  p: Plan,
  stop: { readonly id: string; readonly when: { readonly day?: string } },
  today: string,
  /**
   * The day the page is showing (its `?date=`), M1983: the day chosen on the
   * page wins, so a card added on Saturday's page lands in Saturday's day and
   * a day left over from last week is never kept.
   */
  day?: string,
): Plan {
  if (p.items.some((i) => i.id === stop.id)) return p;
  const current = p.items.length > 0 && p.date >= today ? p.date : "";
  return {
    ...p,
    date:
      (current ? day : undefined) || current || stop.when.day || day || today,
    items: [...p.items, { id: stop.id }].slice(0, 12),
  };
}

/** The village guide, opened on a day. */
export const planHref = (p: Plan): string =>
  p.items.length
    ? `/snow/silverstar/explore?plan=${encodeURIComponent(encodePlan(p))}#my-day`
    : "/snow/silverstar/explore#my-day";
