import { isAnnounced, mediaAllowed, publicName } from "./rules";
import { boards, votesFor, type Board } from "./scoring";
import type {
  Competition,
  CompetitionData,
  Division,
  Entry,
  Prize,
  Sport,
} from "./types";

/** Places → points (FIS-style top of the table, then a floor of one). */
const PLACE_POINTS = [
  100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12,
  11, 10, 9, 8, 7, 6, 5, 4, 3, 2,
];
export const pointsForPlace = (place: number): number =>
  PLACE_POINTS[place - 1] ?? 1;

/** How many of a rider's best results count toward the season. */
export const COUNTING = 4;

export interface StandingRow {
  readonly rank: number;
  readonly name: string;
  readonly points: number;
  readonly events: number;
  readonly wins: number;
  /** Places, best first, as they counted. */
  readonly results: readonly number[];
}

export interface StandingsTable {
  readonly id: string;
  readonly label: string;
  readonly sport?: Sport;
  readonly division: Division;
  readonly team: boolean;
  readonly rows: readonly StandingRow[];
}

/**
 * **Seasonal standings**: across a mountain's (or a series') *official*
 * results in one season. A rider's best four events count; a win is a win.
 * Only competitions the organizer has confirmed as official feed it, so a
 * provisional table never moves the season.
 */
export function standings(
  comps: readonly Competition[],
  data: CompetitionData,
  filter: { mountainId?: string; season: string; series?: string },
): StandingsTable[] {
  const official = comps.filter(
    (c) =>
      c.status === "complete" &&
      c.resultsOfficial &&
      c.season === filter.season &&
      (!filter.mountainId || c.mountainId === filter.mountainId) &&
      (!filter.series || c.series === filter.series),
  );
  type Acc = { name: string; places: number[]; wins: number };
  const tables = new Map<string, { board: Board; people: Map<string, Acc> }>();
  for (const c of official) {
    for (const b of boards(c, data)) {
      const t = tables.get(b.id) ?? { board: b, people: new Map() };
      tables.set(b.id, t);
      for (const row of b.rows) {
        if (row.rank === null) continue;
        const reg = b.team
          ? undefined
          : data.regs.find((r) => r.id === row.key);
        const who = b.team
          ? row.name.toLowerCase()
          : (reg?.personKey ?? row.key);
        const acc = t.people.get(who) ?? {
          name: row.name,
          places: [],
          wins: 0,
        };
        acc.places.push(row.rank);
        if (row.rank === 1) acc.wins++;
        t.people.set(who, acc);
      }
    }
  }
  return [...tables.values()].map(({ board, people }) => {
    const rows = [...people.values()].map((p) => {
      const sorted = [...p.places].sort((a, b) => a - b).slice(0, COUNTING);
      return {
        name: p.name,
        points: sorted.reduce((s, pl) => s + pointsForPlace(pl), 0),
        events: p.places.length,
        wins: p.wins,
        results: sorted,
      };
    });
    rows.sort((a, b) => b.points - a.points || b.wins - a.wins);
    let place = 0;
    const ranked = rows.map((r, i) => {
      if (i === 0 || r.points !== rows[i - 1]!.points) place = i + 1;
      return { ...r, rank: place };
    });
    return {
      id: board.id,
      label: board.label,
      sport: board.sport,
      division: board.division,
      team: board.team,
      rows: ranked,
    };
  });
}

// ----------------------------------------------------------------- awards

export interface Award {
  readonly id: string;
  readonly title: string;
  readonly winner: string;
  readonly detail: string;
  readonly prize?: Prize;
  /** The sponsor's name, only if the sponsor confirmed being named. */
  readonly sponsor?: string;
}

/**
 * **Awards**, derived from the confirmed tables: a podium in every board, the
 * community's pick, and every rider who took part. A prize is attached only
 * if the organizer listed one; a sponsor is named only if confirmed.
 */
export function awards(c: Competition, data: CompetitionData): Award[] {
  if (!c.resultsOfficial) return [];
  const out: Award[] = [];
  const prizeFor = (k: Prize["for"]) => c.prizes.find((p) => p.for === k);
  const sponsorOf = (p?: Prize) =>
    c.sponsors.find((s) => s.id === p?.sponsorId && s.confirmed)?.name;
  const names = ["Gold", "Silver", "Bronze"];
  for (const b of boards(c, data))
    for (const row of b.rows) {
      if (row.rank === null || row.rank > 3) continue;
      const prize = prizeFor(`place-${row.rank}` as Prize["for"]);
      out.push({
        id: `${b.id}-${row.rank}-${row.key}`,
        title: `${names[row.rank - 1]} · ${b.label}`,
        winner: row.name,
        detail: `${row.display}${b.unit === "points" ? " pts" : ""} · ${row.detail}`,
        prize,
        sponsor: sponsorOf(prize),
      });
    }
  const field = data.regs.filter(
    (r) =>
      r.competitionId === c.id &&
      r.status !== "withdrawn" &&
      r.status !== "waitlist",
  );
  const top = field
    .map((r) => ({ r, v: votesFor(data, r.id) }))
    .filter((x) => x.v > 0 && mediaAllowed(x.r))
    .sort((a, b) => b.v - a.v)[0];
  if (top) {
    const prize = prizeFor("community");
    out.push({
      id: "community",
      title: "Community choice",
      winner: publicName(top.r),
      detail: `${top.v} vote${top.v === 1 ? "" : "s"} from the crowd`,
      prize,
      sponsor: sponsorOf(prize),
    });
  }
  const part = prizeFor("participation");
  if (part && field.length)
    out.push({
      id: "participation",
      title: part.title,
      winner: `Every rider (${field.length})`,
      detail: "For taking part",
      prize: part,
      sponsor: sponsorOf(part),
    });
  return out;
}

