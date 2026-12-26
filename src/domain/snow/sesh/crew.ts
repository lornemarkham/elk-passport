import { checkCaption, type Check } from "./safety";
import { checkChallengeText, challengeById } from "../challenges";
import type { Person, SnowDay } from "../day";
import type { Ability } from "../ability";

/**
 * **Sesh Wars: the whole mountain.**
 *
 * Sesh Wars began as a park competition. This is the same competition for
 * everybody else on the hill: a crew of skiers, boarders, families and
 * non-skiers who want a friendly day-long contest with photos, a few
 * laughs and a recap. It lives on a Snow Day (members, invite link, photos,
 * crew chat already exist there), not in a second app, and it is a pure
 * function of what the crew recorded: nothing here stores a score.
 *
 * ## What it will not reward
 *
 * Speed, racing, risk and terrain nobody has cleared. There is no timer, no
 * speed field, no "fastest", and the text rules (`checkSeshText`) turn those
 * words away. A timed run belongs on a sanctioned, resort-run race course
 * (`SPEED_RULE`), where the resort has set it up; this product does not time
 * anything on a public run. Vertical is the only number a person reports, it
 * is capped (`VERTICAL_CAP_M`) and it pays a small, flat amount: a tired
 * person on the last run is the failure mode, not the goal.
 */

export const SESH_MODES = [
  "video",
  "photo",
  "vertical",
  "explore",
  "outfit",
  "trivia",
  "bingo",
  "landmark",
  "apres",
  "custom",
  "style",
  "rookie",
  "race",
] as const;
export type SeshMode = (typeof SESH_MODES)[number];

/** How a person answers. */
export type EntryKind = "photo" | "video" | "text" | "count" | "tick" | "pick";

export interface ModeInfo {
  readonly id: SeshMode;
  readonly emoji: string;
  readonly title: string;
  readonly blurb: string;
  /** Ways to enter. The first is the default. */
  readonly kinds: readonly EntryKind[];
  /** The crew votes on entries (one pick per person per day). */
  readonly voted: boolean;
  /** Fine for somebody who is not skiing or riding today. */
  readonly nonSkier: boolean;
  readonly safety: string;
}

export const MODES: Readonly<Record<SeshMode, ModeInfo>> = {
  video: {
    id: "video",
    emoji: "🎬",
    title: "Funniest video",
    blurb: "Lift-line dances, lodge chaos, a snowman with opinions.",
    kinds: ["video", "photo"],
    voted: true,
    nonSkier: true,
    safety:
      "Film from a safe stop, never while riding a run. Nobody hurt, nobody dared, nobody filmed without a yes.",
  },
  photo: {
    id: "photo",
    emoji: "📸",
    title: "Best mountain photo",
    blurb: "Views, frost, light. The crew picks the winner.",
    kinds: ["photo"],
    voted: true,
    nonSkier: true,
    safety: "Stop at the side, clear of traffic, to take it.",
  },
  vertical: {
    id: "vertical",
    emoji: "⛰️",
    title: "Most vertical",
    blurb:
      "Your day's vertical from the resort app or your watch. Capped, and it pays the same flat points for everyone who joins in.",
    kinds: ["count"],
    voted: false,
    nonSkier: false,
    safety:
      "Tired legs get hurt. Stop when you're done: nothing above 3,000 m scores, and pace is never measured.",
  },
  explore: {
    id: "explore",
    emoji: "🧭",
    title: "Mountain exploration",
    blurb: "Tick off new corners of the mountain, at your own level.",
    kinds: ["tick"],
    voted: false,
    nonSkier: true,
    safety:
      "Only open, marked terrain at your own level. If it looks harder than the sign, take the other way.",
  },
  outfit: {
    id: "outfit",
    emoji: "🧣",
    title: "Best outfit",
    blurb: "Matching crew, retro layers, one very loud toque.",
    kinds: ["photo"],
    voted: true,
    nonSkier: true,
    safety: "Helmet on and visible. A costume never replaces gear.",
  },
  trivia: {
    id: "trivia",
    emoji: "🎡",
    title: "Chairlift trivia",
    blurb: "Five questions for the ride up. Nobody is out for trying.",
    kinds: ["pick"],
    voted: false,
    nonSkier: true,
    safety: "Phone away at the top and when the bar is up.",
  },
  bingo: {
    id: "bingo",
    emoji: "🔲",
    title: "Mountain bingo",
    blurb: "One shared card. Tick what you spot; a line or the card pays.",
    kinds: ["tick"],
    voted: false,
    nonSkier: true,
    safety: "Look up from the phone while moving. Spot things from a stop.",
  },
  landmark: {
    id: "landmark",
    emoji: "🗺️",
    title: "Mystery landmarks",
    blurb: "Find the thing from the clue and photograph it. No GPS needed.",
    kinds: ["photo"],
    voted: true,
    nonSkier: true,
    safety:
      "Public places only, from a safe stop. Never somewhere closed or off the marked mountain.",
  },
  apres: {
    id: "apres",
    emoji: "🍫",
    title: "Après challenges",
    blurb: "Best hot drink, best lodge seat, best story of the day.",
    kinds: ["photo", "text"],
    voted: true,
    nonSkier: true,
    safety: "Anyone driving, or heading back out, stays alcohol-free.",
  },
  custom: {
    id: "custom",
    emoji: "✏️",
    title: "Crew challenges",
    blurb: "Write your own. We turn away anything that pays for speed or risk.",
    kinds: ["photo", "text"],
    voted: true,
    nonSkier: true,
    safety: "Same rules as every challenge: your level, the hill's rules.",
  },
  style: {
    id: "style",
    emoji: "😎",
    title: "Style & swag",
    blurb:
      "Stance, swag, the best trick you can do standing still. The crew picks the winner on style, never on risk.",
    kinds: ["photo", "video"],
    voted: true,
    nonSkier: true,
    safety:
      "Shoot from a stop, clear of traffic. Park tricks only in the park, on features at your level, with a helmet and the park's rules.",
  },
  rookie: {
    id: "rookie",
    emoji: "🌱",
    title: "Rookie progression",
    blurb:
      "First times and next steps. Everyone ticks their own list, and a first is worth the same to a beginner as a hero.",
    kinds: ["tick"],
    voted: false,
    nonSkier: false,
    safety:
      "Only at your own level, with a lesson if you want one. Nobody is ever hurried onto a harder run.",
  },
  race: {
    id: "race",
    emoji: "🏁",
    title: "Sanctioned race",
    blurb:
      "For a resort-run, timed race course only. Enter the official time from the timing slip; the crew table ranks it by division.",
    kinds: ["count"],
    voted: false,
    nonSkier: false,
    safety:
      "Race only on a designated, resort-run course with its own timing and rules. This app never times you, and a time from a public run is never accepted.",
  },
};

