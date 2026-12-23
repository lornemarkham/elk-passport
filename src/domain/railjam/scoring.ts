import type {
  Criterion,
  Heat,
  RailEvent,
  Rider,
  ScoreEntry,
  ScoringRule,
} from "./types";

/** Round to one decimal. */
export const r1 = (n: number) => Math.round(n * 10) / 10;

export const validMark = (v: number) =>
  Number.isFinite(v) &&
  v >= 0 &&
  v <= 10 &&
  Math.abs(v * 10 - Math.round(v * 10)) < 1e-9;

/** The weighted mean of a judge's marks, 0–10, one decimal. */
export function weightedTotal(
  criteria: readonly Criterion[],
  marks: Readonly<Record<string, number>>,
): number {
  let sum = 0;
  let w = 0;
  for (const c of criteria) {
    const v = marks[c.id];
    if (v === undefined) continue;
    sum += v * c.weight;
    w += c.weight;
  }
  return w === 0 ? 0 : r1(sum / w);
}

export function missingMarks(
  criteria: readonly Criterion[],
  marks: Readonly<Record<string, number>>,
): string[] {
  return criteria.filter((c) => marks[c.id] === undefined).map((c) => c.label);
}

// ------------------------------------------------------------ the log

const keyOf = (s: Pick<ScoreEntry, "heatId" | "riderId" | "run" | "judgeId">) =>
  `${s.heatId}|${s.riderId}|${s.run}|${s.judgeId}`;

const later = (a: ScoreEntry, b: ScoreEntry) =>
  a.at === b.at ? (a.opId > b.opId ? a : b) : a.at > b.at ? a : b;

/**
 * The scores that count: for each (heat, rider, run, judge) the latest entry.
 * Order of arrival is irrelevant, so a judge who was offline and a judge who
 * wasn't produce the same table whichever syncs first.
 */
export function currentScores(log: readonly ScoreEntry[]): ScoreEntry[] {
  const m = new Map<string, ScoreEntry>();
  for (const s of log) {
    const k = keyOf(s);
    const cur = m.get(k);
    m.set(k, cur ? later(cur, s) : s);
  }
  return [...m.values()];
}

/** Every entry for one judge's mark on one run, oldest first: the audit trail. */
export function historyOf(
  log: readonly ScoreEntry[],
  at: Pick<ScoreEntry, "heatId" | "riderId" | "run" | "judgeId">,
): ScoreEntry[] {
  const k = keyOf(at);
  return log
    .filter((s) => keyOf(s) === k)
    .sort((a, b) =>
      a.at === b.at ? (a.opId < b.opId ? -1 : 1) : a.at < b.at ? -1 : 1,
    );
}

/** Entries that have been corrected at least once, newest correction first. */
export function corrections(log: readonly ScoreEntry[]): ScoreEntry[] {
  return log.filter((s) => s.supersedes).sort((a, b) => (a.at < b.at ? 1 : -1));
}

// ------------------------------------------------------------- runs

export interface RunScore {
  readonly riderId: string;
  readonly heatId: string;
  readonly run: number;
  /** Panel mean (high and low dropped with five or more judges). */
  readonly score: number;
  readonly judged: number;
  readonly panel: number;
  /** Every judge on the panel has scored. */
  readonly complete: boolean;
}

export function panelMean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const v = [...values].sort((a, b) => a - b);
  const used = v.length >= 5 ? v.slice(1, -1) : v;
  return used.reduce((a, b) => a + b, 0) / used.length;
}

export function runScores(
  event: Pick<RailEvent, "heats">,
  log: readonly ScoreEntry[],
): RunScore[] {
  const cur = currentScores(log);
  const out: RunScore[] = [];
  for (const h of event.heats) {
    for (const riderId of h.riderIds) {
      const runs = new Set(
        cur
          .filter((s) => s.heatId === h.id && s.riderId === riderId)
          .map((s) => s.run),
      );
      for (const run of runs) {
        const mine = cur.filter(
          (s) =>
            s.heatId === h.id &&
            s.riderId === riderId &&
            s.run === run &&
            h.judgeIds.includes(s.judgeId),
        );
        if (mine.length === 0) continue;
        out.push({
          riderId,
          heatId: h.id,
          run,
          score: r1(panelMean(mine.map((s) => s.total))),
          judged: mine.length,
          panel: h.judgeIds.length,
          complete: mine.length >= h.judgeIds.length,
        });
      }
    }
  }
  return out;
}

