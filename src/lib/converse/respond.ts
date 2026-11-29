import type { Experience } from "@/domain/experience/types";
import { subjectHref } from "@/domain/experience/destination";
import { formatEventWhen } from "@/domain/experience/eventTime";
import { whereLine } from "@/domain/discovery/compose";
import { townById, DISCOVERY_TOWNS } from "@/domain/discovery/towns";
import { distanceKm } from "@/lib/environment/geo";
import { readConversation } from "@/lib/ai/ask/conversation";
import type { DiscoveryAsk } from "@/lib/ai/ask/read";
import {
  answerAsk,
  dayHref,
  freeLine,
  statesFree,
  visitLine,
} from "@/lib/ai/ask/answer";
import {
  fitOccasion,
  readOccasion,
  roleOf,
  type Occasion,
  type Role,
} from "@/domain/occasion/occasion";
import { usefulFacts } from "@/domain/occasion/ideas";
import {
  readBrief,
  reviseBrief,
  removedStop,
  replacedStop,
  stopCountChange,
  clockLabel,
  type DayBrief,
} from "@/domain/day/brief";
import { buildDay, type DayPlanned } from "@/domain/day/build";
import { timelineFor } from "@/domain/day/timeline";
import { readChristmas } from "@/domain/christmas/themes";
import type { Action, ActionKind } from "./actions";
import { forReader, interpret, resolveRef, type Lookup } from "./interpret";
import { MAX_THREAD, reduce, withPlan, type ConverseState } from "./session";
import {
  asking,
  childAgeOf,
  clock,
  hasKids,
  mergeProfile,
  readProfile,
  type Profile,
} from "./profile";
import { childFit, forChild } from "./ageFit";
import {
  aboutReply,
  childReply,
  decide,
  followUp,
  hasRequest,
  isQuestion,
  type Move,
} from "./dialogue";

/**
 * **The screen for one moment of a discovery session**, drawn from real Atlas
 * subjects and nothing else.
 *
 * Every card is an Atlas subject; every reason is something Atlas states or
 * arithmetic on what it states (a straight-line distance from coordinates it
 * holds); every plan is the Day Builder's (`buildDay`), unchanged. What this
 * adds is the conversation around them: which actions a turn asked for, what
 * "the second one" was, and a sentence that says what changed — short enough
 * to say out loud.
 *
 * Pure: the pool, the day and the clock are passed in, so the whole engine is
 * tested against the committed corpus without a server, a key or a network.
 */
export interface Card {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
  readonly subtype?: string;
  readonly role: Role;
  /** A picture of this thing, as Atlas holds it. Never a stand-in. */
  readonly image?: { readonly src: string; readonly alt?: string };
  readonly blurb?: string;
  /** Facts that earned it the place, first one first. */
  readonly reasons: readonly string[];
  /** The one thing it cannot tell you. */
  readonly caveat?: string;
  /** "1.2 km away", "In Vernon (no exact spot)", straight-line, approximate. */
  readonly distance?: string;
  readonly km?: number;
  /** `[longitude, latitude]` as Atlas states it. */
  readonly at?: readonly [number, number];
  readonly where?: string;
  readonly when?: string;
  readonly free?: string;
  readonly visit?: string;
  readonly href: string;
  readonly directions: string;
}

export interface CardDetail extends Card {
  readonly description?: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  /** A few other places within a short walk or drive of it. */
  readonly nearby: readonly Card[];
}

export interface PlanStopView {
  readonly card: Card;
  readonly minutes: number;
  readonly because: string;
  readonly arrive?: string;
  readonly leave?: string;
  readonly cost?: string;
  readonly open?: string;
  readonly hours?: string;
  readonly notes: readonly string[];
  readonly kept: boolean;
}

export interface PlanView {
  readonly title: string;
  readonly opening: string;
  readonly stops: readonly PlanStopView[];
  /** Clock times are the plan's allowance for each move, not routed: "about". */
  readonly timesAbout: boolean;
  readonly home?: string;
  readonly verdict?: string;
  readonly unknowns: readonly string[];
  readonly warnings: readonly string[];
  readonly startsFrom?: string;
  /** The same day, opened in the full Day Builder. */
  readonly dayBuilderHref: string;
}

export interface CompareRow {
  readonly card: Card;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
}

export interface Heard {
  readonly kind: ActionKind;
  readonly text: string;
}

export interface Suggestion {
  readonly label: string;
  /** Said for them — goes through the same interpreter as their own words. */
  readonly say: string;
}

export interface ConverseView {
  /** One or two plain sentences: shown, and spoken when replies are on. */
  readonly reply: string;
  readonly heard: readonly Heard[];
  readonly where: {
    readonly label: string;
    readonly approximate: boolean;
    readonly radiusKm?: number;
    readonly point: { readonly lat: number; readonly lng: number };
  };
  readonly heading?: string;
  readonly cards: readonly Card[];
  /** What the answer is honestly, including what it cannot do. */
  readonly note?: string;
  readonly gaps: readonly string[];
  readonly focus?: CardDetail;
  readonly compare?: readonly CompareRow[];
  readonly saved: readonly Card[];
  readonly savedGone: number;
  readonly plan?: PlanView;
  readonly directions?: {
    readonly id: string;
    readonly title: string;
    readonly href: string;
  };
  readonly suggestions: readonly Suggestion[];
}

export interface RespondInput {
  readonly state: ConverseState;
  /** A turn in words, or actions from taps. */
  readonly said?: string;
  readonly actions?: readonly Action[];
  /** Discovery's pool (`forDiscoveryPool`), already mapped. */
  readonly pool: readonly Experience[];
  /** `YYYY-MM-DD` in Vancouver time. */
  readonly today: string;
  /** Minutes after midnight, Vancouver time — for "start now" plans. */
  readonly nowMinutes?: number;
  /** A model's reading of the latest search sentence, where one came back. */
  readonly modelReading?: DiscoveryAsk;
  /** Answer again from the same words — they have shared where they are. */
  readonly refresh?: boolean;
  /**
   * What a model learned about who it is for (`dialogue.model.ts`), merged
   * over what the words said. The profile never holds a fact about a place.
   */
  readonly profileUpdate?: Profile;
  /** The turn's move, where a model chose it; otherwise the policy decides. */
  readonly move?: Move;
}