export const SPEED_RULE =
  "Sesh Wars never times or ranks speed on a public run. Racing belongs on a sanctioned, resort-run course with its own timing and rules.";

export const VERTICAL_CAP_M = 3000;

/** A prompt inside a mode. */
export interface Prompt {
  readonly id: string;
  readonly mode: SeshMode;
  readonly title: string;
  readonly detail?: string;
}

export const PROMPTS: readonly Prompt[] = [
  {
    id: "video:lift",
    mode: "video",
    title: "Chairlift singalong",
    detail: "A verse, a dance, a group bit: seated, bar down.",
  },
  {
    id: "video:lodge",
    mode: "video",
    title: "Lodge chaos, harmlessly",
    detail: "Spilled marshmallows, a boot dance, a hat in the wrong place.",
  },
  {
    id: "video:snowfolk",
    mode: "video",
    title: "A snowperson with a story",
    detail: "Build one at the base and introduce it.",
  },
  { id: "photo:view", mode: "photo", title: "Best view" },
  { id: "photo:frost", mode: "photo", title: "Frostiest face in the crew" },
  {
    id: "photo:light",
    mode: "photo",
    title: "Best light",
    detail: "Morning sun, last-chair glow, falling snow.",
  },
  {
    id: "outfit:crew",
    mode: "outfit",
    title: "Best crew look",
    detail: "Matching, themed, or gloriously mismatched.",
  },
  { id: "outfit:toque", mode: "outfit", title: "Loudest toque" },
  { id: "outfit:retro", mode: "outfit", title: "Best retro layer" },
  {
    id: "landmark:board",
    mode: "landmark",
    title: "The trail map board",
    detail: "Photograph the whole crew in front of a trail map.",
  },
  {
    id: "landmark:sign",
    mode: "landmark",
    title: "A lift with its name on it",
    detail: "The name sign of a lift or a lodge. Find one and show it.",
  },
  {
    id: "landmark:closeup",
    mode: "landmark",
    title: "Mystery close-up",
    detail:
      "Post a tight shot of something on the mountain. The crew guesses where it is; answer with a photo from the spot.",
  },
  {
    id: "style:swag",
    mode: "style",
    title: "Best swag",
    detail: "The look: colour, layers, accessories. Photo from a stop.",
  },
  {
    id: "style:stance",
    mode: "style",
    title: "Best stance",
    detail: "Your best posed pose at the top of a run, or in the lift line.",
  },
  {
    id: "style:flatground",
    mode: "style",
    title: "Trick on flat ground",
    detail:
      "A spin on the spot, a lift-line dance, a board flip. Feet on the snow.",
  },
  {
    id: "style:park",
    mode: "style",
    title: "Park line, at your level",
    detail:
      "Only if you ride the park: a feature that matches your level, filmed from a stop by a friend. Style counts, not size.",
  },
  {
    id: "apres:drink",
    mode: "apres",
    title: "Best hot drink",
    detail: "A photo and one line.",
  },
  {
    id: "apres:seat",
    mode: "apres",
    title: "Best seat in the lodge",
    detail: "Window, fireplace or the sunny deck.",
  },
  {
    id: "apres:story",
    mode: "apres",
    title: "Story of the day",
    detail: "One funny moment, in a sentence or two.",
  },
];