export function roundScore(runs: readonly number[], rule: ScoringRule): number {
  const v = [...runs].sort((a, b) => b - a);
  if (v.length === 0) return 0;
  return r1(rule === "best-two" ? (v[0] ?? 0) + (v[1] ?? 0) : (v[0] ?? 0));
}

// ------------------------------------------------------- standings

export interface StandingRow {
  readonly rider: Rider;
  readonly rank: number;
  readonly tied: boolean;
  /** Score in the round that decided the rank. */
  readonly score: number;
  readonly round: "final" | "qualifying";
  /** Best single run, and each run's score, for display. */
  readonly best: number;
  readonly runs: readonly number[];
  readonly provisional: boolean;
}

export interface Board {
  readonly divisionId: string;
  readonly label: string;
  readonly rows: readonly StandingRow[];
  /** Riders registered or checked in but with no scored run yet. */
  readonly waiting: readonly Rider[];
}

/**
 * The tie-break, in words, so the rule a coordinator reads is the rule
 * `boards` applies (M2283). Keep the two in step.
 */
export function tieBreakWords(event: RailEvent): string {
  const score =
    event.scoring === "best-two"
      ? "the sum of their two best runs"
      : "their best run";
  return [
    event.finalCut > 0
      ? "Finalists rank above everyone who didn't ride the final, on their final runs."
      : null,
    `Riders rank on ${score} (each run is the judges' average; with five or more judges the highest and lowest are dropped).`,
    "A tie goes to the better second run.",
    "Still level, they share the place (shown as T), listed by bib.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function boards(event: RailEvent, log: readonly ScoreEntry[]): Board[] {
  const rs = runScores(event, log);
  return event.divisions.map((d) => {
    const riders = event.riders.filter(
      (r) => r.divisionId === d.id && r.status !== "withdrawn",
    );
    const finalHeat = event.heats.find(
      (h) => h.round === "final" && h.divisionId === d.id,
    );
    const finalists = new Set(finalHeat?.riderIds ?? []);
    const entries = riders.flatMap((r) => {
      const mine = rs.filter((x) => x.riderId === r.id);
      const qual = mine.filter(
        (x) =>
          event.heats.find((h) => h.id === x.heatId)?.round === "qualifying",
      );
      const fin = mine.filter(
        (x) => event.heats.find((h) => h.id === x.heatId)?.round === "final",
      );
      const useFinal = finalists.has(r.id) && fin.length > 0;
      const used = useFinal ? fin : qual;
      if (used.length === 0) return [];
      const vals = used.map((x) => x.score);
      return [
        {
          rider: r,
          round: useFinal ? ("final" as const) : ("qualifying" as const),
          score: roundScore(vals, event.scoring),
          best: Math.max(...vals),
          runs: used.sort((a, b) => a.run - b.run).map((x) => x.score),
          provisional: !event.resultsPublished || used.some((x) => !x.complete),
          // finalists (with a final run) outrank everyone who did not ride it
          tier: useFinal ? 1 : 0,
          second: [...vals].sort((a, b) => b - a)[1] ?? 0,
        },
      ];
    });
    entries.sort(
      (a, b) =>
        b.tier - a.tier ||
        b.score - a.score ||
        b.second - a.second ||
        a.rider.bib - b.rider.bib,
    );
    let prev: (typeof entries)[number] | undefined;
    let prevRank = 0;
    const rows: StandingRow[] = entries.map((e, i) => {
      const tie =
        prev !== undefined &&
        prev.tier === e.tier &&
        prev.score === e.score &&
        prev.second === e.second;
      const rank = tie ? prevRank : i + 1;
      prev = e;
      prevRank = rank;
      return {
        rider: e.rider,
        rank,
        tied: tie,
        score: e.score,
        round: e.round,
        best: e.best,
        runs: e.runs,
        provisional: e.provisional,
      };
    });
    // a tie flags the earlier row too
    for (let i = 0; i < rows.length - 1; i++)
      if (rows[i + 1]!.tied) rows[i] = { ...rows[i]!, tied: true };
    const ranked = new Set(rows.map((r) => r.rider.id));
    return {
      divisionId: d.id,
      label: d.label,
      rows,
      waiting: riders.filter((r) => !ranked.has(r.id)),
    };
  });
}

// ------------------------------------------------------- achievements

export interface Achievement {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly tone: "gold" | "silver" | "bronze" | "ice";
}

/** Only an organizer-published result earns a place or a title. */
export function achievementsFor(
  event: RailEvent,
  log: readonly ScoreEntry[],
  riderId: string,
): Achievement[] {
  const out: Achievement[] = [];
  const rider = event.riders.find((r) => r.id === riderId);
  if (!rider) return out;
  const bs = boards(event, log);
  const row = bs
    .find((b) => b.divisionId === rider.divisionId)
    ?.rows.find((r) => r.rider.id === riderId);
  const div =
    event.divisions.find((d) => d.id === rider.divisionId)?.label ?? "";
  if (row && event.resultsPublished) {
    if (row.rank === 1)
      out.push({
        id: "champion",
        title: "Division winner",
        detail: `1st, ${div}`,
        tone: "gold",
      });
    else if (row.rank === 2)
      out.push({
        id: "podium",
        title: "On the podium",
        detail: `2nd, ${div}`,
        tone: "silver",
      });
    else if (row.rank === 3)
      out.push({
        id: "podium",
        title: "On the podium",
        detail: `3rd, ${div}`,
        tone: "bronze",
      });
  }
  if (
    event.heats.some((h) => h.round === "final" && h.riderIds.includes(riderId))
  )
    out.push({
      id: "finalist",
      title: "Made the final",
      detail: div,
      tone: "ice",
    });
  const rs = runScores(event, log).filter((r) => r.riderId === riderId);
  const all = runScores(event, log);
  const top = all.reduce((m, r) => Math.max(m, r.score), 0);
  const mine = rs.reduce((m, r) => Math.max(m, r.score), 0);
  if (rs.length && mine === top && top > 0)
    out.push({
      id: "top-run",
      title: "Run of the day",
      detail: `${top.toFixed(1)}, the highest single run`,
      tone: "gold",
    });
  const sorted = [...rs].sort((a, b) => a.run - b.run);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first && last && last.run > first.run && last.score - first.score >= 0.5)
    out.push({
      id: "level-up",
      title: "Levelled up",
      detail: `${first.score.toFixed(1)} to ${last.score.toFixed(1)} between runs`,
      tone: "ice",
    });
  const tens = currentScores(log).some(
    (s) =>
      s.riderId === riderId && Object.values(s.marks).some((m) => m >= 9.5),
  );
  if (tens)
    out.push({
      id: "big-mark",
      title: "A 9.5 or better",
      detail: "From a judge, on one criterion",
      tone: "silver",
    });
  if (rider.status === "checked-in" || rs.length)
    out.push({
      id: "dropped-in",
      title: "Dropped in",
      detail: event.title,
      tone: "ice",
    });
  return out;
}

