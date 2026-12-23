import { isTimed, publicName } from "./rules";
import {
  DIVISIONS,
  type Competition,
  type CompetitionData,
  type Division,
  type Registration,
  type Score,
  type Sport,
  type TimedResult,
} from "./types";

/**
 * **Leaderboards, derived on read.** A table is a function of the
 * registrations, scores, votes and official times. Correct a score and every
 * table is right again; withdraw a rider and they vanish. Nothing is cached.
 *
 * Individual boards are one per sport and division, so a beginner is never
 * ranked against an expert. Team boards are one per team division (the
 * highest division on the team).
 */

export interface BoardRow {
  /** Competition ranking: ties share a place (1, 1, 3). Null: not ranked. */
  readonly rank: number | null;
  /** A registration id, or a team name. */
  readonly key: string;
  /** What is printed: first name only for a minor. */
  readonly name: string;
  readonly team?: string;
  /** Sortable value: points (high wins) or hundredths of a second (low wins). */
  readonly value: number | null;
  readonly display: string;
  readonly detail: string;
}

export interface Board {
  readonly id: string;
  readonly label: string;
  readonly sport?: Sport;
  readonly division: Division;
  readonly team: boolean;
  readonly unit: "points" | "time";
  readonly rows: readonly BoardRow[];
}

// ------------------------------------------------------------------ times

/** Fastest and slowest a timed run may be: 3 s to 30 min. */
export const MIN_CS = 300;
export const MAX_CS = 30 * 60 * 100;

/** `1:02.34`, `62.34`, `1:02,34` → hundredths. Null when it isn't a time. */
export function parseTime(raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  const m = /^(?:(\d{1,2}):)?(\d{1,4})(?:\.(\d{1,3}))?$/.exec(s);
  if (!m) return null;
  const mins = m[1] ? Number(m[1]) : 0;
  const secs = Number(m[2]);
  if (m[1] && secs >= 60) return null;
  const frac = m[3] ? Number((m[3] + "00").slice(0, 2)) : 0;
  const cs = (mins * 60 + secs) * 100 + frac;
  return cs >= MIN_CS && cs <= MAX_CS ? cs : null;
}

export function formatCs(cs: number): string {
  const total = Math.round(cs);
  const mins = Math.floor(total / 6000);
  const secs = Math.floor((total % 6000) / 100);
  const h = String(total % 100).padStart(2, "0");
  return mins > 0
    ? `${mins}:${String(secs).padStart(2, "0")}.${h}`
    : `${secs}.${h}`;
}

export interface ParsedTiming {
  readonly rows: readonly {
    readonly regId: string;
    readonly bib: number;
    readonly run: number;
    readonly cs: number | null;
    readonly status: TimedResult["status"];
  }[];
  readonly errors: readonly string[];
}

/**
 * **Official timing import.** Timing systems (Alge, MYLAPS, Webscorer, a
 * timekeeper's spreadsheet) all export a table. This reads one: `bib, run,
 * time[, status]` with or without a header row, comma, semicolon or tab
 * separated. A time is `m:ss.hh` or `ss.hh`; `DNF`, `DNS` and `DSQ` are
 * statuses. Bibs are matched to registered riders; a bib nobody holds, a
 * time that isn't one, or a duplicate run is reported and skipped, never
 * guessed at.
 */