export const promptsFor = (mode: SeshMode): Prompt[] =>
  PROMPTS.filter((p) => p.mode === mode);

export interface Tick {
  readonly id: string;
  readonly label: string;
}

/** Explore: places, not feats. Each is a new corner, never a harder one. */
export const EXPLORE: readonly Tick[] = [
  { id: "explore:new-lift", label: "Ride a lift you haven't ridden yet" },
  { id: "explore:new-lodge", label: "Warm up in a lodge you haven't tried" },
  { id: "explore:viewpoint", label: "Find a viewpoint and stop for a minute" },
  { id: "explore:green", label: "Try a new run, marked for your own level" },
  { id: "explore:village", label: "Walk a loop through the village" },
  { id: "explore:sign", label: "Read three trail names out loud to the crew" },
  {
    id: "explore:neighbour",
    label: "Say hello to someone from somewhere else",
  },
  { id: "explore:sunset", label: "Be outside for the last light" },
];

/**
 * Rookie progression: firsts and next steps. Nothing here is harder than the
 * resort's own beginner terrain; "next step" always means your own next step.
 */
export const ROOKIE: readonly Tick[] = [
  { id: "rookie:lift", label: "Ride a chairlift or carpet all the way up" },
  { id: "rookie:turns", label: "Link a few turns on a gentle run" },
  { id: "rookie:stop", label: "Stop where you meant to, three times in a row" },
  { id: "rookie:green", label: "Ride a green run top to bottom" },
  { id: "rookie:lesson", label: "Take a lesson, or ask a pro one question" },
  { id: "rookie:fall", label: "Fall, laugh, get up. Tell the crew" },
  { id: "rookie:blue", label: "Ride a blue run, if the instructor says so" },
  { id: "rookie:teach", label: "Show a friend one thing you've learned" },
];

/** 24 squares; a card is 5×5 with a free centre. Same card for the whole crew. */
export const BINGO_POOL: readonly Tick[] = [
  "A snowperson",
  "Someone in a onesie",
  "A dog in a jacket",
  "A rainbow toque",
  "Frozen eyelashes",
  "Mismatched gloves",
  "A lift-line singalong",
  "Hot chocolate with marshmallows",
  "A very small skier doing great",
  "A grandparent on the hill",
  "A sign you can't quite read",
  "A bluebird sky",
  "Falling snow",
  "A lift chair with a name on it",
  "Someone laughing in the lift line",
  "A crew in matching gear",
  "A trail map held upside down",
  "Steam off a hot tub or a drink",
  "A selfie stick",
  "A fresh groomer line",
  "A kid pulling a sled",
  "A lodge fireplace",
  "A flag in the wind",
  "Somebody's very big mittens",
].map((label, i) => ({ id: `bingo:${i}`, label }));

export const BINGO_SIZE = 5;

/** Deterministic: the same seed (the day's id) gives the same card. */
export function bingoCard(seed: string): (Tick | null)[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const rng = () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
  const pool = [...BINGO_POOL];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const cells: (Tick | null)[] = pool.slice(0, 24);
  cells.splice(12, 0, null);
  return cells;
}

/** Lines of the 5×5 card, by cell index. */
const LINES: readonly (readonly number[])[] = (() => {
  const n = BINGO_SIZE;
  const out: number[][] = [];
  for (let r = 0; r < n; r++)
    out.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++)
    out.push(Array.from({ length: n }, (_, r) => r * n + c));
  out.push(Array.from({ length: n }, (_, i) => i * n + i));
  out.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
  return out;
})();

