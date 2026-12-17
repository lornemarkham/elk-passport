import type { Experience } from "@/domain/experience/types";
import { cardWhen } from "@/domain/mountain/home";
import { longDay } from "@/domain/mountain/plan";
import { TYPE_LABEL, type Stop } from "@/domain/silverstar/stops";
import { clock } from "@/domain/silverstar/plan";
import { retrieve, type Candidate, type Scope } from "./candidates";
import {
  compose,
  replaceStop,
  unanswered,
  SLOT_LABEL,
  type Itinerary,
  type PlannedStop,
} from "./compose";
import { readRequest } from "./read";
import { trustedReading } from "./trust";
import {
  groupBudget,
  headcount,
  kidAges,
  mergeRequest,
  type PlanRequest,
} from "./request";
import { scopeFor, type Theme } from "./scopes";
import { compareStay, type StayComparison } from "./stay";

/**
 * **One planning turn: words in, a day out** (M1983).
 *
 * The shared capability every experience calls (through `/api/plan`):
 *
 *   words → request (model where configured, rules always, held to the words)
 *         → Atlas candidates in the scope (`retrieve`)
 *         → a timed day with alternatives (`compose`)
 *         → a model's choice among those same candidates and its reasons
 *         → cards and a plain account of what was understood and what isn't known.
 *
 * Pure apart from the two model functions it is handed, so a test can run a
 * whole turn with a fake model, or none.
 */
export interface PlanCard {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
  readonly subtype?: string;
  readonly picture?: {
    readonly src: string;
    readonly alt: string;
    readonly label?: string;
  };
  readonly credit?: string;
  readonly about: string;
  readonly when: string;
  /** The publisher's own words about hours, quoted. */
  readonly hours?: string;
  readonly km: number;
  readonly setting: Stop["setting"];
  readonly price?: string;
  readonly free: boolean;
  readonly unknown: readonly string[];
  readonly href: string;
  readonly directions?: string;
  readonly event: boolean;
}

export interface PlanStopView extends PlannedStop {
  readonly label: string;
  readonly at: string;
  /** The model's sentence for this stop, checked against the facts. */
  readonly why?: string;
}

export interface PlanAnswer {
  readonly request: PlanRequest;
  /** What was understood, said back as chips. */
  readonly heard: readonly string[];
  readonly scope: { readonly id: string; readonly name: string };
  readonly date: string;
  readonly dateLabel: string;
  /** Whether the date came from the words (true) or from the page (false). */
  readonly dateFromWords: boolean;
  readonly stops: readonly PlanStopView[];
  readonly cards: Readonly<Record<string, PlanCard>>;
  readonly summary: string;
  /** Plain sentences: money, cautions, gaps, what was left out. */
  readonly notes: readonly string[];
  readonly budget: Itinerary["budget"];
  /** Their own time (skiing), drawn in the day with no place. */
  readonly own: readonly {
    readonly label: string;
    readonly from: string;
    readonly to: string;
  }[];
  readonly window: { readonly from: string; readonly to: string };
  readonly by: "model" | "words";
  /** Stay the night before or drive up that morning, where they asked. */
  readonly comparison?: StayComparison;
  /** Refinements worth one tap, as sentences. */
  readonly next: readonly string[];
}

export interface ModelHooks {
  understand?: (input: {
    said: string;
    prior: PlanRequest;
    today: string;
    pageDate: string;
    scopeName: string;
  }) => Promise<{ request?: PlanRequest }>;
  choose?: (input: {
    said: readonly string[];
    names: readonly string[];
    request: PlanRequest;
    parts: readonly {
      part: string;
      label: string;
      at: string;
      options: readonly {
        n: number;
        id: string;
        title: string;
        facts: readonly string[];
      }[];
    }[];
  }) => Promise<
    | {
        picks: Readonly<Record<string, { id: string; why?: string }>>;
        summary?: string;
      }
    | undefined
  >;
}