// ------------------------------------------------------------- highlights

export interface Highlight {
  readonly entry: Entry;
  readonly rider: string;
  readonly votes: number;
}

/**
 * Shared highlights: the most-voted photos and clips from riders who agreed to
 * be shown, never a child's, never one the organizer hasn't approved.
 */
export function highlights(
  c: Competition,
  data: CompetitionData,
  max = 6,
): Highlight[] {
  const regs = new Map(data.regs.map((r) => [r.id, r]));
  return data.entries
    .filter((e) => e.competitionId === c.id && e.status === "approved")
    .map((entry) => ({
      entry,
      reg: regs.get(entry.regId),
      votes: new Set(
        data.votes.filter((v) => v.entryId === entry.id).map((v) => v.voter),
      ).size,
    }))
    .filter((x) => x.reg && x.reg.status !== "withdrawn" && mediaAllowed(x.reg))
    .sort(
      (a, b) =>
        b.votes - a.votes || a.entry.createdAt.localeCompare(b.entry.createdAt),
    )
    .slice(0, max)
    .map((x) => ({
      entry: x.entry,
      rider: publicName(x.reg!),
      votes: x.votes,
    }));
}

/** The words a rider shares: results, no private details. */
export function shareText(c: Competition, data: CompetitionData): string {
  const lines = [`${c.title}${c.demo ? " (demo)" : ""}`];
  for (const a of awards(c, data).filter((x) => x.id !== "participation"))
    lines.push(`${a.title}: ${a.winner}`);
  if (lines.length === 1) lines.push("Results are on their way.");
  lines.push("Sesh Wars · Go Have a Day");
  return lines.join("\n");
}

// --------------------------------------------------------------- calendar

export interface CalendarFilter {
  mountainId?: string;
  sport?: Sport;
  division?: Division;
  free?: boolean;
  from?: string;
}

/**
 * The event calendar: announced events, plus proposals that are labelled as
 * proposals (the demonstration). A draft is never in it.
 */
export function calendar(
  comps: readonly Competition[],
  f: CalendarFilter = {},
): Competition[] {
  return comps
    .filter(
      (c) =>
        (isAnnounced(c) || c.status === "proposed") &&
        (!f.mountainId || c.mountainId === f.mountainId) &&
        (!f.sport || c.sports.includes(f.sport)) &&
        (!f.division || c.divisions.includes(f.division)) &&
        (f.free === undefined || (c.fee.cents === 0) === f.free) &&
        (!f.from || c.date >= f.from),
    )
    .sort(
      (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
    );
}

const esc = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

/**
 * An `.ics` for one event. A proposal is exported `TENTATIVE` with
 * "(PROPOSED)" in its title, so it can't be mistaken for a confirmed date.
 */
export function icsFor(
  c: Competition,
  where: string,
  now = new Date(),
): string {
  const d = c.date.replace(/-/g, "");
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const proposed = c.status === "proposed" || c.demo;
  const start = c.startTime
    ? `DTSTART:${d}T${c.startTime.replace(":", "")}00`
    : `DTSTART;VALUE=DATE:${d}`;
  const end = c.startTime
    ? `DTEND:${d}T${String(Math.min(23, Number(c.startTime.slice(0, 2)) + 3)).padStart(2, "0")}${c.startTime.slice(3, 5)}00`
    : `DTEND;VALUE=DATE:${nextDay(c.date).replace(/-/g, "")}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Go Have a Day//Sesh Wars Competitions//EN",
    "BEGIN:VEVENT",
    `UID:${c.id}@gohaveaday.com`,
    `DTSTAMP:${stamp}`,
    start,
    end,
    `SUMMARY:${esc(proposed ? `${c.title} (PROPOSED)` : c.title)}`,
    `LOCATION:${esc(`${where} · ${c.venue}`)}`,
    `DESCRIPTION:${esc(c.blurb)}`,
    `STATUS:${proposed ? "TENTATIVE" : "CONFIRMED"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function nextDay(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** `2026-27` for a date in that ski season (November–October). */
export function seasonOf(iso: string): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const start = m >= 7 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