export function parseTimingCsv(
  text: string,
  regs: readonly Registration[],
  maxRuns: number,
): ParsedTiming {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const errors: string[] = [];
  if (lines.length === 0) return { rows: [], errors: ["The file is empty."] };
  const delim = lines[0]!.includes("\t")
    ? "\t"
    : lines[0]!.includes(";")
      ? ";"
      : ",";
  const cells = lines.map((l) => l.split(delim).map((c) => c.trim()));
  const head = cells[0]!.map((c) => c.toLowerCase());
  const hasHeader = head.some((h) =>
    /^(bib|number|no\.?|run|heat|time|result|total|status)$/.test(h),
  );
  const idx = (names: RegExp, fallback: number) => {
    const i = head.findIndex((h) => names.test(h));
    return hasHeader ? i : fallback;
  };
  const twoCols = !hasHeader && cells[0]!.length < 3;
  const bibI = idx(/^(bib|number|no\.?)$/, 0);
  const runI = hasHeader ? idx(/^(run|heat)$/, -1) : twoCols ? -1 : 1;
  const timeI = idx(/^(time|result|total)$/, twoCols ? 1 : 2);
  const statI = hasHeader ? idx(/^status$/, -1) : -1;
  if (bibI < 0 || timeI < 0)
    return {
      rows: [],
      errors: ["I need a bib column and a time column (bib, run, time)."],
    };
  const byBib = new Map(
    regs.filter((r) => r.bib !== undefined).map((r) => [r.bib!, r]),
  );
  const rows: Array<ParsedTiming["rows"][number]> = [];
  const seen = new Set<string>();
  cells.slice(hasHeader ? 1 : 0).forEach((row, n) => {
    const line = n + (hasHeader ? 2 : 1);
    const bib = Number(row[bibI]);
    const reg = Number.isInteger(bib) ? byBib.get(bib) : undefined;
    if (!reg)
      return void errors.push(`Line ${line}: no rider holds bib ${row[bibI]}.`);
    const run = runI >= 0 ? Number(row[runI]) : 1;
    if (!Number.isInteger(run) || run < 1 || run > maxRuns)
      return void errors.push(
        `Line ${line}: run ${row[runI]} isn't one of this event's ${maxRuns} run${maxRuns === 1 ? "" : "s"}.`,
      );
    const k = `${reg.id}:${run}`;
    if (seen.has(k))
      return void errors.push(
        `Line ${line}: bib ${bib} run ${run} appears twice.`,
      );
    const word = ((statI >= 0 ? row[statI] : "") || row[timeI] || "")
      .toLowerCase()
      .trim();
    const st = /^(dnf|dns|dsq)$/.exec(word);
    if (st) {
      seen.add(k);
      return void rows.push({
        regId: reg.id,
        bib,
        run,
        cs: null,
        status: st[1] as TimedResult["status"],
      });
    }
    const cs = parseTime(row[timeI] ?? "");
    if (cs === null)
      return void errors.push(
        `Line ${line}: "${row[timeI] ?? ""}" isn't a time between 3 seconds and 30 minutes.`,
      );
    seen.add(k);
    rows.push({ regId: reg.id, bib, run, cs, status: "ok" });
  });
  return { rows, errors };
}

/** New results replace an earlier result for the same rider and run. */
export function mergeResults(
  existing: readonly TimedResult[],
  incoming: readonly TimedResult[],
): TimedResult[] {
  const keys = new Set(incoming.map((r) => `${r.regId}:${r.run}`));
  return [
    ...existing.filter((r) => !keys.has(`${r.regId}:${r.run}`)),
    ...incoming,
  ];
}

// ---------------------------------------------------------------- judging

/** With five or more judges the highest and lowest are dropped, then the mean. */
export function panelMean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const v = [...values].sort((a, b) => a - b);
  const used = v.length >= 5 ? v.slice(1, -1) : v;
  return used.reduce((a, b) => a + b, 0) / used.length;
}

/** A rider's judged score: their best run's panel mean (0–10, one decimal). */
export function judgedScore(
  scores: readonly Score[],
  regId: string,
): number | null {
  const mine = scores.filter((s) => s.regId === regId);
  if (mine.length === 0) return null;
  const runs = new Map<number, number[]>();
  for (const s of mine) runs.set(s.run, [...(runs.get(s.run) ?? []), s.value]);
  const best = Math.max(...[...runs.values()].map(panelMean));
  return Math.round(best * 10) / 10;
}

/** A score outside 0–10, or with more than one decimal, is not a score. */
export const validScore = (v: number) =>
  Number.isFinite(v) &&
  v >= 0 &&
  v <= 10 &&
  Math.abs(v * 10 - Math.round(v * 10)) < 1e-9;

/** Distinct voters across a rider's approved entries (one voter, one vote). */
export function votesFor(data: CompetitionData, regId: string): number {
  const mine = new Set(
    data.entries
      .filter((e) => e.regId === regId && e.status === "approved")
      .map((e) => e.id),
  );
  return new Set(
    data.votes.filter((v) => mine.has(v.entryId)).map((v) => v.voter),
  ).size;
}

// ----------------------------------------------------------------- boards

function ranked<T extends { value: number | null }>(
  rows: T[],
  lowWins: boolean,
): Array<T & { rank: number | null }> {
  const sorted = [...rows].sort((a, b) => {
    if (a.value === null && b.value === null) return 0;
    if (a.value === null) return 1;
    if (b.value === null) return -1;
    return lowWins ? a.value - b.value : b.value - a.value;
  });
  let prev: number | null = null;
  let place = 0;
  return sorted.map((r, i) => {
    if (r.value === null) return { ...r, rank: null };
    if (r.value !== prev) place = i + 1;
    prev = r.value;
    return { ...r, rank: place };
  });
}

interface Person {
  readonly reg: Registration;
  /** Points 0–100 (judged/community/blended), or hundredths of a second. */
  readonly value: number | null;
  readonly detail: string;
}

function bestTime(results: readonly TimedResult[], regId: string) {
  const mine = results.filter((r) => r.regId === regId);
  const ok = mine.filter((r) => r.status === "ok" && r.cs !== null);
  if (ok.length)
    return { cs: Math.min(...ok.map((r) => r.cs as number)), runs: ok.length };
  const bad = mine.find((r) => r.status !== "ok");
  return { cs: null, runs: 0, status: bad?.status };
}

