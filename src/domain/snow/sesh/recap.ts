import type { SnowDay } from "../day";
import {
  MODES,
  TRIVIA,
  bingoCard,
  bingoScore,
  entriesOf,
  groupResults,
  seshDays,
  seshStandings,
  titleOf,
  type GroupResult,
  type SeshEntry,
  type SeshMode,
} from "./crew";

/**
 * **The shared recap of a crew sesh**: only what the crew did. A day nobody
 * played has no recap (never padded), and no line mentions speed, because
 * nothing in a sesh measures it.
 */
export interface SeshRecap {
  readonly days: readonly string[];
  readonly standings: ReturnType<typeof seshStandings>;
  /** Voted groups that produced a winner, oldest first. */
  readonly winners: readonly {
    readonly d: string;
    readonly mode: SeshMode;
    readonly title: string;
    readonly entries: readonly SeshEntry[];
    readonly votes: number;
  }[];
  readonly bingo: readonly { name: string; squares: number; lines: number }[];
  readonly trivia: readonly { name: string; right: number; tried: number }[];
  readonly entries: number;
  readonly photos: readonly SeshEntry[];
  readonly empty: boolean;
}

export function seshRecap(day: SnowDay): SeshRecap {
  const entries = entriesOf(day);
  const winners = groupResults(day).flatMap((r: GroupResult) =>
    r.winners.length
      ? [
          {
            d: r.d,
            mode: r.mode,
            title: `${MODES[r.mode].title}: ${titleOf(day, r)}`,
            entries: r.winners,
            votes: r.entries.find((x) => x.entry.id === r.winners[0]!.id)!
              .votes,
          },
        ]
      : [],
  );
  const card = bingoCard(day.id);
  const bingo = day.people.flatMap((p) => {
    const ticked = new Set(
      entries
        .filter((e) => e.personId === p.id && e.mode === "bingo")
        .map((e) => e.challengeId),
    );
    const b = bingoScore(card, ticked);
    return b.squares > 0
      ? [{ name: p.name, squares: b.squares, lines: b.lines }]
      : [];
  });
  const trivia = day.people.flatMap((p) => {
    const mine = entries.filter(
      (e) => e.personId === p.id && e.mode === "trivia",
    );
    return mine.length
      ? [
          {
            name: p.name,
            tried: mine.length,
            right: mine.filter((e) => isRight(e)).length,
          },
        ]
      : [];
  });
  return {
    days: seshDays(day),
    standings: seshStandings(day),
    winners,
    bingo,
    trivia,
    entries: entries.length,
    photos: entries.filter((e) => e.photoId),
    empty: entries.length === 0,
  };
}

function isRight(e: SeshEntry): boolean {
  return TRIVIA.find((q) => q.id === e.challengeId)?.answer === e.pick;
}

/** A few plain lines for the share text. */
export function seshRecapLines(day: SnowDay): string[] {
  const r = seshRecap(day);
  if (r.empty) return [];
  const name = (id: string) =>
    day.people.find((p) => p.id === id)?.name ?? "Someone";
  const lines = ["", "⚔️ Sesh Wars"];
  r.standings
    .filter((s) => s.points > 0)
    .slice(0, 5)
    .forEach((s) => lines.push(`${s.rank}. ${s.person.name} — ${s.points}`));
  r.winners.forEach((w) =>
    lines.push(
      `🏆 ${w.title} — ${w.entries.map((e) => name(e.personId)).join(" & ")}`,
    ),
  );
  return lines;
}
