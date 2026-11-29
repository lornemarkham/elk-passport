import type { Action } from "./actions";
import type { ConverseState } from "./session";

/**
 * **What a sentence asks the session to do**, read without a model.
 *
 * Most of what people say while looking at results is not a new search:
 * "that second one looks great", "save that", "something closer",
 * "actually, let's get dinner first", "build me an evening with those". Each
 * is read here into the shared actions (`actions.ts`), and only what is left
 * over is a search, which the Discovery reader (`readAsk`) understands.
 *
 * ## References are resolved against the screen, never invented
 *
 * "The second one" is the second card shown; "that" is the card being looked
 * at, else the first; "the café" or "Bean Scene" is the shown, saved or
 * planned place whose title or kind those words name. If nothing on screen
 * matches, the sentence is not turned into an action about a guess.
 *
 * ## The floor, and what a model may add
 *
 * This is deterministic: no key, no spend, the same answer every time. A
 * model (`model.ts`) may only pick between the same actions and the same ids
 * when this reading found nothing but a search in a sentence that clearly
 * points at something on screen.
 */
export interface Known {
  readonly title: string;
  /** Atlas's own word for what it is ("cafe", "provincial park"). */
  readonly subtype?: string;
  /** Meal, treat, drink, do, outside (`occasion.roleOf`). */
  readonly role?: string;
}

export type Lookup = (id: string) => Known | undefined;

const ORDINALS: Readonly<Record<string, number>> = {
  first: 1,
  "1st": 1,
  one: 1,
  second: 2,
  "2nd": 2,
  two: 2,
  third: 3,
  "3rd": 3,
  three: 3,
  fourth: 4,
  "4th": 4,
  four: 4,
  fifth: 5,
  "5th": 5,
  five: 5,
  sixth: 6,
  "6th": 6,
  six: 6,
};

/** "the second one", "number 2", "#3", "the last one". */
function ordinalsIn(text: string): number[] {
  const found: number[] = [];
  const re =
    /\b(?:the\s+)?(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|sixth|6th)\b|\b(?:number|no\.?|#)\s*(\d|one|two|three|four|five|six)\b/g;
  for (const m of text.matchAll(re)) {
    const word = (m[1] ?? m[2] ?? "").toLowerCase();
    const n = ORDINALS[word] ?? Number(word);
    if (n >= 1 && n <= 12 && !found.includes(n)) found.push(n);
  }
  return found;
}

const STOP = new Set([
  "the",
  "and",
  "that",
  "this",
  "with",
  "from",
  "near",
  "park",
  "place",
  "one",
  "save",
  "looks",
  "great",
  "good",
  "about",
  "more",
  "tell",
  "show",
  "there",
  "directions",
  "compare",
  "vernon",
  "kelowna",
]);

const words = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));

/** Kinds a person names a card by: "the café", "the brewery", "the hike". */
const KIND_WORDS: readonly (readonly [RegExp, RegExp])[] = [
  [/\b(cafe|café|coffee)\b/, /caf[eé]|coffee/],
  [
    /\b(restaurant|dinner|food|meal)\b/,
    /restaurant|bistro|grill|kitchen|eatery|diner|meal/,
  ],
  [/\b(brewery|beer)\b/, /brew/],
  [/\b(winery|wine)\b/, /winer|vineyard|wine/],
  [/\b(pub|bar)\b/, /\b(pub|bar|tavern|lounge)\b/],
  [/\b(museum|gallery)\b/, /museum|gallery/],
  [/\b(trail|hike|walk)\b/, /trail|hike|walk/],
  [/\b(beach|lake)\b/, /beach|lake/],
  [/\b(market)\b/, /market/],
  [/\b(lights?)\b/, /light/],
];

/**
 * **Which shown, saved or planned id these words point at**, by name first,
 * then by ordinal, then by kind, then "that/it/this" (the focus, else the
 * first card).
 */