export interface RespondOutput {
  readonly state: ConverseState;
  readonly view: ConverseView;
  readonly actions: readonly Action[];
  /** The words were filler or unfinished: nothing was kept, the box should keep them. */
  readonly held: boolean;
  readonly move: Move["kind"];
}

/** The launch region, said as a default rather than as where they are. */
const DEFAULT_TOWN = "vernon";
const DEFAULT_RADIUS_KM = 30;
const WALK_KM = 1.5;
const MAX_CARDS = 8;

const pointOf = (e: Experience) => {
  const c = e.geography?.coordinates;
  return c && typeof c[0] === "number" && typeof c[1] === "number"
    ? { latitude: c[1], longitude: c[0] }
    : undefined;
};

const townName = (id: string | undefined) =>
  townById(id)?.name.replace(/,\s*BC$/, "");

/** A short line from a long description: its first sentence or two. */
function blurbOf(e: Experience): string | undefined {
  const text = (e.shortDescription || e.description || "").trim();
  if (!text) return undefined;
  if (text.length <= 180) return text;
  const cut = text.slice(0, 180);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "));
  return stop > 60 ? cut.slice(0, stop + 1) : `${cut.replace(/\s+\S*$/, "")}…`;
}

function directionsTo(e: Experience): string {
  const p = pointOf(e);
  if (p)
    return `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`;
  const where = whereLine(e);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    [e.title, where].filter(Boolean).join(", "),
  )}`;
}

function kmText(km: number | undefined): string | undefined {
  if (km === undefined) return undefined;
  if (km < 0.95)
    return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m away`;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
}

/** One card. `reasons` from whoever chose it; the rest is Atlas's. */
export function cardOf(
  e: Experience,
  origin: { latitude: number; longitude: number } | undefined,
  reasons: readonly string[] = [],
  caveat?: string,
): Card {
  const p = pointOf(e);
  const km = p && origin ? distanceKm(origin, p) : undefined;
  const where = whereLine(e);
  const image =
    e.heroMedia?.type === "image" && e.heroMedia.src
      ? {
          src: e.heroMedia.src,
          ...(e.heroMedia.alt ? { alt: e.heroMedia.alt } : {}),
        }
      : undefined;
  const when =
    e.kind === "Event"
      ? formatEventWhen(e.startTime, e.endTime, e.timePrecision)
      : undefined;
  const free = freeLine(e);
  const visit = visitLine(e);
  const blurb = blurbOf(e);
  return {
    id: e.id,
    title: e.title,
    kind: e.kind,
    ...(e.subtype ? { subtype: e.subtype.replace(/[_]+/g, " ") } : {}),
    role: roleOf(e),
    ...(image ? { image } : {}),
    ...(blurb ? { blurb } : {}),
    reasons: reasons.slice(0, 3),
    ...(caveat ? { caveat } : {}),
    ...(km !== undefined
      ? { km: Math.round(km * 10) / 10, distance: kmText(km)! }
      : where
        ? { distance: `${where} · no exact spot in Atlas` }
        : {}),
    ...(p ? { at: [p.longitude, p.latitude] as const } : {}),
    ...(where ? { where } : {}),
    ...(when ? { when } : {}),
    ...(free ? { free } : {}),
    ...(visit ? { visit } : {}),
    href: subjectHref(e.kind, e.id),
    directions: directionsTo(e),
  };
}

/** Who they are with, said in passing: "I just met a girl", "for the two of us". */
const PAIR =
  /\b(?:met|meeting|taking|picking up|pick up|seeing|with) (?:a|this|my) (?:girl|guy|woman|man|date|lady|gal|fella)\b|\bfor (?:the )?two of us\b|\bjust the two of us\b|\bfor us two\b|\bdate\b|\bmy (?:wife|husband|partner|girlfriend|boyfriend)\b/i;

/** "Food and another activity": two stops, whatever the hours would allow. */
function stopsAskedFor(text: string): number | undefined {
  const lower = text.toLowerCase();
  if (
    /\b(?:food|dinner|eat|a meal|supper)\b[^.]*\band (?:another|one more|an?|one other) (?:activity|thing|stop)\b/.test(
      lower,
    ) ||
    /\b(?:two|2) (?:things|stops|places)\b/.test(lower)
  )
    return 2;
  if (/\b(?:three|3) (?:things|stops|places)\b/.test(lower)) return 3;
  return undefined;
}

/** The sentence the Day Builder reads, with who it is for made explicit. */
function briefSentence(text: string): string {
  const read = forReader(text);
  return PAIR.test(text) && !/\bdate\b/i.test(read)
    ? `${read}. Date night.`
    : read;
}

interface Scope {
  readonly origin: { latitude: number; longitude: number };
  readonly label: string;
  readonly approximate: boolean;
  readonly townId: string;
  readonly radiusKm?: number;
}

function nearestTown(lat: number, lng: number) {
  let best = DISCOVERY_TOWNS[0]!;
  let bestKm = Infinity;
  for (const t of DISCOVERY_TOWNS) {
    const km = distanceKm({ latitude: lat, longitude: lng }, t);
    if (km < bestKm) {
      best = t;
      bestKm = km;
    }
  }
  return best;
}

function scopeFor(
  state: ConverseState,
  ask: DiscoveryAsk,
  byId: ReadonlyMap<string, Experience>,
): Scope {
  const anchor = state.anchor ? byId.get(state.anchor) : undefined;
  const anchorPoint = anchor ? pointOf(anchor) : undefined;
  const radius = state.walking
    ? WALK_KM
    : (ask.withinKm ?? state.radiusKm ?? (ask.near ? 15 : DEFAULT_RADIUS_KM));
  const drive = ask.lens === "drive";
  const r = drive ? undefined : radius;
  if (anchor && anchorPoint)
    return {
      origin: anchorPoint,
      label: `near ${anchor.title}`,
      approximate: false,
      townId:
        ask.townId ??
        state.townId ??
        nearestTown(anchorPoint.latitude, anchorPoint.longitude).id,
      radiusKm: state.radiusKm ?? (state.walking ? WALK_KM : 3),
    };
  const said = townById(ask.townId);
  if (said)
    return {
      origin: said,
      label: `around ${townName(said.id)}`,
      approximate: false,
      townId: said.id,
      ...(r !== undefined ? { radiusKm: r } : {}),
    };
  if (state.here)
    return {
      origin: { latitude: state.here.lat, longitude: state.here.lng },
      label: "near you",
      approximate: false,
      townId: nearestTown(state.here.lat, state.here.lng).id,
      ...(r !== undefined ? { radiusKm: r } : {}),
    };
  const town = townById(state.townId) ?? townById(DEFAULT_TOWN)!;
  return {
    origin: town,
    label: `around ${townName(town.id)}`,
    approximate: !state.townId,
    townId: town.id,
    ...(r !== undefined ? { radiusKm: r } : {}),
  };
}

