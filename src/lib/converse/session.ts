import type { Action } from "./actions";
import type { DiscoveryAsk } from "@/lib/ai/ask/read";
import { parseProfile, type Profile } from "./profile";
import type { Turn } from "./dialogue";

/**
 * **Everything one discovery session has said and chosen, and nothing else.**
 *
 * The session is the state; the screen is drawn from it every turn by
 * `respond.ts`. It lives in the person's own browser (sessionStorage) and is
 * sent with each turn, so the server keeps nothing and there is no second
 * source of truth for what they saved or planned. Saving to *My Stuff* for a
 * signed-in person still goes through the Pocket's own boards.
 *
 * It holds ids and the person's own sentences — never a place's name or a
 * fact about it — so a stale session can never show something Atlas no
 * longer says.
 */
export interface ConverseState {
  readonly v: 1;
  /** What they asked for, oldest first. Read as one conversation. */
  readonly said: readonly string[];
  /**
   * A model's reading of a sentence, where one came back for it — so a gap
   * it filled on turn one is still filled on turn five (`model.ts`'s rule:
   * the words win, the model fills gaps).
   */
  readonly readings?: Readonly<Record<string, DiscoveryAsk>>;
  /** "Near there": distances are measured from this subject. */
  readonly anchor?: string;
  /** The circle, in km, once they have asked for closer or further. */
  readonly radiusKm?: number;
  readonly walking?: true;
  readonly indoor?: true;
  readonly outdoor?: true;
  readonly cheaper?: true;
  /** "Not that one." */
  readonly excluded: readonly string[];
  /** The answer on screen, in order — what "the second one" means. */
  readonly shown: readonly string[];
  /** Everything shown this session, for "something different". */
  readonly seen: readonly string[];
  /** The one being looked at. */
  readonly focus?: string;
  readonly saved: readonly string[];
  readonly compare?: readonly string[];
  readonly plan?: PlanState;
  /** Where they are, as a town in `towns.ts` they chose or were placed in. */
  readonly townId?: string;
  /** A position they shared, rounded to ~100 m. Never stored server-side. */
  readonly here?: { readonly lat: number; readonly lng: number };
  /** The place they last asked directions to. */
  readonly directions?: string;
  /** Who it is for and what they like, kept until they say otherwise (M1202). */
  readonly profile?: Profile;
  /** The last few lines of the conversation, both sides, for a model's memory. */
  readonly thread?: readonly Turn[];
}

export const MAX_THREAD = 12;

export interface PlanState {
  /** The sentences the plan was asked for and revised with, in order. */
  readonly said: readonly string[];
  /** Places the plan must hold, in the order they chose. */
  readonly keep: readonly string[];
  /** Places taken out of it. */
  readonly without: readonly string[];
  /** A stop order they set ("dinner first"). */
  readonly order?: readonly string[];
  /** How many stops they asked for. */
  readonly count?: number;
}

export const EMPTY: ConverseState = {
  v: 1,
  said: [],
  excluded: [],
  shown: [],
  seen: [],
  saved: [],
};

export const MAX_SAID = 8;
const MAX_SAVED = 30;

const without = <T>(list: readonly T[], x: T) => list.filter((y) => y !== x);
const add = <T>(list: readonly T[], x: T, max = 60) =>
  [...without(list, x), x].slice(-max);

/**
 * **Apply one action to the session.** Pure, so every rule is tested without
 * a server, a model or Atlas.
 *
 * A search folds into the conversation and puts away any detail or
 * comparison (the answer is new); a filter changes one dimension and leaves
 * the rest; a save never removes anything else; a plan keeps what was kept.
 */
export function reduce(state: ConverseState, action: Action): ConverseState {
  switch (action.kind) {
    case "search": {
      const fresh =
        /\b(start over|start again|forget (all )?that|reset)\b/i.test(
          action.said,
        );
      const said = fresh
        ? [action.said]
        : [...state.said, action.said].slice(-MAX_SAID);
      const next: ConverseState = {
        ...state,
        said,
        ...(fresh
          ? {
              excluded: [],
              radiusKm: undefined,
              walking: undefined,
              indoor: undefined,
              outdoor: undefined,
              cheaper: undefined,
              anchor: undefined,
            }
          : {}),
        focus: undefined,
        compare: undefined,
      };
      return clean({
        ...next,
        anchor: action.near ?? (fresh ? undefined : state.anchor),
      });
    }
    case "filter": {
      const radius = state.radiusKm ?? 30;
      return clean({
        ...state,
        ...(action.closer
          ? {
              radiusKm: Math.max(2, Math.round(radius / 2)),
              walking: undefined,
            }
          : {}),
        ...(action.further
          ? { radiusKm: Math.min(150, radius * 2), walking: undefined }
          : {}),
        ...(action.walking ? { walking: true as const } : {}),
        ...(action.indoor ? { indoor: true as const, outdoor: undefined } : {}),
        ...(action.outdoor
          ? { outdoor: true as const, indoor: undefined }
          : {}),
        ...(action.cheaper ? { cheaper: true as const } : {}),
        ...(action.exclude
          ? {
              excluded: add(state.excluded, action.exclude),
              focus: state.focus === action.exclude ? undefined : state.focus,
            }
          : {}),
        compare: undefined,
      });
    }
    case "note":
      return {
        ...state,
        said: [...state.said, action.said].slice(-MAX_SAID),
      };
    case "save":
      return {
        ...state,
        saved: add(state.saved, action.id, MAX_SAVED),
      };
    case "remove":
      return clean({
        ...state,
        saved: without(state.saved, action.id),
        ...(state.plan
          ? {
              plan: {
                ...state.plan,
                keep: without(state.plan.keep, action.id),
              },
            }
          : {}),
      });
    case "compare":
      return { ...state, compare: action.ids.slice(0, 4), focus: undefined };
    case "explore":
      return { ...state, focus: action.id, compare: undefined };
    case "directions":
      return { ...state, directions: action.id, focus: action.id };
    case "build-plan": {
      const keep = action.ids ?? [];
      return clean({
        ...state,
        plan: {
          said: action.said ? [action.said] : [],
          keep: [...new Set(keep)].slice(0, 6),
          without: [],
        },
        focus: undefined,
        compare: undefined,
      });
    }
    case "modify-plan": {
      const plan = state.plan ?? { said: [], keep: [], without: [] };
      return {
        ...state,
        plan: {
          ...plan,
          said: action.add ? plan.said : [...plan.said, action.said].slice(-8),
          keep: action.add ? add(plan.keep, action.add, 6) : plan.keep,
          without: action.add
            ? without(plan.without, action.add)
            : plan.without,
        },
      };
    }
    case "close":
      return clean({
        ...state,
        ...(action.what === "explore" ? { focus: undefined } : {}),
        ...(action.what === "compare" ? { compare: undefined } : {}),
        ...(action.what === "plan" ? { plan: undefined } : {}),
      });
  }
}