export function resolveRef(
  text: string,
  state: ConverseState,
  lookup: Lookup,
  planStops: readonly string[] = [],
): string | undefined {
  const lower = text.toLowerCase();
  const pool = [
    ...new Set([
      ...state.shown,
      ...state.saved,
      ...planStops,
      ...(state.focus ? [state.focus] : []),
    ]),
  ];

  // By name: the place whose title shares the most significant words.
  const said = new Set(words(lower));
  let best: { id: string; score: number } | undefined;
  for (const id of pool) {
    const known = lookup(id);
    if (!known) continue;
    const score = words(known.title).filter((w) => said.has(w)).length;
    if (score > 0 && (!best || score > best.score)) best = { id, score };
  }
  if (best) return best.id;

  // By ordinal, in the list the sentence is about.
  const n = ordinalsIn(lower)[0];
  if (n !== undefined) {
    const list =
      /\bstop\b/.test(lower) && planStops.length ? planStops : state.shown;
    if (/\blast\b/.test(lower)) return list[list.length - 1];
    return list[n - 1];
  }
  if (/\b(?:the\s+)?last\s+one\b/.test(lower))
    return state.shown[state.shown.length - 1];

  // By kind: "the café" — only when exactly one card on screen is one.
  for (const [said, kind] of KIND_WORDS) {
    if (!said.test(lower)) continue;
    const matches = pool.filter((id) => {
      const k = lookup(id);
      return k && kind.test(`${k.subtype ?? ""} ${k.title}`.toLowerCase());
    });
    if (matches.length === 1) return matches[0];
    if (matches.length > 1 && state.focus && matches.includes(state.focus))
      return state.focus;
  }

  if (/\b(that|this|it|that one|this one|the one|there)\b/.test(lower))
    return state.focus ?? state.directions ?? state.shown[0];
  return undefined;
}

const SAVE =
  /\b(save|bookmark|heart|add (?:it|that|this|them) to (?:my )?(?:list|stuff|ideas|saved))\b|\bkeep (?:that|this|it)\b|\bi (?:love|want) (?:that|this|it)\b/;
const REMOVE =
  /\b(unsave|remove|delete|take (?:it|that|this) (?:off|out)|forget (?:that|it|this))\b/;
const COMPARE =
  /\bcompare\b|\bside by side\b|\bwhich (?:one )?is (?:better|closer|cheaper|nearer)\b|\bversus\b|\bvs\.?\b/;
const DIRECTIONS =
  /\bdirections?\b|\bhow do (?:i|we) get\b|\btake (?:me|us) there\b|\bnavigate\b|\bget (?:me|us) there\b|\bwhere is (?:it|that)\b|\bmap (?:it|that)\b/;
const BUILD =
  /\b(?:build|make|plan|put together|turn|sketch|organi[sz]e)\b[^.!?]*\b(?:evening|night|day|afternoon|morning|plan|itinerary|date|outing|route)\b|\b(?:build|plan) (?:it|that|those|them)\b/;
const WITH_THOSE =
  /\bwith (?:those|them|these|my saved|what i saved|the saved ones)\b|\bfrom (?:those|my saved|what i saved)\b|\bthose (?:two|three|four)\b/;
const EXPLORE =
  /\blooks? (?:great|good|amazing|nice|cool|interesting|fun|perfect|awesome)\b|\btell me (?:more )?about\b|\bmore (?:about|on|info)\b|\bshow me (?:the|that|this)\b|\bopen (?:the|that|it)\b|\bwhat about (?:the|that)\b|\bdetails\b|\bi like (?:the|that)\b|\bsounds (?:great|good|amazing|perfect)\b/;
