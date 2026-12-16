import { CHALLENGES, type Challenge } from "@/domain/snow/challenges";
import type { Topic } from "@/domain/snow/day";
import { snowMomentAt, type SnowMoment } from "@/domain/snow/moment";
import { addDays, weekendDays } from "./filters";
import { seriesKey } from "./series";
import type { Stop, StopType } from "./stops";

/**
 * **SilverStar's front page, read from the village guide's own stops** (M1891).
 *
 * "First chair. Last call. Everything in between." The front page answers
 * *what is the mountain doing now, and what is worth doing with the crew* — from
 * the same Atlas stops the village guide reads (`villageStops`), so there is one
 * SilverStar, not a second catalogue. Nothing here invents a fact: a time is the
 * publisher's, a date is Atlas's, and what is picked is said to be a pick.
 *
 * The page's moment is Passport's reading of the clock, not of the resort: it
 * changes what leads (snow first in the morning, après at four, tonight after
 * dark). It never says a lift is open.
 */

/** "Night Skiing (Friday, December 18)" → "Night Skiing": a series' own name. */
export const seriesTitle = (title: string): string =>
  title.replace(/\s*\([^)]*\)\s*$/, "").trim() || title;

/** What the page leads with, by the resort's clock. */
export type Moment = SnowMoment;

/**
 * Minutes after local midnight → the moment it is on the mountain. The table
 * is Snow's (`SNOW_DAY`), read by the shared `momentFrom`, so the mountain and
 * Snow's front door never disagree about what time of day it is.
 */
export const momentAt = (min: number): Moment => snowMomentAt(min);

export const MOMENT: Record<
  Moment,
  { readonly kicker: string; readonly title: string; readonly line: string }
> = {
  "first-chair": {
    kicker: "First chair",
    title: "Wake the crew.",
    line: "Check the snow, find the cameras, pick a meeting spot. The rest of the day can wait until after the first run.",
  },
  "on-the-hill": {
    kicker: "Everything in between",
    title: "Go shred.",
    line: "Today's crew challenge, where to eat when the legs give out, and what's on in the village later.",
  },
  "last-call": {
    kicker: "Last call",
    title: "Après o'clock.",
    line: "Boots off, stories on. Where the village goes when the lifts stop, and what's on tonight.",
  },
  tonight: {
    kicker: "After dark",
    title: "Tonight on the mountain.",
    line: "What Atlas has on the calendar tonight, and the next good night out if it's quiet.",
  },
};

/** One card on the front page: a stop, and how many more dates its series has. */
export interface Happening {
  readonly stop: Stop;
  /** Later dates of the same series Atlas lists (Night Skiing every Friday). */
  readonly more: number;
}

const TONIGHT_FROM = 17 * 60;

/** A stop's dated day, if Atlas dated it. */
const day = (s: Stop): string | undefined => s.when.day;

/**
 * Collapse a list of dated stops so each series shows once, at its first
 * session in the list, carrying how many later sessions Atlas lists.
 */
export function collapse(
  stops: readonly Stop[],
  allDated: readonly Stop[],
): Happening[] {
  const seen = new Set<string>();
  const out: Happening[] = [];
  for (const s of stops) {
    const k = seriesKey(s.title);
    if (seen.has(k)) continue;
    seen.add(k);
    const first = day(s)!;
    const more = allDated.filter(
      (x) => seriesKey(x.title) === k && day(x)! > first,
    ).length;
    out.push({ stop: s, more });
  }
  return out;
}

const byWhen = (a: Stop, b: Stop): number =>
  day(a)!.localeCompare(day(b)!) ||
  (a.when.startMin ?? 24 * 60) - (b.when.startMin ?? 24 * 60) ||
  // Pictured first within one time, so the row opens on a photograph.
  Number(!a.picture) - Number(!b.picture);

export interface Calendar {
  /** Dated for today, any time (what's on today). */
  readonly today: readonly Happening[];
  /** Today, with a stated start or end at or after 5 p.m. */
  readonly tonight: readonly Happening[];
  /** When tonight has nothing: the next evening Atlas dates something. */
  readonly nextNight?: Happening;
  /** The rest of this weekend (not today). */
  readonly weekend: readonly Happening[];
  /** The next two weeks after that, each series once. */
  readonly soon: readonly Happening[];
}