export interface BingoScore {
  readonly squares: number;
  readonly lines: number;
  readonly full: boolean;
}

export function bingoScore(
  card: readonly (Tick | null)[],
  ticked: ReadonlySet<string>,
): BingoScore {
  const on = card.map((c) => c === null || ticked.has(c.id));
  const lines = LINES.filter((l) => l.every((i) => on[i])).length;
  return {
    squares: card.filter((c) => c && ticked.has(c.id)).length,
    lines,
    full: on.every(Boolean),
  };
}

export interface Question {
  readonly id: string;
  readonly q: string;
  readonly options: readonly [string, string, string, string];
  /** Index of the right option. */
  readonly answer: 0 | 1 | 2 | 3;
  readonly fact: string;
}

/** Facts checked against well-known public record. No resort-specific claims. */
export const TRIVIA: readonly Question[] = [
  {
    id: "trivia:olympics",
    q: "In which year were the first Winter Olympic Games held?",
    options: ["1896", "1924", "1952", "1968"],
    answer: 1,
    fact: "Chamonix, France, 1924.",
  },
  {
    id: "trivia:ski-word",
    q: "The word “ski” comes from an Old Norse word meaning…",
    options: ["Snow glide", "Frozen path", "A split piece of wood", "To slide"],
    answer: 2,
    fact: "Old Norse skíð: a split piece of wood.",
  },
  {
    id: "trivia:snurfer",
    q: "The Snurfer, an early ancestor of the snowboard, was invented in…",
    options: ["1945", "1965", "1985", "2005"],
    answer: 1,
    fact: "Sherman Poppen made the first Snurfer in 1965.",
  },
  {
    id: "trivia:marker",
    q: "On a North American trail map, which symbol marks an intermediate run?",
    options: ["Green circle", "Blue square", "Black diamond", "Yellow star"],
    answer: 1,
    fact: "Green circle easiest, blue square more difficult, black diamond most difficult.",
  },
  {
    id: "trivia:bluebird",
    q: "What do skiers call a clear, blue-sky day?",
    options: ["Bluebird", "Whiteout", "Cornice", "Corduroy"],
    answer: 0,
    fact: "A bluebird day. Often the morning after a storm.",
  },
  {
    id: "trivia:crystal",
    q: "How many sides does a typical snow crystal have?",
    options: ["Four", "Five", "Six", "Eight"],
    answer: 2,
    fact: "Six, from the way water molecules bond as ice.",
  },
  {
    id: "trivia:apres",
    q: "“Après-ski” is French for…",
    options: [
      "After skiing",
      "Beautiful snow",
      "Mountain air",
      "Hot chocolate",
    ],
    answer: 0,
    fact: "Literally “after ski”.",
  },
  {
    id: "trivia:biathlon",
    q: "Which winter sport combines cross-country skiing with rifle shooting?",
    options: ["Skeleton", "Biathlon", "Nordic combined", "Curling"],
    answer: 1,
    fact: "Biathlon.",
  },
  {
    id: "trivia:moguls",
    q: "What are the bumps that build up on a ski run called?",
    options: ["Moguls", "Cornices", "Seracs", "Drifts"],
    answer: 0,
    fact: "Moguls.",
  },
  {
    id: "trivia:right-of-way",
    q: "On a run, who has the right of way?",
    options: [
      "Whoever is faster",
      "The person ahead, downhill of you",
      "The person uphill",
      "Whoever is on skis",
    ],
    answer: 1,
    fact: "The person downhill: it's your job to avoid them.",
  },
  {
    id: "trivia:bar",
    q: "On a chairlift with a safety bar, what do you do once seated?",
    options: [
      "Hold it up for a photo",
      "Lower it, as posted",
      "Stand up",
      "Unclip your boots",
    ],
    answer: 1,
    fact: "Lower the bar, if the chair has one, unless the lift's own sign says otherwise.",
  },
  {
    id: "trivia:province",
    q: "SilverStar and Big White are both in which Canadian province?",
    options: ["Alberta", "Quebec", "British Columbia", "Ontario"],
    answer: 2,
    fact: "British Columbia, in the Okanagan region.",
  },
  {
    id: "trivia:colorado",
    q: "Winter Park Resort is in which US state?",
    options: ["Utah", "Colorado", "Montana", "Vermont"],
    answer: 1,
    fact: "Colorado.",
  },
  {
    id: "trivia:whistler",
    q: "Which Canadian resort town hosted the alpine events of the 2010 Winter Olympics?",
    options: ["Banff", "Whistler", "Lake Louise", "Revelstoke"],
    answer: 1,
    fact: "Whistler, British Columbia.",
  },
  {
    id: "trivia:corduroy",
    q: "What do skiers call the fresh ridged lines a groomer leaves?",
    options: ["Corduroy", "Chowder", "Crud", "Sastrugi"],
    answer: 0,
    fact: "Corduroy.",
  },
];