const BARE_ORDINAL =
  /^(?:(?:and|ok(?:ay)?|so|what about|how about)\b,?\s*)?(?:the\s+)?(?:(?:first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|sixth|6th|last)(?:\s+one)?|(?:number|no\.?|#)\s*(?:\d|one|two|three|four|five|six))\s*[?.!]*$/;
const NOT_THAT =
  /\b(?:not (?:that|this|the \w+) one|skip (?:that|this|it|the \w+)|not (?:for me|interested)|no to (?:that|the \w+)|nah,? not that)\b/;
const CLOSER = /\b(?:closer|nearer|less far|not so far|too far)\b/;
const FURTHER =
  /\b(?:further (?:out|away)|farther|wider|more options|cast a wider)\b/;
const WALKING = /\bwalk(?:ing|able)? distance\b|\bwalk to\b|\bon foot\b/;
const NO_OUTSIDE =
  /\b(?:nothing|no|not|don'?t want(?: anything)?|avoid(?:ing)?|without)\s+(?:\w+\s+)?(?:outdoors?|outside)\b|\b(?:doesn'?t|don'?t|does not|do not|hates?) (?:like|want|love|enjoy) (?:being )?(?:outside|outdoors)\b|\bindoors?\b|\binside\b|\bout of the cold\b|\bstay (?:warm|dry)\b/;
const OUTSIDE_YES = /\b(?:outdoors|outside|fresh air|get out(?:side)?)\b/;
const CHEAPER =
  /\bcheaper\b|\bless expensive\b|\bon a budget\b|\bcheap\b|\b(?:don'?t|do not) (?:want to )?spend (?:much|a lot)\b|\bnot (?:too )?expensive\b|\binexpensive\b|\baffordable\b|\bfree\b/;
const NEAR_THERE =
  /\bnear (?:there|that|it|by there)\b|\bclose to (?:there|that|it)\b|\bnearby that\b|\baround there\b|\bnext to (?:it|that)\b/;
/** A sentence about the plan's order or contents, when a plan is open. */
const PLAN_EDIT =
  /\b(?:first|last|before|after|instead|swap|replace|drop|remove|cut|add|another stop|fewer stops|one more|earlier|later|home by|back by|until|leave at|start at|less driving|cheaper|longer|shorter|skip)\b/;
const ADD_TO_PLAN =
  /\badd (?:it|that|this|the \w+(?: \w+)?|\w+) to (?:the |my |our )?(?:plan|evening|night|day|itinerary)\b|\bput (?:it|that) in (?:the )?(?:plan|evening|day)\b|\binclude (?:it|that)\b/;

/** Clauses a person runs together when speaking: "save that, then build it". */
function clauses(said: string): string[] {
  return said
    .split(
      /(?<=[.!?])\s+|\s*;\s*|\s+(?:and then|then)\s+|,\s+(?:and|then)\s+(?=(?:save|compare|build|make|plan|show|get|give|add|open|take)\b)/i,
    )
    .map((c) => c.trim())
    .filter(Boolean);
}

/**
 * **The words a search should read**, with what the reader misreads put
 * right. `readAsk` takes "nothing outdoors" as *outdoors*; here it becomes
 * "indoors". "I'm picking her up at 4" is a start time the Day Builder reads
 * as "start at 4".
 */
export function forReader(said: string): string {
  return said
    .replace(
      /\b(?:nothing|no|not|don'?t want(?: anything)?|avoid(?:ing)?|without)\s+(?:\w+\s+)?(?:outdoors?|outside)\b/gi,
      "indoors",
    )
    .replace(
      /\b(?:doesn'?t|don'?t|does not|do not|hates?) (?:like|want|love|enjoy) (?:being )?cold\b/gi,
      "somewhere warm",
    )
    .replace(
      /\b(?:pick(?:ing)?|grab(?:bing)?|collect(?:ing)?) (?:her|him|them|you|my \w+|\w+) up (?:at|around|by)\s*/gi,
      "start at ",
    )
    .replace(
      /\b(?:meet(?:ing)?) (?:her|him|them|you) (?:at|around)\s+(?=\d)/gi,
      "start at ",
    )
    .replace(
      /\b(?:she|he|they) (?:has|have|is free|are free) until\b/gi,
      "until",
    )
    .replace(/\bchristmas+s?y\b/gi, "Christmas");
}

/**
 * **Read one turn into actions.** `planStops` is the open plan's stops in
 * order, so "swap the second stop" and "dinner first" go to the plan.
 */
export function interpret(
  said: string,
  state: ConverseState,
  lookup: Lookup,
  planStops: readonly string[] = [],
): Action[] {
  const actions: Action[] = [];
  const searchParts: string[] = [];
  let buildAsked = false;
  let buildIds: string[] | undefined;

  for (const clause of clauses(said)) {
    const lower = clause.toLowerCase();
    const ref = () => resolveRef(clause, state, lookup, planStops);

    if (state.plan && ADD_TO_PLAN.test(lower)) {
      const id = ref();
      if (id) {
        actions.push({ kind: "modify-plan", said: clause, add: id });
        continue;
      }
    }
    if (
      BUILD.test(lower) ||
      (WITH_THOSE.test(lower) && /\b(?:evening|night|day|plan)\b/.test(lower))
    ) {
      buildAsked = true;
      if (WITH_THOSE.test(lower) && state.saved.length > 0)
        buildIds = [...state.saved];
      else if (WITH_THOSE.test(lower) && state.compare?.length)
        buildIds = [...state.compare];
      continue;
    }
    if (
      state.plan &&
      planStops.length > 0 &&
      PLAN_EDIT.test(lower) &&
      !SAVE.test(lower)
    ) {
      actions.push({ kind: "modify-plan", said: clause });
      continue;
    }
    if (COMPARE.test(lower)) {
      const ns = ordinalsIn(lower);
      let ids: string[] = [];
      if (/\b(?:first|top) (?:two|2)\b/.test(lower))
        ids = state.shown.slice(0, 2);
      else if (/\b(?:first|top) (?:three|3)\b/.test(lower))
        ids = state.shown.slice(0, 3);
      else if (ns.length >= 2)
        ids = ns.flatMap((n) => state.shown[n - 1] ?? []);
      else if (
        /\b(?:those|them|these|saved)\b/.test(lower) &&
        state.saved.length >= 2
      )
        ids = state.saved.slice(-4);
      else if (state.focus) {
        const other = ns.length === 1 ? state.shown[ns[0]! - 1] : undefined;
        ids = [
          state.focus,
          other ?? state.shown.find((x) => x !== state.focus),
        ].filter((x): x is string => Boolean(x));
      } else ids = state.shown.slice(0, 2);
      ids = [...new Set(ids)];
      if (ids.length >= 2) actions.push({ kind: "compare", ids });
      continue;
    }
    // Directions, removing and saving are about something on screen: if
    // nothing there matches, the turn does nothing rather than search for
    // the words "save that".
    if (DIRECTIONS.test(lower)) {
      const id = ref();
      if (id) actions.push({ kind: "directions", id });
      continue;
    }
    if (REMOVE.test(lower) && !state.plan) {
      const id = ref();
      if (id && state.saved.includes(id)) actions.push({ kind: "remove", id });
      continue;
    }
    if (SAVE.test(lower)) {
      const id = ref();
      if (id) actions.push({ kind: "save", id });
      continue;
    }
    if (NOT_THAT.test(lower)) {
      const id = ref();
      if (id) {
        actions.push({ kind: "filter", exclude: id });
        continue;
      }
    }
    if (NEAR_THERE.test(lower)) {
      const id =
        state.focus ?? state.directions ?? state.saved.at(-1) ?? state.shown[0];
      const rest = clause
        .replace(NEAR_THERE, " ")
        .replace(/\bsounds? (?:good|great)\b/gi, "")
        .trim();
      if (id) {
        actions.push({ kind: "search", said: rest || clause, near: id });
        continue;
      }
    }
    // "The second one", "number 3" said on its own points at a card.
    if (state.shown.length > 0 && BARE_ORDINAL.test(lower.trim())) {
      const id = ref();
      if (id) {
        actions.push({ kind: "explore", id });
        continue;
      }
    }
    if (EXPLORE.test(lower)) {
      const id = ref();
      if (
        id &&
        (ordinalsIn(lower).length > 0 ||
          state.shown.includes(id) ||
          lookupNamed(clause, id, lookup))
      ) {
        actions.push({ kind: "explore", id });
        continue;
      }
    }

    // A short clause that only changes one dimension is a filter, not a
    // new search: "something closer", "nothing outdoors", "make it cheaper".
    const filter: Record<string, true> = {};
    if (CLOSER.test(lower)) filter.closer = true;
    if (FURTHER.test(lower)) filter.further = true;
    if (WALKING.test(lower)) filter.walking = true;
    if (NO_OUTSIDE.test(lower)) filter.indoor = true;
    else if (OUTSIDE_YES.test(lower) && !/\bnot\b/.test(lower))
      filter.outdoor = true;
    if (CHEAPER.test(lower)) filter.cheaper = true;
    const short = lower.split(/\s+/).length <= 5;
    if (Object.keys(filter).length > 0) {
      actions.push({ kind: "filter", ...filter });
      if (short && state.said.length > 0) continue;
    }
    searchParts.push(clause);
  }

  // "Build me an evening" that names nothing new is built around what was saved.
  if (
    buildAsked &&
    !buildIds &&
    searchParts.length === 0 &&
    state.saved.length > 0
  )
    buildIds = [...state.saved];
  const search = searchParts.join(" ").trim();
  const out: Action[] = [];
  if (search) out.push({ kind: "search", said: search });
  out.push(...actions);
  if (buildAsked) {
    out.push({
      kind: "build-plan",
      said: forReader(said),
      ...(buildIds ? { ids: buildIds } : {}),
    });
  }
  return mergeFilters(out);
}

const lookupNamed = (clause: string, id: string, lookup: Lookup) => {
  const k = lookup(id);
  if (!k) return false;
  const said = new Set(words(clause));
  return words(k.title).some((w) => said.has(w));
};

/** Two filters in one turn are one filter. */
function mergeFilters(actions: Action[]): Action[] {
  const filters = actions.filter(
    (a): a is Extract<Action, { kind: "filter" }> =>
      a.kind === "filter" && !a.exclude,
  );
  if (filters.length < 2) return actions;
  const merged = Object.assign({}, ...filters) as Action;
  let placed = false;
  return actions.flatMap((a) => {
    if (a.kind !== "filter" || a.exclude) return [a];
    if (placed) return [];
    placed = true;
    return [merged];
  });
}

/** Whether a sentence points at something on screen, for the model fallback. */
export const pointsAtScreen = (said: string): boolean =>
  /\b(that|this|it|those|them|these|one|ones|the \w+ one)\b/i.test(said) &&
  said.split(/\s+/).length <= 14;
