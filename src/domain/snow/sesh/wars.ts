import type { SnowDay } from "../day";
import {
  EXPLORE,
  ROOKIE,
  correct,
  entriesOf,
  groupResults,
  raceBoards,
  seshDays,
  seshStandings,
  type SeshMode,
} from "./crew";

/**
 * **The seven Wars.** Sesh Wars is one competition with seven ways of caring
 * about it. A War is a lens over the modes in `crew.ts`: it groups them, gives
 * them a name and a table of their own, and does not store anything. Park Wars
 * is the original terrain-park competition and keeps its own page.
 */
export const WAR_IDS = [
  "park",
  "race",
  "style",
  "crew",
  "mountain",
  "rookie",
  "apres",
] as const;
export type WarId = (typeof WAR_IDS)[number];

export interface War {
  readonly id: WarId;
  readonly emoji: string;
  readonly title: string;
  readonly tagline: string;
  /** Modes that count toward this War's table, in the order they're shown. */
  readonly modes: readonly SeshMode[];
  /** A War that lives on its own page instead of the crew's tab. */
  readonly door?: string;
}

export const WARS: readonly War[] = [
  {
    id: "park",
    emoji: "🛹",
    title: "Park Wars",
    tagline: "The original: terrain-park clips, reactions, rider vs rider.",
    modes: [],
    door: "/snow/sesh-wars",
  },
  {
    id: "race",
    emoji: "🏁",
    title: "Race Wars",
    tagline:
      "Official times from a resort-run race course, ranked in your skill division.",
    modes: ["race"],
  },
  {
    id: "style",
    emoji: "😎",
    title: "Style Wars",
    tagline:
      "Swag, stance, flat-ground tricks and the best outfit. Style wins.",
    modes: ["style", "outfit"],
  },
  {
    id: "crew",
    emoji: "🤝",
    title: "Crew Wars",
    tagline: "Funny videos, bingo and the challenges you write yourselves.",
    modes: ["video", "bingo", "custom"],
  },
  {
    id: "mountain",
    emoji: "⛰️",
    title: "Mountain Wars",
    tagline: "Photos, exploring, mystery landmarks, vertical and trivia.",
    modes: ["photo", "explore", "landmark", "vertical", "trivia"],
  },
  {
    id: "rookie",
    emoji: "🌱",
    title: "Rookie Wars",
    tagline: "Firsts and next steps, scored in a division of your own.",
    modes: ["rookie"],
  },
  {
    id: "apres",
    emoji: "🍫",
    title: "Après Wars",
    tagline: "Hot drinks, lodge seats and the story of the day.",
    modes: ["apres"],
  },
];

export const warById = (id: string): War | undefined =>
  WARS.find((w) => w.id === id);

/** Which War a mode counts toward. Every mode belongs to exactly one. */
export const warOf = (mode: SeshMode): WarId =>
  WARS.find((w) => w.modes.includes(mode))?.id ?? "mountain";

/** A War's own table: only its modes score. */
export const warStandings = (
  day: SnowDay,
  war: War,
  d?: string,
  division: {
    tier?: "rookie" | "intermediate" | "advanced";
    discipline?: "ski" | "snowboard";
  } = {},
) => seshStandings(day, d, { ...division, modes: war.modes });

// ---------------------------------------------------------------- trophies

export interface Trophy {
  readonly id: string;
  readonly emoji: string;
  readonly title: string;
  /** Why they have it, in a line the crew can read out. */
  readonly why: string;
  readonly personId: string;
}

/**
 * Bragging rights, derived. A trophy is always for taking part well (a win, a
 * full list, a podium) and never for speed outside a sanctioned race, risk or
 * volume of riding.
 */