export const TRIVIA_PER_DAY = 5;

/** Five questions for a given day, the same for the whole crew. */
export function triviaFor(seed: string, d: string): Question[] {
  let h = 2166136261;
  for (const c of `${seed}|${d}`)
    h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const order = TRIVIA.map((q, i) => ({
    q,
    k: Math.imul(h ^ (i * 2654435761), 2246822519) >>> 0,
  }));
  order.sort((a, b) => a.k - b.k);
  return order.slice(0, TRIVIA_PER_DAY).map((o) => o.q);
}

// -------------------------------------------------------------- the rules

export const SESH_POINTS = {
  entry: 5,
  voteReceived: 1,
  voteReceivedCap: 5,
  dayWin: 10,
  triviaRight: 5,
  triviaTry: 1,
  tick: 4,
  tickCap: 8,
  bingoSquare: 1,
  bingoLine: 10,
  bingoFull: 25,
  vertical: 5,
  verticalPer300: 1,
  verticalMax: 10,
  rookieStep: 4,
  rookieCap: 16,
  /** Race placing inside a division on a course, day, and only with 2+ racers. */
  racePodium: [15, 10, 7],
} as const;

/** Official time bounds, in hundredths of a second: 5 s to 30 min. */
export const RACE_MIN_CS = 500;
export const RACE_MAX_CS = 180_000;
export const RACE_COURSE_MAX = 60;

/** A race's `challengeId`: the course name, lower-cased into a slug. */
export const raceCourseId = (name: string): string =>
  `race:${name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50)}`;

export const SESH_LIMITS = {
  entries: 400,
  perPersonPerDay: 30,
  caption: 140,
} as const;

/** Words that mean speed or racing, over and above the shared rules. */
const SPEED =
  /\b(race|racing|raced|speed(ing|y)?|top speed|km\/?h|mph|timed|timing|stopwatch|fastest|quickest|record)\b/i;

/** A caption, answer or clue: the shared Sesh Wars line, plus no speed. */
export function checkSeshText(text: string): Check {
  const t = text.trim();
  if (t.length > SESH_LIMITS.caption)
    return {
      ok: false,
      reason: `Keep it under ${SESH_LIMITS.caption} characters.`,
    };
  const hit = SPEED.exec(t);
  if (hit)
    return {
      ok: false,
      reason: `"${hit[0]}" isn't something the crew sesh scores. ${SPEED_RULE}`,
    };
  return checkCaption(t);
}

/** A crew-written challenge: the stricter Snow Day rule. */
export const checkCrewChallenge = (text: string): Check =>
  checkChallengeText(text);

// --------------------------------------------------------------- the data

export interface SeshEntry {
  readonly id: string;
  readonly mode: SeshMode;
  /** A prompt id, a tick id, a question id, or a custom challenge id. */
  readonly challengeId: string;
  readonly personId: string;
  /** `YYYY-MM-DD` on the phone that made it, so a late sync keeps its day. */
  readonly d: string;
  readonly at: string;
  readonly kind: EntryKind;
  readonly text?: string;
  /** Photo or video still: the id of a photo of the day (see `Photo`). */
  readonly photoId?: string;
  /** Vertical in metres. */
  readonly n?: number;
  /** Trivia: the option picked. */
  readonly pick?: number;
  /** A video entry's clip stays on the phone that filmed it (no storage yet). */
  readonly clip?: boolean;
}

/** One pick per person per voting group per day. */
export interface SeshBallot {
  readonly entryId: string;
  readonly personId: string;
}

export const entriesOf = (day: SnowDay): readonly SeshEntry[] =>
  day.seshEntries ?? [];
export const ballotsOf = (day: SnowDay): readonly SeshBallot[] =>
  day.seshBallots ?? [];

/** Entries that are voted on compete inside a group: a mode, or one custom challenge. */
export const groupOf = (e: Pick<SeshEntry, "mode" | "challengeId">): string =>
  e.mode === "custom" ? `custom:${e.challengeId}` : e.mode;