export interface PlanTurn {
  /** The latest words; absent on a tap-only turn. */
  readonly said?: string;
  /** Everything said before, oldest first (for the model's context). */
  readonly history?: readonly string[];
  readonly prior: PlanRequest;
  readonly scope: Scope;
  readonly theme?: Theme;
  readonly today: string;
  /** The date the page shows; the day is this unless the words name another. */
  readonly pageDate: string;
  readonly nowMinutes?: number;
  readonly pool: readonly Experience[];
}

export async function planTurn(
  turn: PlanTurn,
  model: ModelHooks = {},
): Promise<PlanAnswer> {
  const said = turn.said?.trim();
  let by: PlanAnswer["by"] = "words";
  let request = turn.prior;
  if (said) {
    const rules = readRequest(said, {
      today: turn.today,
      pageDate: turn.pageDate,
    });
    const read = model.understand
      ? await model.understand({
          said,
          prior: turn.prior,
          today: turn.today,
          pageDate: turn.pageDate,
          scopeName: turn.scope.name,
        })
      : {};
    // The model's reading is trusted with meaning, not with facts (`trust.ts`),
    // and lands on the conversation so far like the rules' does: what this
    // sentence did not change stays.
    const reading = read.request
      ? trustedReading(read.request, rules, said, turn.today)
      : rules;
    if (read.request) by = "model";
    request = mergeRequest(turn.prior, reading);
  }
  const scope =
    (request.place && scopeFor(request.place, turn.theme)) || turn.scope;
  const dateFromWords = Boolean(request.date && request.date >= turn.today);
  const date = dateFromWords ? request.date! : turn.pageDate;
  const retrieval = retrieve(turn.pool, scope, request, date);
  const byId = new Map(retrieval.candidates.map((c) => [c.stop.id, c]));
  let it = compose(
    retrieval.candidates,
    request,
    scope,
    date,
    date === turn.today ? turn.nowMinutes : undefined,
  );

  // ---- a model chooses among the same candidates and says why
  const whys: Record<string, string> = {};
  let summary: string | undefined;
  if (model.choose && it.stops.length) {
    let n = 0;
    // Each part has its own key: a day can hold two afternoons.
    const keys = it.stops.map((s, i) =>
      it.stops.filter((o) => o.slot === s.slot).length > 1
        ? `${s.slot}${i + 1}`
        : s.slot,
    );
    const parts = it.stops.map((s, i) => ({
      part: keys[i]!,
      label: SLOT_LABEL[s.slot],
      at: clock(s.startMin),
      options: [s.id, ...s.alternatives].flatMap((id) => {
        const c = byId.get(id);
        return c
          ? [{ n: ++n, id, title: c.stop.title, facts: factLines(c, date) }]
          : [];
      }),
    }));
    const chosen = await model.choose({
      said: [...(turn.history ?? []), ...(said ? [said] : [])].slice(-6),
      names: [scope.name, ...scope.name.split(/\s+/)],
      request,
      parts,
    });
    if (chosen) {
      by = "model";
      for (const [key, pick] of Object.entries(chosen.picks)) {
        const c = byId.get(pick.id);
        const index = keys.indexOf(key);
        const stop = it.stops[index];
        if (!c || !stop) continue;
        // A place they named, or a time they gave, is not the model's to change.
        if (stop.asked && pick.id !== stop.id) continue;
        // One place once: a pick already in another part of the day is not moved.
        if (pick.id !== stop.id && it.stops.some((s) => s.id === pick.id))
          continue;
        if (pick.id !== stop.id) it = replaceStop(it, index, c, request, scope);
        if (pick.why) whys[pick.id] = pick.why;
      }
      // A summary is only kept when every place it names is still in the day, once.
      const inDay = new Set(it.stops.map((s) => s.id));
      const named = parts
        .flatMap((p) => p.options)
        .filter((o) => chosen.summary?.includes(o.title));
      if (
        named.every((o) => inDay.has(o.id)) &&
        new Set(named.map((o) => o.id)).size === named.length
      )
        summary = chosen.summary;
    }
  }

  const ids = new Set(it.stops.flatMap((s) => [s.id, ...s.alternatives]));
  const cards: Record<string, PlanCard> = {};
  for (const id of ids) {
    const c = byId.get(id);
    if (c) cards[id] = cardOf(c, date);
  }
  const stops: PlanStopView[] = it.stops.map((s) => ({
    ...s,
    label: ["morning", "afternoon", "evening"].includes(s.slot)
      ? s.startMin < 12 * 60
        ? "Morning"
        : s.startMin < 17 * 60
          ? "Afternoon"
          : "Evening"
      : SLOT_LABEL[s.slot],
    at: clock(s.startMin),
    ...(whys[s.id] ? { why: whys[s.id] } : {}),
  }));
  const first = it.stops[0];
  const comparison = request.compareStay
    ? compareStay({
        pool: turn.pool,
        scope,
        request,
        date,
        firstAt: first?.startMin ?? it.fromMin,
        ...(first && cards[first.id]
          ? { firstTitle: cards[first.id]!.title }
          : {}),
      })
    : undefined;
  const askedNotes = Object.entries(retrieval.named).flatMap(([name, state]) =>
    state === "found"
      ? it.stops.some((s) => s.asked === name)
        ? []
        : [
            `${name}: Atlas has it, but I couldn't fit it into the day you described — say where you'd like it.`,
          ]
      : state === "closed"
        ? [
            `${name} is listed as closed on ${longDay(date).split(",")[0]} — I haven't put it in.`,
          ]
        : [
            `Atlas holds no place called "${name}" around ${scope.name}, so I haven't added it or guessed its hours.`,
          ],
  );
  return {
    request,
    heard: heardOf(request, date, scope),
    scope: { id: scope.id, name: scope.name },
    date,
    dateLabel: longDay(date),
    dateFromWords,
    stops,
    cards,
    summary: summary ?? summaryOf(stops, cards, request, scope, date),
    notes: [
      ...unanswered(
        request,
        it.stops.flatMap((s) => byId.get(s.id) ?? []),
      ).map(
        (i) =>
          `You asked for ${i.replace(/-/g, " ")} — Atlas lists nothing that fits on ${longDay(date).split(",")[0]} here.`,
      ),
      ...(retrieval.inScope < 25
        ? [
            `Atlas holds only ${retrieval.inScope} place${retrieval.inScope === 1 ? "" : "s"} around ${scope.name} so far — that's a gap in what we know, not a quiet town.`,
          ]
        : []),
      ...askedNotes,
      ...notesOf(it, request, retrieval.setAside, cards),
      ...(comparison
        ? [`Not in Atlas: ${comparison.unavailable.join("; ")}.`]
        : []),
    ],
    budget: it.budget,
    own: it.own.map((o) => ({
      label: o.label,
      from: clock(o.startMin),
      to: clock(o.endMin),
    })),
    window: { from: clock(it.fromMin), to: clock(it.toMin) },
    by,
    ...(comparison ? { comparison } : {}),
    next: nextOf(request, it),
  };
}