/** Atlas's words for the occasion, scored. Ranking only, never a fact. */
function byOccasion(
  pool: readonly Experience[],
  occasion: Occasion,
  on: string,
  origin: Scope["origin"],
) {
  return (
    pool
      .map((e) => ({ e, fit: fitOccasion(e, occasion, { on }) }))
      .filter(({ fit }) => !fit.against && fit.score > 0)
      // "Christmassy" is a Christmas thing by Atlas's words, not a busy arena.
      .filter(
        ({ e }) =>
          !occasion.moods.includes("festive") ||
          readChristmas(e)?.christmas === true,
      )
      .filter(
        ({ fit }) =>
          occasion.wants.length === 0 ||
          occasion.wants.some((w) => fit.meets.includes(w.id)),
      )
      .sort((a, b) => {
        const pa = pointOf(a.e);
        const pb = pointOf(b.e);
        const ka = pa ? distanceKm(origin, pa) : 99;
        const kb = pb ? distanceKm(origin, pb) : 99;
        return b.fit.score - a.fit.score + (ka - kb) * 0.15;
      })
  );
}

const lookupIn =
  (byId: ReadonlyMap<string, Experience>): Lookup =>
  (id) => {
    const e = byId.get(id);
    return e
      ? {
          title: e.title,
          ...(e.subtype ? { subtype: e.subtype } : {}),
          role: roleOf(e),
        }
      : undefined;
  };

/**
 * **The actions a turn's words ask for**, read against what is on screen and
 * in the plan — one reading for the route (which may then ask a model) and
 * for `respond`.
 */
export function readTurn(
  input: RespondInput,
  byId: ReadonlyMap<string, Experience> = new Map(
    input.pool.map((e) => [e.id, e]),
  ),
  planned: Planned | undefined = planFor(input.state, input, byId),
): Action[] {
  if (!input.said) return [];
  const planStops = planned?.day.stops.map((s) => s.experience.id) ?? [];
  return interpret(input.said, input.state, lookupIn(byId), planStops);
}