export const isDate = (s: unknown): s is string =>
  typeof s === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** What an entry is allowed to be, or the sentence saying why not. */
export function checkEntry(day: SnowDay, e: Omit<SeshEntry, "at">): Check {
  const mode = MODES[e.mode];
  if (!mode) return { ok: false, reason: "That isn't a Sesh Wars challenge." };
  if (!day.people.some((p) => p.id === e.personId))
    return { ok: false, reason: "They aren't in this crew." };
  if (!mode.kinds.includes(e.kind))
    return { ok: false, reason: `${mode.title} doesn't take that.` };
  if (!isDate(e.d)) return { ok: false, reason: "That day isn't a date." };
  // A course name may say "race": that is what it is. The shared line (no
  // contact details, no risk talk) still applies.
  const said =
    e.mode === "race"
      ? checkCaption(e.text ?? "")
      : checkSeshText(e.text ?? "");
  if (!said.ok) return said;
  switch (e.mode) {
    case "race": {
      const name = (e.text ?? "").trim();
      if (name.length < 3 || name.length > RACE_COURSE_MAX)
        return {
          ok: false,
          reason: `Name the resort's race course (3 to ${RACE_COURSE_MAX} characters).`,
        };
      if (e.challengeId !== raceCourseId(name) || e.challengeId === "race:")
        return { ok: false, reason: "That course name doesn't match." };
      if (
        !Number.isInteger(e.n) ||
        (e.n as number) < RACE_MIN_CS ||
        (e.n as number) > RACE_MAX_CS
      )
        return {
          ok: false,
          reason:
            "Enter the official time from the course's timing slip, from 5 seconds to 30 minutes.",
        };
      return { ok: true };
    }
    case "rookie":
      return ROOKIE.some((t) => t.id === e.challengeId)
        ? { ok: true }
        : { ok: false, reason: "That isn't on the progression list." };
    case "vertical":
      if (!Number.isInteger(e.n) || (e.n as number) < 0)
        return { ok: false, reason: "Enter your vertical in whole metres." };
      if ((e.n as number) > VERTICAL_CAP_M)
        return {
          ok: false,
          reason: `Nothing above ${VERTICAL_CAP_M} m scores. Check the number, and pace yourself.`,
        };
      return { ok: true };
    case "explore":
      return EXPLORE.some((t) => t.id === e.challengeId)
        ? { ok: true }
        : { ok: false, reason: "That isn't on the exploration list." };
    case "bingo":
      return BINGO_POOL.some((t) => t.id === e.challengeId)
        ? { ok: true }
        : { ok: false, reason: "That isn't a square on the card." };
    case "trivia": {
      const q = TRIVIA.find((t) => t.id === e.challengeId);
      if (!q) return { ok: false, reason: "That isn't a question." };
      if (
        !Number.isInteger(e.pick) ||
        (e.pick as number) < 0 ||
        (e.pick as number) > 3
      )
        return { ok: false, reason: "Pick one of the four." };
      return { ok: true };
    }
    case "custom":
      if (!day.customChallenges.some((c) => c.id === e.challengeId))
        return { ok: false, reason: "That challenge isn't on this day." };
      break;
    default:
      if (!PROMPTS.some((p) => p.id === e.challengeId && p.mode === e.mode))
        return { ok: false, reason: "That prompt isn't on the list." };
  }
  if ((e.kind === "photo" || e.kind === "video") && !e.photoId)
    return { ok: false, reason: "Add the photo first." };
  if (e.kind === "text" && !(e.text ?? "").trim())
    return { ok: false, reason: "Write a line first." };
  return { ok: true };
}

// ------------------------------------------------------------ scoring

export interface SeshStanding {
  readonly person: Person;
  readonly points: number;
  readonly entries: number;
  readonly wins: number;
  readonly rank: number;
}

export interface GroupResult {
  readonly group: string;
  readonly mode: SeshMode;
  readonly challengeId: string;
  readonly d: string;
  readonly entries: readonly { entry: SeshEntry; votes: number }[];
  /** Winners (ties share). Empty until two entered and someone voted. */
  readonly winners: readonly SeshEntry[];
}

// ------------------------------------------------------------- divisions

/** Skill divisions: first-timers and beginners race and compete as Rookies. */
export const TIERS = ["rookie", "intermediate", "advanced"] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_LABEL: Record<Tier, string> = {
  rookie: "Rookie",
  intermediate: "Intermediate",
  advanced: "Advanced",
};
export const tierOf = (a: Ability): Tier =>
  a === "first-timer" || a === "beginner"
    ? "rookie"
    : a === "intermediate"
      ? "intermediate"
      : "advanced";