/** The facts a model may use about one candidate: Atlas's, nothing else. */
export function factLines(c: Candidate, date: string): string[] {
  const s = c.stop;
  return [
    `kind: ${s.subtype ?? TYPE_LABEL[s.type]}`,
    `when: ${cardWhen(s, date)}`,
    s.when.hours?.[0]
      ? `hours: ${s.when.hours[0].slice(0, 120)}`
      : "hours: not listed",
    s.setting !== "unknown" ? `setting: ${s.setting}` : undefined,
    c.free
      ? "price: free"
      : s.price
        ? `price: ${s.price}`
        : "price: not listed",
    c.childReason ? `children: ${c.childReason}` : undefined,
    `distance: ${s.km} km`,
    s.description ? `about: ${s.description.slice(0, 180)}` : undefined,
  ].filter((x): x is string => Boolean(x));
}

function cardOf(c: Candidate, date: string): PlanCard {
  const s = c.stop;
  return {
    id: s.id,
    title: s.title,
    kind: TYPE_LABEL[s.type],
    ...(s.subtype ? { subtype: s.subtype } : {}),
    ...(s.picture ? { picture: s.picture } : {}),
    ...(s.credit ? { credit: s.credit } : {}),
    about: s.description.slice(0, 220),
    when: cardWhen(s, date),
    ...(s.when.hours?.[0] ? { hours: s.when.hours[0].slice(0, 140) } : {}),
    km: s.km,
    setting: s.setting,
    ...(s.price ? { price: s.price } : {}),
    free: c.free,
    unknown: s.unknown,
    href: `/passport/${s.id}`,
    ...(s.at
      ? {
          directions: `https://www.google.com/maps/dir/?api=1&destination=${s.at.lat},${s.at.lng}`,
        }
      : {}),
    event: s.nature === "event",
  };
}