/** What is on, from Atlas's dated stops, each series shown once per row. */
export function calendar(stops: readonly Stop[], today: string): Calendar {
  const dated = stops.filter((s) => day(s) && day(s)! >= today).sort(byWhen);
  const onToday = dated.filter((s) => day(s) === today);
  const evening = (s: Stop) =>
    (s.when.startMin !== undefined && s.when.startMin >= TONIGHT_FROM) ||
    (s.when.endMin !== undefined && s.when.endMin > TONIGHT_FROM + 60);
  const tonight = collapse(onToday.filter(evening), dated);
  const weekend = new Set(weekendDays(today).filter((d) => d !== today));
  const weekendRow = collapse(
    dated.filter((s) => weekend.has(day(s)!)),
    dated,
  );
  const shown = new Set(
    [...weekendRow, ...collapse(onToday, dated)].map((h) =>
      seriesKey(h.stop.title),
    ),
  );
  const horizon = addDays(today, 14);
  const soon = collapse(
    dated.filter(
      (s) =>
        day(s)! > today &&
        day(s)! <= horizon &&
        !weekend.has(day(s)!) &&
        !shown.has(seriesKey(s.title)),
    ),
    dated,
  ).slice(0, 12);
  const next = tonight.length
    ? undefined
    : dated.find((s) => day(s)! > today && evening(s));
  return {
    today: collapse(onToday, dated),
    tonight,
    ...(next ? { nextNight: collapse([next], dated)[0] } : {}),
    weekend: weekendRow,
    soon,
  };
}

const pictured = (a: Stop, b: Stop): number =>
  Number(!a.picture) - Number(!b.picture) || a.km - b.km;

/** Restaurants, cafés and pubs that are there every day (not dated dinners). */
export function eatAndApres(stops: readonly Stop[]): Stop[] {
  return stops
    .filter(
      (s) =>
        s.nature === "venue" && (s.type === "dining" || s.type === "drinks"),
    )
    .sort(
      (a, b) =>
        // Pubs lead: this is the après row as much as the lunch row.
        Number(a.type !== "drinks") - Number(b.type !== "drinks") ||
        pictured(a, b),
    );
}

const GEM_TYPES: ReadonlySet<StopType> = new Set([
  "snowshoe",
  "art",
  "spa",
  "skating",
  "tubing",
  "mountain",
  "shop",
]);

/** A small, stable hash, so the day's pick is the same for everyone today. */
const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/**
 * **Hidden gems: the village beyond the lifts and the pubs.** Venues Atlas
 * holds for snowshoeing, skating, tubing, art, a spa, a hut or a shop, a
 * different handful each day. A pick, said to be one; never a ranking.
 */
export function hiddenGems(
  stops: readonly Stop[],
  today: string,
  n = 6,
): Stop[] {
  return stops
    .filter((s) => s.nature === "venue" && GEM_TYPES.has(s.type))
    .filter((s) => s.description.trim().length > 0)
    .sort(
      (a, b) =>
        Number(!a.picture) - Number(!b.picture) ||
        hash(today + a.id) - hash(today + b.id),
    )
    .slice(0, n);
}