export function trophiesOf(day: SnowDay): Trophy[] {
  const out: Trophy[] = [];
  const entries = entriesOf(day);
  const results = groupResults(day);
  const winsIn = (modes: readonly SeshMode[]) =>
    results.flatMap((r) =>
      modes.includes(r.mode) ? r.winners.map((w) => w.personId) : [],
    );
  const give = (ids: readonly string[], t: Omit<Trophy, "personId">): void => {
    for (const personId of new Set(ids)) out.push({ ...t, personId });
  };
  give(winsIn(["style", "outfit"]), {
    id: "style-champ",
    emoji: "😎",
    title: "Style champion",
    why: "Won a Style Wars vote",
  });
  give(winsIn(["video"]), {
    id: "comedian",
    emoji: "🎬",
    title: "Crew comedian",
    why: "Won the funniest-video vote",
  });
  give(winsIn(["photo", "landmark"]), {
    id: "eagle-eye",
    emoji: "📸",
    title: "Eagle eye",
    why: "Won a photo or landmark vote",
  });
  give(winsIn(["apres"]), {
    id: "apres-champ",
    emoji: "🍫",
    title: "Après champion",
    why: "Won an Après Wars vote",
  });
  give(winsIn(["custom"]), {
    id: "crew-pick",
    emoji: "✏️",
    title: "Crew pick",
    why: "Won a challenge the crew wrote",
  });
  for (const b of raceBoards(day))
    if (b.rows.length >= 2)
      give(
        b.rows.filter((r) => r.rank === 1).map((r) => r.person.id),
        {
          id: "race-winner",
          emoji: "🏁",
          title: "Division race winner",
          why: `Fastest official time in ${b.tier} on ${b.course}`,
        },
      );
  for (const p of day.people) {
    const mine = entries.filter((e) => e.personId === p.id);
    for (const d of seshDays(day)) {
      const ex = new Set(
        mine
          .filter((e) => e.d === d && e.mode === "explore")
          .map((e) => e.challengeId),
      );
      if (EXPLORE.every((t) => ex.has(t.id)))
        give([p.id], {
          id: "explorer",
          emoji: "🧭",
          title: "Mountain explorer",
          why: "Ticked every corner of the exploration list in a day",
        });
      const right = mine.filter(
        (e) => e.d === d && e.mode === "trivia" && correct(e),
      ).length;
      if (right >= 5)
        give([p.id], {
          id: "trivia-brain",
          emoji: "🎡",
          title: "Chairlift brain",
          why: "Five trivia answers right in one day",
        });
    }
    const steps = new Set(
      mine.filter((e) => e.mode === "rookie").map((e) => e.challengeId),
    );
    if (ROOKIE.every((t) => steps.has(t.id)))
      give([p.id], {
        id: "graduate",
        emoji: "🎓",
        title: "Rookie graduate",
        why: "Finished the whole progression list",
      });
    else if (steps.size >= 3)
      give([p.id], {
        id: "rising",
        emoji: "🌱",
        title: "Rising rookie",
        why: `${steps.size} firsts ticked`,
      });
  }
  // Crowd favourite: the most votes received across the sesh (min 3).
  const received = new Map<string, number>();
  for (const r of results)
    for (const row of r.entries)
      received.set(
        row.entry.personId,
        (received.get(row.entry.personId) ?? 0) + row.votes,
      );
  const top = Math.max(0, ...received.values());
  if (top >= 3)
    give(
      [...received].filter(([, v]) => v === top).map(([k]) => k),
      {
        id: "crowd",
        emoji: "📣",
        title: "Crowd favourite",
        why: `${top} votes from the crew`,
      },
    );
  return out;
}

// -------------------------------------------------------- personal records

export interface PersonalRecords {
  readonly daysPlayed: number;
  readonly entries: number;
  readonly bestVerticalM: number | null;
  readonly bestDayPoints: number;
  readonly wins: number;
  /** Best official time per course, in hundredths. */
  readonly raceBests: readonly { course: string; cs: number }[];
  readonly firsts: number;
}

/** A person's own bests across the whole sesh: a rival to beat is yourself. */
export function recordsOf(day: SnowDay, personId: string): PersonalRecords {
  const mine = entriesOf(day).filter((e) => e.personId === personId);
  const verticals = mine
    .filter((e) => e.mode === "vertical" && e.n !== undefined)
    .map((e) => e.n as number);
  const best = new Map<string, number>();
  for (const e of mine)
    if (e.mode === "race" && e.n !== undefined)
      best.set(
        e.text ?? e.challengeId,
        Math.min(best.get(e.text ?? e.challengeId) ?? Infinity, e.n),
      );
  return {
    daysPlayed: new Set(mine.map((e) => e.d)).size,
    entries: mine.length,
    bestVerticalM: verticals.length ? Math.max(...verticals) : null,
    bestDayPoints: Math.max(
      0,
      ...seshDays(day).map(
        (d) =>
          seshStandings(day, d).find((s) => s.person.id === personId)?.points ??
          0,
      ),
    ),
    wins: seshStandings(day).find((s) => s.person.id === personId)?.wins ?? 0,
    raceBests: [...best].map(([course, cs]) => ({ course, cs })),
    firsts: new Set(
      mine.filter((e) => e.mode === "rookie").map((e) => e.challengeId),
    ).size,
  };
}

// --------------------------------------------------------- resort events

/**
 * A resort-sponsored event: a mountain says "this week, Style Wars on our
 * hill" and the crew's tab shows the card. The list is the resort's to
 * provide; nothing is invented here, so it ships empty and a resort (or its
 * Atlas record) fills it in.
 */
export interface ResortEvent {
  readonly id: string;
  /** The Snow Day mountain id (`domain/snow/mountains.ts`). */
  readonly mountainId: string;
  readonly war: WarId;
  readonly title: string;
  readonly blurb: string;
  /** Inclusive `YYYY-MM-DD`. */
  readonly from: string;
  readonly to: string;
  /** Where the resort published it. A card without a source never shows. */
  readonly source: string;
}

export const RESORT_EVENTS: readonly ResortEvent[] = [];

export function activeEvents(
  d: string,
  mountainId?: string,
  events: readonly ResortEvent[] = RESORT_EVENTS,
): ResortEvent[] {
  return events.filter(
    (e) =>
      !!e.source &&
      e.from <= d &&
      d <= e.to &&
      (!mountainId || e.mountainId === mountainId),
  );
}