const money = (n: number) => `$${Math.round(n)}`;

/** What was understood, as short chips — so the person can see it and correct it. */
export function heardOf(r: PlanRequest, date: string, scope: Scope): string[] {
  const out: string[] = [longDay(date).replace(/, \d{4}$/, "")];
  out.push(scope.name);
  const people = headcount(r);
  const ages = kidAges(r);
  const kids = r.party?.kids?.length ?? 0;
  if (r.party?.kind === "solo") out.push("Just you");
  else if (r.party?.kind === "couple" && !kids) out.push("The two of you");
  else if (r.party?.size || r.party?.adults !== undefined || kids) {
    const known = r.party?.size !== undefined || r.party?.adults !== undefined;
    const kidWords = kids
      ? ages.length === kids
        ? `kids ${ages.join(" & ")}`
        : ages.length
          ? `kids ${ages.join(" & ")} +${kids - ages.length}`
          : kids === 1
            ? "a child"
            : "children"
      : "";
    out.push(
      known
        ? `${people} ${people === 1 ? "person" : "people"}${kidWords ? ` · ${kidWords}` : ""}`
        : kidWords,
    );
  } else if (r.party?.kind)
    out.push(r.party.kind === "friends" ? "Friends" : "Family");
  const budget = groupBudget(r);
  if (r.budget?.freeOnly) out.push("Free things only");
  else if (budget !== undefined)
    out.push(
      `${money(budget)}${r.budget?.perPerson !== undefined ? ` (${money(r.budget.perPerson)} each)` : ""}${
        r.budget?.includes?.length
          ? ` incl. ${r.budget.includes.join(" & ")}`
          : ""
      }`,
    );
  if (r.from !== undefined || r.to !== undefined)
    out.push(
      `${r.from !== undefined ? `from ${clock(r.from)}` : ""}${r.from !== undefined && r.to !== undefined ? " " : ""}${
        r.to !== undefined ? `until ${clock(r.to)}` : ""
      }`,
    );
  else if (r.hours) out.push(`${r.hours} hours`);
  if (r.skiUntil !== undefined) out.push(`Skiing until ${clock(r.skiUntil)}`);
  for (const [m, t] of Object.entries(r.mealAt ?? {}))
    out.push(
      `${m === "apres" ? "Drinks" : m[0]!.toUpperCase() + m.slice(1)} at ${clock(t)}`,
    );
  for (const [m, t] of Object.entries(r.mealBy ?? {}))
    out.push(`${m[0]!.toUpperCase() + m.slice(1)} before ${clock(t)}`);
  for (const w of r.named ?? []) out.push(`📍 ${w.name}`);
  if (r.compareStay) out.push("Stay vs drive");
  for (const a of r.avoid ?? [])
    out.push(
      a === "skiing"
        ? "No skiing"
        : a === "alcohol"
          ? "No alcohol"
          : a === "outdoors"
            ? "Indoors"
            : a === "indoors"
              ? "Outdoors"
              : a === "long-drive"
                ? "Short drives"
                : `No ${a}`,
    );
  if (r.indoorsAfter) out.push(`Indoors after ${r.indoorsAfter}`);
  for (const i of (r.interests ?? []).slice(0, 4))
    out.push(i.replace(/-/g, " "));
  for (const m of r.moods ?? []) if (m !== "budget") out.push(m);
  for (const c of r.cautions ?? []) out.push(`⚠ ${c}`);
  return out.slice(0, 16);
}