export function shareTextFor(
  event: RailEvent,
  log: readonly ScoreEntry[],
  riderId: string,
  url: string,
): string {
  const rider = event.riders.find((r) => r.id === riderId);
  if (!rider) return "";
  const a = achievementsFor(event, log, riderId)[0];
  const demo = event.demo ? " (demonstration, fictional rider)" : "";
  return `${rider.name}${demo}: ${a ? a.title + ", " + a.detail : "rode"} at ${event.title}. ${url}`;
}

// ------------------------------------------------------- the season

/** 100, 80, 60, 50, 45, 40, then down by 2 to a floor of 10. */
export const pointsFor = (rank: number) =>
  [100, 80, 60, 50, 45, 40][rank - 1] ?? Math.max(10, 40 - 2 * (rank - 6));

export interface SeasonRow {
  readonly key: string;
  readonly name: string;
  readonly points: number;
  readonly events: number;
}

/** Published events only. A rider is the same person across events by name + sport. */
export function seasonTable(
  events: readonly { event: RailEvent; log: readonly ScoreEntry[] }[],
  divisionLabel: string,
  counting = 3,
  /** The printed name; identity stays the full name + sport. */
  display: (e: RailEvent, r: Rider) => string = (_e, r) => r.name,
): SeasonRow[] {
  const per = new Map<string, { name: string; pts: number[] }>();
  for (const { event, log } of events) {
    if (!event.resultsPublished) continue;
    const b = boards(event, log).find((x) => x.label === divisionLabel);
    for (const row of b?.rows ?? []) {
      const key = `${row.rider.name.toLowerCase()}|${row.rider.sport}`;
      const cur = per.get(key) ?? {
        name: display(event, row.rider),
        pts: [],
      };
      cur.pts.push(pointsFor(row.rank));
      per.set(key, cur);
    }
  }
  return [...per.entries()]
    .map(([key, v]) => ({
      key,
      name: v.name,
      points: [...v.pts]
        .sort((a, b) => b - a)
        .slice(0, counting)
        .reduce((a, b) => a + b, 0),
      events: v.pts.length,
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

/** Heat the judge/spectator should look at now. */
export const runningHeat = (heats: readonly Heat[]) =>
  heats.find((h) => h.status === "running");