/** Run one turn. */
export function respond(input: RespondInput): RespondOutput {
  const byId = new Map(input.pool.map((e) => [e.id, e]));
  const lookup = lookupIn(byId);

  let state = input.state;
  const before = planFor(state, input, byId);
  let actions = input.actions
    ? [...input.actions]
    : input.said
      ? readTurn(input, byId, before)
      : [];

  // ---- who it is for, and whether this turn is a search at all (M1202)
  let profile = state.profile;
  if (input.said) profile = readProfile(profile, [input.said]);
  if (input.profileUpdate) profile = mergeProfile(profile, input.profileUpdate);
  // **Changing your mind about who it is for starts the conversation over**:
  // a date for two after a niece, or the kids after a date, keeps the place,
  // the circle and the clock and drops what was asked for the other outing.
  const switched =
    input.said !== undefined &&
    ((hasKids(state.profile) && profile?.couple === true) ||
      (state.profile?.couple === true && hasKids(profile)));
  if (switched) {
    profile = profile
      ? { ...profile, likes: undefined, avoid: undefined, asked: undefined }
      : profile;
    state = {
      ...state,
      said: [],
      readings: undefined,
      shown: [],
      focus: undefined,
      compare: undefined,
      plan: undefined,
      anchor: undefined,
    };
    actions = actions.map((a) =>
      a.kind === "search" ? { ...a, said: input.said! } : a,
    );
  }
  const move: Move =
    input.move ??
    (input.said && !input.refresh
      ? decide({
          said: input.said,
          actions,
          profile: profile ?? {},
          hasScreen: state.shown.length > 0,
          pending: state.said.some(hasRequest),
        })
      : { kind: "go" });
  if (move.kind === "ask" && input.said) {
    actions = [{ kind: "note", said: input.said }];
    profile = asking(profile, move.topic);
  }
  if (move.kind === "wait" || move.kind === "say") actions = [];
  state = { ...state, ...(profile ? { profile } : {}) };
  // A question about something on screen is answered, not searched again.
  let aboutId: string | undefined;
  if (
    input.said &&
    move.kind === "go" &&
    !input.actions?.some((a) => a.kind !== "search") &&
    actions.length === 1 &&
    actions[0]!.kind === "search" &&
    isQuestion(input.said) &&
    state.shown.length > 0
  ) {
    aboutId = resolveRef(input.said, state, lookup);
    if (aboutId) actions = [];
  }
  const kids = hasKids(profile);
  const kidAge = childAgeOf(profile);
  const quiet = move.kind === "ask" && state.shown.length === 0;

  const heard: Heard[] = [];
  for (const action of actions) {
    if (action.kind === "modify-plan" && !action.add && before) {
      const change = revisePlan(state, action.said, before.day);
      state = change.state;
      heard.push({ kind: "modify-plan", text: change.heard });
      continue;
    }
    if (action.kind === "filter" && (action.closer || action.further)) {
      // "Closer" halves the circle on screen, whichever circle that is.
      const current = scopeFor(
        state,
        readConversation(state.said.map(forReader), { today: input.today }).ask,
        byId,
      );
      if (current.radiusKm !== undefined && state.radiusKm === undefined)
        state = { ...state, radiusKm: current.radiusKm };
    }
    state = reduce(state, action);
    heard.push({ kind: action.kind, text: heardText(action, lookup, state) });
  }
  if (input.modelReading && input.said) {
    const last = state.said.at(-1);
    if (last && input.modelReading.said === last)
      state = {
        ...state,
        readings: { ...(state.readings ?? {}), [last]: input.modelReading },
      };
  }

  // ---- the answer to what they have said so far
  const conversation = readConversation(
    state.said.map(forReader),
    { today: input.today },
    new Map(
      Object.entries(state.readings ?? {}).map(([k, v]) => [forReader(k), v]),
    ),
  );
  let ask: DiscoveryAsk = conversation.ask;
  if (state.indoor) ask = { ...ask, shelter: "indoor" };
  else if (state.outdoor) ask = { ...ask, shelter: "outdoor" };
  if (kids)
    ask = {
      ...ask,
      company: "child",
      ...(kidAge !== undefined ? { childAge: kidAge } : {}),
    };
  else if (state.said.some((s) => PAIR.test(s)) && ask.company !== "child")
    ask = { ...ask, pair: true };
  const scope = scopeFor(state, ask, byId);
  const excluded = new Set(state.excluded);

  const placed: Experience[] = [];
  const unplacedHere: Experience[] = [];
  const town = townName(scope.townId)?.toLowerCase();
  // A child in the conversation narrows what can be offered at all (`ageFit.ts`).
  for (const e of kids ? forChild(input.pool, kidAge) : input.pool) {
    if (excluded.has(e.id)) continue;
    const p = pointOf(e);
    if (p) {
      const km = distanceKm(scope.origin, p);
      if (scope.radiusKm === undefined || km <= scope.radiusKm)
        placed.push({
          ...e,
          distance: {
            state: "measured",
            km,
            basis: "coordinates",
            within: scope.radiusKm === undefined || km <= scope.radiusKm,
          },
        });
    } else if (
      !state.anchor &&
      !state.walking &&
      town &&
      (e.geography?.locality ?? "").toLowerCase() === town
    )
      unplacedHere.push(e);
  }
  let pool = [...placed, ...unplacedHere];
  if (state.cheaper)
    pool = [...pool.filter(statesFree), ...pool.filter((e) => !statesFree(e))];

  const occasion = occasionOf(state.said, conversation.turns);
  let heading: string | undefined;
  let note: string | undefined;
  let festiveNone = false;
  let gaps: string[] = [];
  let picked: { e: Experience; reasons: string[]; caveat?: string }[] = [];

  const kidReason = (e: Experience): string[] => {
    if (!kids) return [];
    const r = childFit(e, kidAge).reason;
    return r ? [r] : [];
  };
  if (state.said.length > 0 && !quiet) {
    const fitting =
      occasion && (occasion.wants.length > 0 || occasion.moods.length > 0)
        ? byOccasion(
            pool.filter((e) =>
              ask.shelter === "indoor"
                ? roleOf(e) !== "outside"
                : ask.shelter === "outdoor"
                  ? roleOf(e) === "outside" || roleOf(e) === "do"
                  : true,
            ),
            occasion,
            ask.on ?? input.today,
            scope.origin,
          )
        : [];
    if (occasion?.wants.length && fitting.length > 0) {
      picked = fitting.slice(0, MAX_CARDS).map(({ e, fit }) => ({
        e,
        reasons: [
          ...kidReason(e),
          fit.why,
          ...(freeLine(e) ? [freeLine(e)!] : []),
        ].filter((x): x is string => Boolean(x)),
        ...(fit.caution ? { caveat: fit.caution } : {}),
      }));
      heading = `${capital(occasion.wants.map((w) => w.said).join(" and "))} ${scope.label}`;
    } else {
      // Moods (cozy, festive) narrow the pool to what fits them before the
      // Discovery answer ranks it; with nothing fitting, the answer stands.
      // "Christmassy" is the exception: what Atlas ties to Christmas, even one
      // thing — never a jazz club made up to three (M1225, production). With
      // none at all the answer stands, and the reply says so.
      const festive = occasion?.moods.includes("festive") === true;
      festiveNone = festive && fitting.length === 0;
      const moodPool =
        occasion?.moods.length && fitting.length >= (festive ? 1 : 3)
          ? fitting.map(({ e }) => e)
          : pool;
      const answer = answerAsk(moodPool, ask, {
        today: input.today,
        origin: scope.origin,
        originLabel: scope.label,
        seed: state.said.length,
        shown: state.seen,
      });
      heading = answer.heading;
      note = answer.note;
      gaps = answer.gaps.filter((g) => g.about !== "origin").map((g) => g.text);
      const fitById = new Map(fitting.map((f) => [f.e.id, f.fit]));
      picked = answer.picks.slice(0, MAX_CARDS).map((p) => ({
        e: p.experience,
        reasons: [
          ...kidReason(p.experience),
          ...(fitById.get(p.experience.id)?.why
            ? [fitById.get(p.experience.id)!.why!]
            : []),
          ...p.reasons,
        ],
        ...(p.caveat ? { caveat: p.caveat } : {}),
      }));
    }
  }
  const cards = distinct(picked).map(({ e, reasons, caveat }) =>
    cardOf(e, scope.origin, reasons, caveat),
  );
  const searched =
    input.refresh === true ||
    actions.some((a) => a.kind === "search" || a.kind === "filter");
  if (searched || (state.shown.length === 0 && !quiet)) {
    state = {
      ...state,
      shown: cards.map((c) => c.id),
      seen: [...new Set([...state.seen, ...cards.map((c) => c.id)])].slice(-60),
    };
  }
  // The cards on screen stay the ones "the second one" was said about when
  // the turn only saved, explored or compared.
  const shownCards = searched
    ? cards
    : state.shown.flatMap((id) => {
        const fromAnswer = cards.find((c) => c.id === id);
        const e = byId.get(id);
        return fromAnswer ?? (e ? [cardOf(e, scope.origin)] : []);
      });

  // ---- what they are looking at, comparing, saved and planned
  const focusE = state.focus ? byId.get(state.focus) : undefined;
  const focus = focusE
    ? detailOf(focusE, scope, input.pool, excluded)
    : undefined;
  const compare = state.compare
    ?.flatMap((id) => byId.get(id) ?? [])
    .map((e) => compareRow(e, scope.origin, ask.on ?? input.today));
  const saved = state.saved.flatMap((id) => {
    const e = byId.get(id);
    return e ? [cardOf(e, scope.origin)] : [];
  });
  const after = planFor(state, input, byId, scope);
  const plan = after ? planView(after, scope, state) : undefined;
  const dirE = state.directions ? byId.get(state.directions) : undefined;
  const directions =
    dirE && actions.some((a) => a.kind === "directions")
      ? { id: dirE.id, title: dirE.title, href: directionsTo(dirE) }
      : undefined;

  const lastKind = actions.at(-1)?.kind;
  const follow =
    (lastKind === "search" || lastKind === "filter") && move.kind === "go"
      ? followUp(profile ?? {}, shownCards)
      : undefined;
  if (follow)
    state = { ...state, profile: asking(state.profile, follow.topic) };
  const computed = input.refresh
    ? `Measuring from ${scope.label === "near you" ? "where you are" : scope.label} now. ${shownCards.length} ${shownCards.length === 1 ? "idea" : "ideas"}${shownCards[0] ? ` — ${shownCards[0].title} leads` : ""}.`
    : replyFor(actions, {
        cards: shownCards,
        scope,
        focus,
        compare,
        saved,
        plan,
        directions,
        lookup,
        heard,
        cheaper: state.cheaper === true,
        festiveNone,
        planUnchanged:
          before !== undefined &&
          after !== undefined &&
          before.day.stops.map((x) => x.experience.id).join() ===
            after.day.stops.map((x) => x.experience.id).join(),
      });
  const aboutE = aboutId ? byId.get(aboutId) : undefined;
  const dinnerNote =
    plan &&
    (lastKind === "build-plan" || lastKind === "modify-plan") &&
    assumesDinner(state, state.plan?.said[0] ?? "") &&
    plan.stops.some((x) => x.card.role === "meal")
      ? " I put dinner in because it's a date — say “no dinner” to drop it."
      : "";
  const planAge =
    plan &&
    kids &&
    kidAge === undefined &&
    !profile?.asked?.includes("age") &&
    (lastKind === "build-plan" || lastKind === "modify-plan");
  if (planAge) state = { ...state, profile: asking(state.profile, "age") };
  const reply = aboutE
    ? aboutReply(
        shownCards.find((c) => c.id === aboutE.id) ??
          cardOf(aboutE, scope.origin),
        input.said ?? "",
        scope.label,
      )
    : move.kind === "wait" || move.kind === "ask" || move.kind === "say"
      ? move.reply
      : kids && (lastKind === "search" || lastKind === "filter")
        ? childReply(profile ?? {}, shownCards, follow)
        : follow
          ? `${computed} ${follow.question}`
          : `${computed}${dinnerNote}${planAge ? " How old are the kids? It changes what I'd pick." : ""}`;

  const view: ConverseView = {
    reply,
    heard,
    where: {
      label: scope.label,
      approximate: scope.approximate,
      ...(scope.radiusKm !== undefined ? { radiusKm: scope.radiusKm } : {}),
      point: { lat: scope.origin.latitude, lng: scope.origin.longitude },
    },
    ...(heading ? { heading } : {}),
    cards: shownCards,
    ...(note ? { note } : {}),
    gaps,
    ...(focus ? { focus } : {}),
    ...(compare && compare.length >= 2 ? { compare } : {}),
    saved,
    savedGone: state.saved.length - saved.length,
    ...(plan ? { plan } : {}),
    ...(directions ? { directions } : {}),
    suggestions: [
      ...(move.kind === "ask" || move.kind === "say"
        ? move.chips
        : planAge
          ? [2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({
              label: `${n}`,
              say: `${n} years old`,
            }))
          : (follow?.chips ?? [])),
      ...suggestionsFor(state, shownCards, plan, saved),
    ].slice(0, 8),
  };
  if (move.kind !== "wait") {
    const you = input.said ?? heard.map((h) => h.text).join("; ");
    const thread = [
      ...(state.thread ?? []),
      ...(you ? [{ from: "you" as const, text: you.slice(0, 600) }] : []),
      { from: "it" as const, text: reply.slice(0, 600) },
    ].slice(-MAX_THREAD);
    state = { ...state, thread };
  }
  return { state, view, actions, held: move.kind === "wait", move: move.kind };
}