function personValues(
  c: Competition,
  data: CompetitionData,
  regs: readonly Registration[],
): Person[] {
  const maxVotes = Math.max(0, ...regs.map((r) => votesFor(data, r.id)));
  const w = Math.min(100, Math.max(0, c.judgedPct)) / 100;
  return regs.map((reg) => {
    if (isTimed(c)) {
      const t = bestTime(data.results, reg.id);
      return {
        reg,
        value: t.cs,
        detail:
          t.cs !== null
            ? `${t.runs} run${t.runs === 1 ? "" : "s"} · best counts`
            : "status" in t && t.status
              ? t.status.toUpperCase()
              : "no time yet",
      };
    }
    const j = judgedScore(data.scores, reg.id);
    const v = votesFor(data, reg.id);
    const vPct = maxVotes > 0 ? (v / maxVotes) * 100 : 0;
    if (c.method === "judged")
      return {
        reg,
        value: j === null ? null : j * 10,
        detail: j === null ? "not judged yet" : `judges' score ${j.toFixed(1)}`,
      };
    if (c.method === "community")
      return {
        reg,
        value: v > 0 || maxVotes > 0 ? Math.round(vPct * 10) / 10 : null,
        detail: `${v} vote${v === 1 ? "" : "s"}`,
      };
    return {
      reg,
      value:
        j === null ? null : Math.round((j * 10 * w + vPct * (1 - w)) * 10) / 10,
      detail:
        j === null
          ? `not judged yet · ${v} vote${v === 1 ? "" : "s"}`
          : `judges ${j.toFixed(1)} · ${v} vote${v === 1 ? "" : "s"}`,
    };
  });
}

const shown = (c: Competition, p: { value: number | null }) =>
  p.value === null ? "—" : isTimed(c) ? formatCs(p.value) : p.value.toFixed(1);

const DIVISION_ORDER = (d: Division) => DIVISIONS.indexOf(d);

/**
 * Every board for a competition. Riders who withdrew are left out; waitlisted
 * riders aren't in the field, so they aren't either.
 */
export function boards(c: Competition, data: CompetitionData): Board[] {
  const field = data.regs.filter(
    (r) =>
      r.competitionId === c.id &&
      (r.status === "registered" || r.status === "checked-in"),
  );
  const people = personValues(c, data, field);
  const low = isTimed(c);
  const out: Board[] = [];

  if (c.format === "individual") {
    for (const sport of c.sports)
      for (const division of c.divisions) {
        const here = people.filter(
          (p) => p.reg.sport === sport && p.reg.division === division,
        );
        if (here.length === 0) continue;
        const rows = ranked(
          here.map((p) => ({
            key: p.reg.id,
            name: publicName(p.reg),
            team: p.reg.teamName,
            value: p.value,
            display: shown(c, p),
            detail: p.detail,
          })),
          low,
        );
        out.push({
          id: `${sport}-${division}`,
          label: `${cap(sport)} · ${cap(division)}`,
          sport,
          division,
          team: false,
          unit: low ? "time" : "points",
          rows,
        });
      }
  } else if (c.team) {
    const need = c.team.counting;
    const teams = new Map<string, Person[]>();
    for (const p of people)
      if (p.reg.teamName)
        teams.set(p.reg.teamName, [...(teams.get(p.reg.teamName) ?? []), p]);
    const byDiv = new Map<Division, BoardRowSeed[]>();
    for (const [name, members] of teams) {
      const division = members
        .map((m) => m.reg.division)
        .sort((a, b) => DIVISION_ORDER(b) - DIVISION_ORDER(a))[0]!;
      const scored = members
        .filter((m) => m.value !== null)
        .sort((a, b) => (low ? a.value! - b.value! : b.value! - a.value!));
      const counted = scored.slice(0, need);
      const complete = counted.length >= need && members.length >= c.team.min;
      const value = complete
        ? Math.round(counted.reduce((s, m) => s + m.value!, 0) * 100) / 100
        : null;
      byDiv.set(division, [
        ...(byDiv.get(division) ?? []),
        {
          key: name,
          name,
          value,
          display:
            value === null ? "—" : low ? formatCs(value) : value.toFixed(1),
          detail: complete
            ? `${need} best of ${members.length} count`
            : members.length < c.team!.min
              ? `needs ${c.team!.min} riders`
              : `${scored.length} of ${need} scored so far`,
        },
      ]);
    }
    for (const division of [...byDiv.keys()].sort(
      (a, b) => DIVISION_ORDER(a) - DIVISION_ORDER(b),
    ))
      out.push({
        id: `teams-${division}`,
        label: `Teams · ${cap(division)}`,
        division,
        team: true,
        unit: low ? "time" : "points",
        rows: ranked(byDiv.get(division)!, low),
      });
  }
  return out;
}

type BoardRowSeed = Omit<BoardRow, "rank">;

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