/** A leaderboard slice. Absent fields mean everyone. */
export interface Division {
  readonly tier?: Tier;
  readonly discipline?: "ski" | "snowboard";
  /** Only these modes count (a war's own table). */
  readonly modes?: readonly SeshMode[];
}

const inDivision = (p: Person, d: Division): boolean =>
  (!d.tier || tierOf(p.ability) === d.tier) &&
  (!d.discipline || p.discipline === d.discipline);

// -------------------------------------------------------------- the races

export interface RaceRow {
  readonly entry: SeshEntry;
  readonly person: Person;
  /** Hundredths of a second, as printed on the course's timing slip. */
  readonly cs: number;
  /** Shared on a tie. */
  readonly rank: number;
}
export interface RaceBoard {
  readonly d: string;
  readonly course: string;
  readonly tier: Tier;
  readonly rows: readonly RaceRow[];
}

/** One board per day, course and skill division, fastest official time first. */
export function raceBoards(day: SnowDay, d?: string): RaceBoard[] {
  const boards = new Map<string, RaceRow[]>();
  for (const entry of entriesOf(day)) {
    if (entry.mode !== "race" || (d && entry.d !== d)) continue;
    const person = day.people.find((p) => p.id === entry.personId);
    if (!person || entry.n === undefined) continue;
    const key = `${entry.d}|${entry.challengeId}|${tierOf(person.ability)}`;
    boards.set(key, [
      ...(boards.get(key) ?? []),
      { entry, person, cs: entry.n, rank: 0 },
    ]);
  }
  return [...boards.entries()]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => a.cs - b.cs);
      const rows = sorted.map((r) => ({
        ...r,
        rank: sorted.findIndex((x) => x.cs === r.cs) + 1,
      }));
      const [bd, , tier] = key.split("|");
      return {
        d: bd!,
        course: list[0]!.entry.text ?? "Course",
        tier: tier as Tier,
        rows,
      };
    })
    .sort(
      (a, b) =>
        a.d.localeCompare(b.d) ||
        a.course.localeCompare(b.course) ||
        TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier),
    );
}

/** `m:ss.cc` or `s.cc`, from hundredths. */
export function formatRaceTime(cs: number): string {
  const m = Math.floor(cs / 6000);
  const rest = cs - m * 6000;
  const s = Math.floor(rest / 100);
  const c = String(rest % 100).padStart(2, "0");
  return m > 0 ? `${m}:${String(s).padStart(2, "0")}.${c}` : `${s}.${c}`;
}

/** Parse what a person types from the slip (`34.56`, `1:02.40`) to hundredths. */
export function parseRaceTime(text: string): number | null {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,2})(?:[.,](\d{1,2}))?\s*$/.exec(text);
  if (!m) return null;
  const mins = m[1] ? Number(m[1]) : 0;
  const secs = Number(m[2]);
  if (m[1] && secs > 59) return null;
  const frac = m[3] ? Number(m[3].padEnd(2, "0")) : 0;
  return mins * 6000 + secs * 100 + frac;
}

/** The days on which anything happened, newest last. */
export function seshDays(day: SnowDay): string[] {
  return [...new Set(entriesOf(day).map((e) => e.d))].sort();
}

export function correct(e: SeshEntry): boolean {
  const q = TRIVIA.find((t) => t.id === e.challengeId);
  return !!q && e.pick === q.answer;
}

/** Voted groups for a day: who won each, derived from the ballots. */
export function groupResults(day: SnowDay, d?: string): GroupResult[] {
  const ballots = ballotsOf(day);
  const live = new Set(entriesOf(day).map((e) => e.id));
  const groups = new Map<string, SeshEntry[]>();
  for (const e of entriesOf(day)) {
    if (!MODES[e.mode].voted || (d && e.d !== d)) continue;
    const key = `${e.d}|${groupOf(e)}`;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()]
    .map(([key, list]) => {
      const rows = list.map((entry) => ({
        entry,
        votes: ballots.filter(
          (b) =>
            b.entryId === entry.id &&
            live.has(b.entryId) &&
            b.personId !== entry.personId,
        ).length,
      }));
      const best = Math.max(0, ...rows.map((r) => r.votes));
      const first = list[0]!;
      return {
        group: key.split("|")[1]!,
        mode: first.mode,
        challengeId: first.challengeId,
        d: first.d,
        entries: rows,
        winners:
          list.length >= 2 && best > 0
            ? rows.filter((r) => r.votes === best).map((r) => r.entry)
            : [],
      };
    })
    .sort((a, b) => a.d.localeCompare(b.d) || a.group.localeCompare(b.group));
}