/**
 * **What the conversation is in the mood for, turn by turn.** A turn that
 * names its own occasion ("hot chocolate") sets it; a turn that names an
 * activity, asks for a surprise or starts over lets it go; a refinement
 * ("closer", "for two") keeps it.
 */
function occasionOf(
  said: readonly string[],
  turns: readonly DiscoveryAsk[],
): Occasion | undefined {
  let occasion: Occasion | undefined;
  said.forEach((sentence, i) => {
    const own = readOccasion(forReader(sentence));
    const turn = turns[i - (said.length - turns.length)];
    if (own && (own.wants.length > 0 || own.moods.length > 0)) occasion = own;
    else if (
      turn &&
      (turn.doing || turn.lens === "surprise" || turn.different || turn.reset)
    )
      occasion = undefined;
  });
  return occasion;
}

/**
 * **One card per thing.** Atlas holds some places twice ("Bean Scene
 * Coffeehouse", "Bean Scene Coffee House"): the same name, give or take
 * spaces, within 150 m is the same place on screen. Both stay in Atlas.
 */
function distinct<T extends { e: Experience }>(picks: readonly T[]): T[] {
  const out: T[] = [];
  const key = (e: Experience) =>
    e.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
  for (const p of picks) {
    const a = pointOf(p.e);
    const dup = out.some((q) => {
      if (key(q.e) !== key(p.e)) return false;
      const b = pointOf(q.e);
      return !a || !b || distanceKm(a, b) < 0.15;
    });
    if (!dup) out.push(p);
  }
  return out;
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function detailOf(
  e: Experience,
  scope: Scope,
  pool: readonly Experience[],
  excluded: ReadonlySet<string>,
): CardDetail {
  const here = pointOf(e);
  const nearby = here
    ? pool
        .filter((x) => x.id !== e.id && !excluded.has(x.id))
        .flatMap((x) => {
          const p = pointOf(x);
          if (!p) return [];
          const km = distanceKm(here, p);
          return km <= 2 && (x.heroMedia || roleOf(x) !== "do")
            ? [{ x, km }]
            : [];
        })
        .sort((a, b) => a.km - b.km)
        .slice(0, 4)
        .map(({ x, km }) => ({
          ...cardOf(x, scope.origin),
          reasons: [`${kmText(km)!.replace(" away", "")} from ${e.title}`],
        }))
    : [];
  const description =
    e.description && e.description !== e.shortDescription
      ? e.description.slice(0, 900)
      : undefined;
  return {
    ...cardOf(e, scope.origin),
    ...(description ? { description } : {}),
    facts: usefulFacts(e),
    nearby,
  };
}

function compareRow(
  e: Experience,
  origin: Scope["origin"],
  on: string,
): CompareRow {
  const card = cardOf(e, origin);
  const facts: { label: string; value: string }[] = [];
  facts.push({
    label: "How far",
    value: card.distance ?? "Not placed by Atlas",
  });
  facts.push({ label: "What it is", value: card.subtype ?? card.kind });
  if (card.when) facts.push({ label: "When", value: card.when });
  const hours = usefulFacts(e).find((f) => f.label === "Hours");
  facts.push({ label: "Hours", value: hours?.value ?? "Atlas holds no hours" });
  const reading = e.schedule?.onDate?.reading;
  if (reading && e.schedule?.onDate?.date === on)
    facts.push({
      label: "That day",
      value:
        reading === "not-on"
          ? "Its published hours leave this day out"
          : reading === "on"
            ? "Its published hours cover this day"
            : "Not stated for this day",
    });
  facts.push({ label: "Cost", value: card.free ?? "Not stated in Atlas" });
  if (card.visit) facts.push({ label: "Typical visit", value: card.visit });
  return { card, facts };
}

// ---- the plan

interface Planned {
  readonly day: DayPlanned;
  readonly brief: DayBrief;
}

/**
 * A date that runs through the evening has dinner in it unless they said
 * otherwise — said out loud in the reply, so it is a suggestion, not a rule.
 */
function assumesDinner(state: ConverseState, said0: string): boolean {
  const w = state.profile?.window;
  if (!state.profile?.couple || !w || w.to - w.from < 180) return false;
  const all = [said0, ...state.said, ...(state.plan?.said ?? [])]
    .join(" ")
    .toLowerCase();
  return (
    !MEAL_WORDS.test(all) &&
    !DRINK_WORDS.test(all) &&
    !/\b(?:no|skip|without|not)\s+(?:a\s+)?(?:dinner|food|restaurant|meal)\b/.test(
      all,
    )
  );
}

function planFor(
  state: ConverseState,
  input: RespondInput,
  byId: ReadonlyMap<string, Experience>,
  scope?: Scope,
): Planned | undefined {
  const p = state.plan;
  if (!p) return undefined;
  const said0 = p.said[0] ?? state.said.join(". ");
  // What was said earlier about who it is for still holds when the build
  // sentence is only "plan it": a date stays a date, and its hours stay.
  const w = state.profile?.window;
  const asked = [
    state.profile?.couple &&
    !/\b(?:date|the two of us|night for two)\b/i.test(said0)
      ? "Date night."
      : "",
    said0,
    w && !/\b\d{1,2}(?::\d\d)?\s?(?:am|pm)\b/i.test(said0)
      ? `from ${clock(w.from)} until ${clock(w.to)}`
      : "",
    assumesDinner(state, said0) ? "with dinner and another activity" : "",
    // "Nothing outdoors" said to the cards holds for the plan built from them.
    state.indoor ? "Indoors." : state.outdoor ? "Outdoors." : "",
  ]
    .filter(Boolean)
    .join(" ");
  const context =
    input.nowMinutes !== undefined ? { nowMinutes: input.nowMinutes } : {};
  let brief = readBrief(briefSentence(asked), { on: input.today }, context);
  for (const later of p.said.slice(1))
    brief = reviseBrief(brief, forReader(later), context);
  if (!brief.town) {
    const town =
      townById(scope?.townId) ??
      townById(state.townId) ??
      (state.here ? nearestTown(state.here.lat, state.here.lng) : undefined) ??
      townById(DEFAULT_TOWN)!;
    brief = { ...brief, town };
  }
  const count = p.count ?? stopsAskedFor(p.said.join(". "));
  // With a child along, a plan is drawn from what a child can be taken to,
  // exactly as the cards are (`ageFit.ts`) — and from nothing else.
  const suitable = hasKids(state.profile)
    ? forChild(input.pool, childAgeOf(state.profile))
    : input.pool;
  const pool = suitable.filter(
    (e) => !state.excluded.includes(e.id) || p.keep.includes(e.id),
  );
  const keep = p.keep.filter((id) => byId.has(id));
  const day = buildDay({
    pool,
    brief,
    without: p.without,
    keep,
    picked: keep,
    ...(p.order ? { order: p.order } : {}),
    ...(count !== undefined ? { count } : {}),
  });
  return { day, brief };
}

const MEAL_WORDS =
  /\b(?:dinner|food|eat|eating|supper|lunch|meal|restaurant)\b/;
const DRINK_WORDS = /\b(?:drink|drinks|bar|pub|beer|wine|cocktail)\b/;
const TREAT_WORDS = /\b(?:hot chocolate|coffee|cocoa|dessert|treat|caf[eé])\b/;

/**
 * **A change to a plan that exists**, kept to what it names (§2.5): "dinner
 * first" moves dinner and nothing else; "drop the second" drops one stop;
 * anything else is a revision of the brief ("home by 9", "cheaper"), which
 * the Day Builder already reads.
 */
function revisePlan(
  state: ConverseState,
  said: string,
  day: DayPlanned,
): { state: ConverseState; heard: string } {
  const lower = said.toLowerCase();
  const ids = day.stops.map((s) => s.experience.id);
  const plan = state.plan!;

  const roleWanted: Role | undefined = MEAL_WORDS.test(lower)
    ? "meal"
    : TREAT_WORDS.test(lower)
      ? "treat"
      : DRINK_WORDS.test(lower)
        ? "drink"
        : undefined;
  const placeWord =
    /\b(first|start with|begin with|last|end with|finish with)\b/.exec(
      lower,
    )?.[1];
  if (placeWord) {
    const target =
      day.stops.find(
        (s) => roleWanted && roleOf(s.experience) === roleWanted,
      ) ??
      day.stops.find((s) =>
        s.experience.title
          .toLowerCase()
          .split(/\s+/)
          .some((w) => w.length > 3 && lower.includes(w)),
      );
    if (target) {
      const rest = ids.filter((id) => id !== target.experience.id);
      const toEnd = /last|end|finish/.test(placeWord);
      const order = toEnd
        ? [...rest, target.experience.id]
        : [target.experience.id, ...rest];
      return {
        state: withPlan(state, {
          order,
          keep: [...new Set([...plan.keep, ...order])],
        }),
        heard: `${target.experience.title} ${toEnd ? "last" : "first"}`,
      };
    }
    if (roleWanted === "meal")
      return {
        state: withPlan(state, { said: [...plan.said, "with dinner"] }),
        heard: "Adding dinner",
      };
  }
  const drop = removedStop(said, ids.length);
  if (drop !== undefined && ids[drop - 1] && ids.length > 1)
    return {
      state: withPlan(state, {
        without: [...plan.without, ids[drop - 1]!],
        keep: plan.keep.filter((k) => k !== ids[drop - 1]),
        ...(plan.order
          ? { order: plan.order.filter((k) => k !== ids[drop - 1]) }
          : {}),
      }),
      heard: `Removed ${day.stops[drop - 1]!.experience.title}`,
    };
  const swap = replacedStop(said);
  if (swap !== undefined && ids[swap - 1])
    return {
      state: withPlan(state, {
        without: [...plan.without, ids[swap - 1]!],
        keep: plan.keep.filter((k) => k !== ids[swap - 1]),
        ...(plan.order
          ? { order: plan.order.filter((k) => k !== ids[swap - 1]) }
          : {}),
      }),
      heard: `Swapping ${day.stops[swap - 1]!.experience.title}`,
    };
  const more = stopCountChange(said);
  if (more !== undefined)
    return {
      state: withPlan(state, {
        count: Math.max(1, Math.min(6, ids.length + more)),
      }),
      heard: more > 0 ? "One more stop" : "One stop fewer",
    };
  return {
    state: withPlan(state, {
      // A revision rebuilds what nobody claimed; what they kept, and an
      // order they set, stay (§2.5: leave everything else alone).
      said: [...plan.said, said].slice(-8),
    }),
    heard: said.replace(/[.!?]+$/, ""),
  };
}

function planView(
  planned: Planned,
  scope: Scope,
  state: ConverseState,
): PlanView {
  const { day, brief } = planned;
  const timeline = timelineFor(day, [], "driving");
  const stops: PlanStopView[] = day.stops.map((s, i) => {
    const t = timeline?.stops[i];
    return {
      card: cardOf(s.experience, scope.origin),
      minutes: s.minutes,
      because: s.because,
      ...(t
        ? { arrive: clockLabel(t.arrive), leave: clockLabel(t.leave) }
        : {}),
      ...(s.cost ? { cost: s.cost } : {}),
      ...(s.open ? { open: s.open } : {}),
      ...(s.hours ? { hours: s.hours } : {}),
      notes: s.notes,
      kept: Boolean(s.kept),
    };
  });
  const warnings = [
    ...(day.conflicts ?? []),
    ...(day.leftOut ?? []),
    ...(day.unmet ?? []).map(
      (u) =>
        `Nothing Atlas holds offers ${u.activity} within reach${u.nearest ? ` — the nearest it can place is ${u.nearest.title}, ${u.nearest.km} km away` : ""}.`,
    ),
  ];
  const verdict =
    timeline?.verdict === "over"
      ? "This runs past the time you said — drop a stop or start earlier."
      : timeline?.verdict === "tight"
        ? "Tight on time — the drives are estimates."
        : undefined;
  const ids = day.stops.map((s) => s.experience.id);
  return {
    title: day.title,
    opening: day.opening,
    stops,
    timesAbout: timeline
      ? timeline.stops.some((s) => s.basis === "allowance")
      : true,
    ...(timeline?.home ? { home: clockLabel(timeline.home.arrive) } : {}),
    ...(verdict ? { verdict } : {}),
    unknowns: day.unknowns.slice(0, 4),
    warnings,
    ...(brief.town
      ? { startsFrom: brief.town.name.replace(/,\s*BC$/, "") }
      : {}),
    dayBuilderHref: dayHref({
      say: brief.said,
      with: ids,
      ...(brief.town
        ? { at: brief.town.id }
        : state.townId
          ? { at: state.townId }
          : {}),
    }),
  };
}

// ---- words back

function heardText(
  action: Action,
  lookup: Lookup,
  state: ConverseState,
): string {
  const t = (id: string) => lookup(id)?.title ?? "that place";
  switch (action.kind) {
    case "search":
      return action.near
        ? `${action.said} — near ${t(action.near)}`
        : action.said;
    case "filter": {
      const parts: string[] = [];
      if (action.closer) parts.push(`closer — within ${state.radiusKm} km`);
      if (action.further) parts.push(`further — within ${state.radiusKm} km`);
      if (action.walking) parts.push("walking distance");
      if (action.indoor) parts.push("indoors");
      if (action.outdoor) parts.push("outdoors");
      if (action.cheaper) parts.push("cheaper");
      if (action.exclude) parts.push(`not ${t(action.exclude)}`);
      return capital(parts.join(", "));
    }
    case "save":
      return `Save ${t(action.id)}`;
    case "remove":
      return `Remove ${t(action.id)}`;
    case "compare":
      return `Compare ${action.ids.map(t).join(" and ")}`;
    case "explore":
      return t(action.id);
    case "build-plan":
      return action.ids?.length
        ? `Build a plan with ${action.ids.length} saved`
        : "Build a plan";
    case "modify-plan":
      return action.add ? `Add ${t(action.add)} to the plan` : action.said;
    case "directions":
      return `Directions to ${t(action.id)}`;
    case "close":
      return `Close ${action.what}`;
    case "note":
      return "Remembered";
  }
}

function replyFor(
  actions: readonly Action[],
  ctx: {
    cards: readonly Card[];
    scope: Scope;
    focus?: CardDetail;
    compare?: readonly CompareRow[];
    saved: readonly Card[];
    plan?: PlanView;
    directions?: { title: string };
    lookup: Lookup;
    heard: readonly Heard[];
    cheaper: boolean;
    festiveNone?: boolean;
    planUnchanged: boolean;
  },
): string {
  const last = [...actions].reverse().find((a) => a.kind !== "close");
  if (!last)
    return actions.length
      ? "Done."
      : "I didn't catch which one. Tap a card, or say “the second one”.";
  const lead = ctx.cards[0];
  const where = ctx.scope.label;
  switch (last.kind) {
    case "search":
    case "filter": {
      if (!lead)
        return `Nothing Atlas holds fits that ${where}${ctx.scope.radiusKm ? ` within ${ctx.scope.radiusKm} km` : ""}. Try “further out” or say it another way.`;
      // Short enough to hear: the reason's first clause; the card has the rest.
      const first = lead.reasons[0]
        ?.split(/;| — /)[0]
        ?.replace(/\.$/, "")
        .trim();
      const why = first
        ? ` — ${first.charAt(0).toLowerCase()}${first.slice(1)}`
        : "";
      const priced = ctx.cheaper
        ? ` Atlas rarely states prices; ${ctx.cards.filter((c) => c.free).length} of these say they're free.`
        : "";
      // A refinement says what it changed first, so "something closer" is
      // not answered word for word as the search before it.
      const changed =
        last.kind === "filter" && ctx.heard.at(-1)?.text
          ? `${ctx.heard.at(-1)!.text}: `
          : "";
      const unfestive = ctx.festiveNone
        ? `Atlas ties nothing ${where} to Christmas right now, so these are other ideas. `
        : "";
      return `${changed}${unfestive}${ctx.cards.length} ${ctx.cards.length === 1 ? "idea" : "ideas"} ${where}. ${lead.title} leads${why}.${priced}`;
    }
    case "save": {
      const t = ctx.lookup(last.id)?.title ?? "That";
      return `Saved ${t}. ${ctx.saved.length} saved${ctx.saved.length >= 2 ? " — say “build me an evening with those” when you're ready" : ""}.`;
    }
    case "remove":
      return `Removed. ${ctx.saved.length} saved.`;
    case "explore": {
      const f = ctx.focus;
      if (!f) return "That one isn't in Atlas any more.";
      const bits = [f.distance, f.when, f.free].filter(Boolean).join(", ");
      return `${f.title}${bits ? `, ${bits}` : ""}. ${f.blurb ?? ""}`.trim();
    }
    case "compare": {
      const rows = ctx.compare ?? [];
      if (rows.length < 2)
        return "I need two to compare — say “compare the first two”.";
      const near = [...rows].sort(
        (a, b) => (a.card.km ?? 999) - (b.card.km ?? 999),
      )[0]!;
      return `Side by side: ${rows.map((r) => r.card.title).join(" and ")}. ${near.card.title} is closest${near.card.distance ? `, ${near.card.distance}` : ""}.`;
    }
    case "build-plan":
    case "modify-plan": {
      const p = ctx.plan;
      if (!p || p.stops.length === 0)
        return (
          p?.warnings[0] ?? "I couldn't build that from what Atlas holds here."
        );
      const steps = p.stops
        .map((s) => `${s.arrive ? `about ${s.arrive}, ` : ""}${s.card.title}`)
        .join("; then ");
      if (last.kind === "modify-plan" && ctx.planUnchanged && !last.add)
        return /cheap|price|cost|budget|spend/i.test(last.said)
          ? "Same stops — Atlas states almost no prices here, so I can't make it cheaper honestly. Swap a stop by name, or say “no restaurants”."
          : "I heard that, but the same stops still fit best. Try “swap the second”, “dinner first” or “home by 9”.";
      const changed =
        last.kind === "modify-plan"
          ? `${ctx.heard.at(-1)?.text ?? "Changed"}. `
          : "";
      return `${changed}${capital(steps)}.${p.home ? ` Home about ${p.home}.` : ""}${p.verdict ? ` ${p.verdict}` : ""}`;
    }
    case "directions":
      return ctx.directions
        ? `Directions to ${ctx.directions.title} are ready — tap Open directions.`
        : "I couldn't find that one.";
  }
  return "Done.";
}

function suggestionsFor(
  state: ConverseState,
  cards: readonly Card[],
  plan: PlanView | undefined,
  saved: readonly Card[],
): Suggestion[] {
  const out: Suggestion[] = [];
  if (state.said.length === 0) {
    return [
      {
        label: "Cozy hot chocolate",
        say: "Find somewhere cozy for hot chocolate",
      },
      {
        label: "Christmassy, 3 hours, kids",
        say: "We have three hours tonight, two kids, and don't want to spend much. Find something Christmassy.",
      },
      {
        label: "A night out for two",
        say: "Plan a night for the two of us with dinner and another activity, from 5pm until 10pm",
      },
      {
        label: "Walking distance",
        say: "What's interesting within walking distance?",
      },
      { label: "Surprise me", say: "Surprise me" },
    ];
  }
  const window = state.profile?.window;
  if (window && !plan)
    out.push({
      label: `Plan ${clock(window.from)} – ${clock(window.to)}`,
      say: `Plan it from ${clock(window.from)} until ${clock(window.to)}`,
    });
  if (plan) {
    out.push(
      { label: "Dinner first", say: "Actually, let's get dinner first" },
      { label: "Make it cheaper", say: "Make it cheaper" },
      { label: "One more stop", say: "Add another stop" },
      { label: "Home by 9", say: "Home by 9pm" },
    );
  }
  if (cards.length >= 2 && !state.compare)
    out.push({ label: "Compare the first two", say: "Compare the first two" });
  if (saved.length >= 1 && !plan)
    out.push({
      label: "Build an evening with those",
      say: "Build me an evening with those",
    });
  if (cards.length > 0) {
    out.push({ label: "Something closer", say: "Something closer" });
    if (!state.indoor)
      out.push({ label: "Nothing outdoors", say: "Nothing outdoors" });
  }
  if (state.focus)
    out.push({
      label: "Hot chocolate near there",
      say: "Hot chocolate near there",
    });
  out.push({ label: "Surprise me", say: "Surprise me" });
  return out.slice(0, 6);
}