/** Plan-level facts the engine works out (which stop is which) are set here. */
export function withPlan(
  state: ConverseState,
  change: Partial<PlanState>,
): ConverseState {
  const plan = state.plan ?? { said: [], keep: [], without: [] };
  return clean({ ...state, plan: { ...plan, ...change } });
}

function clean(state: ConverseState): ConverseState {
  return Object.fromEntries(
    Object.entries(state).filter(([, v]) => v !== undefined),
  ) as unknown as ConverseState;
}

/**
 * **A session that came from a browser, checked.** Anything malformed is
 * dropped field by field; the worst a tampered session can do is change its
 * own answers.
 */
export function parseState(raw: unknown): ConverseState {
  if (!raw || typeof raw !== "object") return EMPTY;
  const s = raw as Record<string, unknown>;
  const ids = (v: unknown, max = 60): string[] =>
    Array.isArray(v)
      ? v
          .filter(
            (x): x is string =>
              typeof x === "string" && /^[\w.:-]{1,80}$/.test(x),
          )
          .slice(-max)
      : [];
  const id = (v: unknown) =>
    typeof v === "string" && /^[\w.:-]{1,80}$/.test(v) ? v : undefined;
  const sentences = (v: unknown, max = MAX_SAID): string[] =>
    Array.isArray(v)
      ? v
          .filter(
            (x): x is string =>
              typeof x === "string" && x.trim().length > 0 && x.length <= 600,
          )
          .slice(-max)
      : [];
  const yes = (v: unknown) => (v === true ? (true as const) : undefined);
  const num = (v: unknown, lo: number, hi: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi
      ? v
      : undefined;

  const here =
    s.here && typeof s.here === "object"
      ? (s.here as Record<string, unknown>)
      : undefined;
  const lat = num(here?.lat, -90, 90);
  const lng = num(here?.lng, -180, 180);

  const p =
    s.plan && typeof s.plan === "object"
      ? (s.plan as Record<string, unknown>)
      : undefined;
  const said = sentences(s.said);
  const readings =
    s.readings && typeof s.readings === "object"
      ? Object.fromEntries(
          Object.entries(s.readings as Record<string, unknown>)
            .filter(
              ([k, v]) =>
                said.includes(k) &&
                v !== null &&
                typeof v === "object" &&
                (v as { said?: unknown }).said === k,
            )
            .slice(-MAX_SAID),
        )
      : undefined;

  return clean({
    v: 1,
    said,
    ...(readings && Object.keys(readings).length > 0
      ? { readings: readings as Record<string, DiscoveryAsk> }
      : {}),
    anchor: id(s.anchor),
    radiusKm: num(s.radiusKm, 1, 200),
    walking: yes(s.walking),
    indoor: yes(s.indoor),
    outdoor: yes(s.outdoor),
    cheaper: yes(s.cheaper),
    excluded: ids(s.excluded),
    shown: ids(s.shown, 12),
    seen: ids(s.seen),
    focus: id(s.focus),
    saved: ids(s.saved, MAX_SAVED),
    compare: s.compare ? ids(s.compare, 4) : undefined,
    plan: p
      ? {
          said: sentences(p.said),
          keep: ids(p.keep, 6),
          without: ids(p.without, 20),
          ...(p.order ? { order: ids(p.order, 8) } : {}),
          ...(num(p.count, 1, 6) ? { count: num(p.count, 1, 6)! } : {}),
        }
      : undefined,
    townId:
      typeof s.townId === "string" && /^[a-z0-9-]{1,40}$/.test(s.townId)
        ? s.townId
        : undefined,
    here:
      lat !== undefined && lng !== undefined
        ? {
            lat: Math.round(lat * 1000) / 1000,
            lng: Math.round(lng * 1000) / 1000,
          }
        : undefined,
    directions: id(s.directions),
    profile: parseProfile(s.profile),
    thread: Array.isArray(s.thread)
      ? s.thread
          .flatMap((t): Turn[] => {
            if (!t || typeof t !== "object") return [];
            const o = t as Record<string, unknown>;
            return (o.from === "you" || o.from === "it") &&
              typeof o.text === "string" &&
              o.text.length > 0
              ? [{ from: o.from, text: o.text.slice(0, 600) }]
              : [];
          })
          .slice(-MAX_THREAD)
      : undefined,
  });
}