/**
 * Points for one day (`d`) or the whole sesh. Every source is taking part:
 * the winner's bonus is modest, trivia pays for trying, and the only number
 * a person reports (vertical) is capped and pays a small amount.
 */
export function seshStandings(
  day: SnowDay,
  d?: string,
  division: Division = {},
): SeshStanding[] {
  const modes = division.modes ? new Set<SeshMode>(division.modes) : null;
  const entries = entriesOf(day).filter(
    (e) => (!d || e.d === d) && (!modes || modes.has(e.mode)),
  );
  const results = groupResults(day, d).filter(
    (r) => !modes || modes.has(r.mode),
  );
  const races = modes && !modes.has("race") ? [] : raceBoards(day, d);
  const card = bingoCard(day.id);
  const rows = day.people
    .filter((p) => inDivision(p, division))
    .map((person) => {
      const mine = entries.filter((e) => e.personId === person.id);
      let points = 0;
      let wins = 0;
      // One bingo card per person per day.
      const days = [...new Set(mine.map((e) => e.d))];
      for (const m of mine) {
        switch (m.mode) {
          case "trivia":
            points += correct(m)
              ? SESH_POINTS.triviaRight
              : SESH_POINTS.triviaTry;
            break;
          case "explore":
          case "rookie":
            break;
          case "bingo":
            break;
          case "vertical":
            points +=
              SESH_POINTS.vertical +
              Math.min(
                SESH_POINTS.verticalMax,
                Math.floor(((m.n ?? 0) / 300) * SESH_POINTS.verticalPer300),
              );
            break;
          default:
            points += SESH_POINTS.entry;
        }
      }
      for (const dd of days) {
        const ticks = mine.filter((e) => e.d === dd && e.mode === "explore");
        points += Math.min(
          ticks.length * SESH_POINTS.tick,
          SESH_POINTS.tickCap,
        );
        const steps = mine.filter((e) => e.d === dd && e.mode === "rookie");
        points += Math.min(
          steps.length * SESH_POINTS.rookieStep,
          SESH_POINTS.rookieCap,
        );
        const ticked = new Set(
          mine
            .filter((e) => e.d === dd && e.mode === "bingo")
            .map((e) => e.challengeId),
        );
        const b = bingoScore(card, ticked);
        points +=
          b.squares * SESH_POINTS.bingoSquare +
          b.lines * SESH_POINTS.bingoLine +
          (b.full ? SESH_POINTS.bingoFull : 0);
      }
      // A podium place in your skill division, with at least one other racer.
      for (const b of races) {
        if (b.rows.length < 2) continue;
        const row = b.rows.find((r) => r.person.id === person.id);
        if (row && row.rank <= SESH_POINTS.racePodium.length) {
          points += SESH_POINTS.racePodium[row.rank - 1]!;
          if (row.rank === 1) wins += 1;
        }
      }
      // Votes received, capped per group so a pile-on doesn't run away.
      for (const r of results) {
        for (const row of r.entries) {
          if (row.entry.personId !== person.id) continue;
          points +=
            Math.min(row.votes, SESH_POINTS.voteReceivedCap) *
            SESH_POINTS.voteReceived;
        }
        if (r.winners.some((w) => w.personId === person.id)) {
          points += SESH_POINTS.dayWin;
          wins += 1;
        }
      }
      return { person, points, entries: mine.length, wins };
    });
  const sorted = [...rows].sort(
    (a, b) => b.points - a.points || a.person.name.localeCompare(b.person.name),
  );
  return sorted.map((r) => ({
    ...r,
    rank: sorted.findIndex((x) => x.points === r.points) + 1,
  }));
}

/** The title of a prompt, tick, question or custom challenge. */
export function titleOf(
  day: SnowDay,
  e: Pick<SeshEntry, "mode" | "challengeId">,
): string {
  const p = PROMPTS.find((x) => x.id === e.challengeId);
  if (p) return p.title;
  const t = [...EXPLORE, ...BINGO_POOL].find((x) => x.id === e.challengeId);
  if (t) return t.label;
  const q = TRIVIA.find((x) => x.id === e.challengeId);
  if (q) return q.q;
  return (
    challengeById(e.challengeId, day.customChallenges)?.title ??
    MODES[e.mode]?.title ??
    "Challenge"
  );
}