function summaryOf(
  stops: readonly PlanStopView[],
  cards: Readonly<Record<string, PlanCard>>,
  r: PlanRequest,
  scope: Scope,
  date: string,
): string {
  if (stops.length === 0)
    return `I couldn't find anything in Atlas around ${scope.name} that fits all of that on ${longDay(date)}. Loosen one thing and I'll try again.`;
  const names = stops.map((s) => cards[s.id]?.title).filter(Boolean);
  const who =
    r.party?.kind === "family"
      ? "the family"
      : r.party?.kind === "couple"
        ? "the two of you"
        : r.party?.kind === "solo"
          ? "you"
          : "you";
  const list =
    names.length > 1
      ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
      : names[0];
  return `A ${longDay(date).split(",")[0]} around ${scope.name} for ${who}: ${list}.`;
}

function notesOf(
  it: Itinerary,
  r: PlanRequest,
  setAside: Readonly<Record<string, number>>,
  cards: Readonly<Record<string, PlanCard>>,
): string[] {
  const out: string[] = [];
  const b = it.budget;
  const unpricedTitles = it.stops
    .filter((s) => s.cost.kind === "unknown")
    .map((s) => cards[s.id]?.title)
    .filter(Boolean);
  if (r.budget?.freeOnly) {
    if (it.stops.length)
      out.push(
        "Free things only: these are places Atlas lists as free or with no price at all — public parks and the like. A place with no price listed may still charge; check before you go.",
      );
  } else if (b.limit !== undefined) {
    if (b.priced > b.limit)
      out.push(
        `Listed prices come to ${money(b.priced)} for ${b.people}, over your ${money(b.limit)}. Swap a stop or say "cheaper".`,
      );
    else if (b.priced > 0)
      out.push(
        `Listed prices come to ${money(b.priced)} for ${b.people}, leaving about ${money(b.limit - b.priced)} of your ${money(b.limit)}${
          unpricedTitles.length
            ? ` for ${unpricedTitles.join(", ")}, which Atlas lists no price for`
            : ""
        }.`,
      );
    else if (it.stops.length)
      out.push(
        `Atlas lists no prices for these stops, so I can't check them against your ${money(b.limit)} — ask at each, or say "free things only".`,
      );
  } else if (
    unpricedTitles.length &&
    it.stops.some((s) => s.cost.kind === "stated")
  ) {
    out.push(`No price listed for ${unpricedTitles.join(", ")}.`);
  }
  if (
    r.budget?.includes?.includes("lunch") &&
    it.stops.some((s) => s.slot === "lunch")
  )
    out.push(
      "Lunch is in the plan because you said the money covers it; menus and prices are the restaurant's.",
    );
  for (const c of r.cautions ?? [])
    out.push(
      `Atlas can't confirm "${c}" — check with each place before you go.`,
    );
  for (const m of it.missing) out.push(`${SLOT_LABEL[m.slot]}: ${m.why}.`);
  const unsure = it.stops.filter(
    (s) =>
      cards[s.id] &&
      !cards[s.id]!.event &&
      cards[s.id]!.unknown.includes("hours or dates"),
  );
  if (unsure.length)
    out.push(
      `Hours aren't listed for ${unsure.map((s) => cards[s.id]!.title).join(", ")} — check before you go.`,
    );
  const left = Object.entries(setAside)
    .filter(([, n]) => n > 0)
    .map(([why, n]) => `${n} ${why}`);
  if (left.length) out.push(`Left out: ${left.join(", ")}.`);
  const est = it.stops.filter((s) => s.basis === "estimate").length;
  if (est)
    out.push(
      "Times marked ≈ are Passport's estimates; a published time is shown as stated.",
    );
  return out;
}

function nextOf(r: PlanRequest, it: Itinerary): string[] {
  const out: string[] = [];
  if (!r.budget?.freeOnly) out.push("Make it cheaper");
  if (!r.avoid?.includes("outdoors")) out.push("Keep us indoors");
  else out.push("Get us outside");
  if (it.stops.length > 2) out.push("A shorter day");
  if (!r.from) out.push("Start later, around 11");
  if (!it.stops.some((s) => s.slot === "treat")) out.push("Add a treat");
  return out.slice(0, 5);
}