/** Passport's suggestion for two, from the guide's own `dateNight` reading. */
export function dateNightIdeas(
  stops: readonly Stop[],
  today: string,
  n = 3,
): Stop[] {
  const upcoming = (s: Stop) => !day(s) || day(s)! >= today;
  const seen = new Set<string>();
  return stops
    .filter((s) => s.dateNight && upcoming(s))
    .sort(
      (a, b) =>
        Number(!a.picture) - Number(!b.picture) ||
        (day(a) ?? "9").localeCompare(day(b) ?? "9"),
    )
    .filter((s) => {
      const k = seriesKey(s.title);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

/** Pubs Atlas holds in the village: where a crew could ask about the game. */
export const pubs = (stops: readonly Stop[]): Stop[] =>
  stops.filter((s) => s.nature === "venue" && s.type === "drinks");

/** Everyone-level challenges only: the front page does not know who is riding. */
const OPEN: readonly Challenge[] = CHALLENGES.filter(
  (c) => !c.minAbility || c.minAbility === "beginner",
);

const dayNumber = (d: string): number =>
  Math.floor(Date.parse(`${d}T12:00:00Z`) / 86_400_000);

/** Today's crew challenge: one from Snow Day's own safe catalogue, by date. */
export function challengeOfDay(today: string): Challenge {
  return OPEN[dayNumber(today) % OPEN.length]!;
}

/**
 * This week's challenge: a different category from today's when there is
 * one, changing on Mondays. Same catalogue, same safety line.
 */
export function challengeOfWeek(today: string): Challenge {
  const daily = challengeOfDay(today);
  // Monday-anchored week number (1970-01-05 was a Monday).
  const week = Math.floor((dayNumber(today) - 4) / 7);
  const pool = OPEN.filter((c) => c.category !== daily.category);
  const from = pool.length ? pool : OPEN;
  return from[(week * 7 + 3) % from.length]!;
}

/**
 * **Mountain Pulse: questions worth asking the mountain.** Prompts, not polls:
 * no votes and nothing implied about what anyone thinks. Asking one opens
 * People's Pulse with the words filled in, still the asker's to change.
 */
export const mountainQuestions = (name: string): readonly string[] => [
  "Powder day: first chair or sleep in?",
  "Is night skiing better than day skiing?",
  `Best après spot at ${name}?`,
  "Skiers or snowboarders: who has more fun?",
  "Is a bluebird day better than a powder day?",
  "Hot chocolate or apple cider after the last run?",
];

export const MOUNTAIN_QUESTIONS: readonly string[] =
  mountainQuestions("SilverStar");

/** The People's Pulse create page, with a question filled in. */
export const pulseHref = (q: string): string =>
  `/labs/pulse/new?q=${encodeURIComponent(q)}`;

/**
 * **The Sesh Wars door points itself** (M1898). While the competition's tables
 * are not in the database the door opens the SilverStar demo and says so; the
 * moment they are, it opens the real competition and the demo becomes the
 * second link. Nobody edits this page when the migration is applied.
 */
export interface SeshDoor {
  readonly href: string;
  readonly cta: string;
  readonly line: string;
  readonly other: { readonly href: string; readonly label: string };
}

export const SESH_DEMO = "/snow/sesh-wars/demo/m/silverstar";
export const SESH_REAL = "/snow/sesh-wars";

/**
 * One Sesh Wars, every mountain (M1965): the door opens the shared
 * competition at this mountain's page (`/m/<id>`), never a copy of it.
 */
export function seshDoor(
  live: boolean,
  mountainId = "silverstar",
  name = "SilverStar",
): SeshDoor {
  const demo = `/snow/sesh-wars/demo/m/${mountainId}`;
  const real =
    mountainId === "silverstar" ? SESH_REAL : `${SESH_REAL}/m/${mountainId}`;
  return live
    ? {
        href: real,
        cta: "Enter Sesh Wars",
        line: "The park competition is open. Post a clip on a park feature, answer a challenge, and let the mountain vote its champions.",
        other: { href: demo, label: `Try the ${name} demo first` },
      }
    : {
        href: demo,
        cta: `Play the ${name} demo`,
        line: `The park competition. The real one opens when it's switched on; the ${name} demo is fully playable on your phone now, with fictional riders.`,
        other: { href: SESH_REAL, label: "The real Sesh Wars" },
      };
}

/** How many chosen cards a crew day starts with, at most. */
export const CREW_SEED_MAX = 6;

/** One chosen card, as an option on a crew's snow day. */
export interface CrewSeed {
  readonly id: string;
  readonly topic: Topic;
  readonly label: string;
}

/** Which of the crew's decisions a kind of stop belongs to. */
const seedTopic = (t: StopType): Topic =>
  t === "dining"
    ? "meals"
    : t === "drinks" || t === "music"
      ? "apres"
      : "activity";

/**
 * **Chosen cards, as the first options of a crew day** (M1898). Each id is
 * looked up in the village's own Atlas stops — an id Atlas does not hold on
 * the mountain is dropped, never trusted from the link — and goes on the list
 * the crew votes on under meals, après or activities, in Atlas's own name for
 * it. An option, not a decision: the crew still chooses.
 */
export function crewSeeds(
  stops: readonly Stop[],
  ids: readonly string[],
): CrewSeed[] {
  const byId = new Map(stops.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const out: CrewSeed[] = [];
  for (const id of ids) {
    const s = byId.get(id);
    if (!s) continue;
    const topic = seedTopic(s.type);
    const label = seriesTitle(s.title).slice(0, 80);
    const key = `${topic}:${label.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: s.id, topic, label });
    if (out.length >= CREW_SEED_MAX) break;
  }
  return out;
}

/** The crew-day link for a mountain day that already has cards in it. */
export const crewDayHref = (
  ids: readonly string[],
  mountainId = "silverstar",
): string => {
  const base = `/snow/new?mountain=${encodeURIComponent(mountainId)}`;
  const picked = ids.slice(0, CREW_SEED_MAX);
  return picked.length
    ? `${base}&with=${picked.map(encodeURIComponent).join(",")}`
    : base;
};
