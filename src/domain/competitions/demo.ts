import { personKeyOf } from "./rules";
import {
  EMPTY_DATA,
  type Competition,
  type CompetitionData,
  type Division,
  type Entry,
  type Registration,
  type Score,
  type Sport,
  type TimedResult,
} from "./types";

/**
 * **The SilverStar demonstration** (M2268). Two *proposed* competitions that
 * show the whole experience — organizer, rider, judge, crowd — with fictional
 * riders.
 *
 * What this is not: an announcement. SilverStar Mountain Resort has not agreed
 * to host either event, no organizer has approved them, and no date is
 * confirmed. They carry `demo: true` and `status: "proposed"`, the resort's
 * permission is deliberately "not asked", and the page says so. That empty
 * permission is also the lesson: it is exactly what the publish gate checks
 * before any real event could be announced.
 */

const WAIVER =
  "Demonstration waiver text. A real organizer supplies their own, reviewed by whoever insures the event. Riders accept it before registering.";

const base = {
  mountainId: "silverstar",
  organizer: {
    name: "Go Have a Day (proposal)",
    kind: "independent" as const,
  },
  allowMinors: true,
  waiver: WAIVER,
  safety: {
    helmetRequired: true as const,
    firstAid: "",
    courseInspection: false,
    insuranceConfirmed: false,
  },
  permission: { status: "not-asked" as const },
  season: "2026-27",
  series: "silverstar-2026-27",
  status: "proposed" as const,
  resultsOfficial: false,
  demo: true,
};

export const DEMO_RAIL_JAM: Competition = {
  ...base,
  id: "demo-silverstar-rail-jam",
  title: "SilverStar Rail Jam & Style Session",
  blurb:
    "PROPOSED, not announced. An afternoon in the park on features the resort builds for it: three divisions, skis and snowboards, a judging panel and the crowd's vote.",
  discipline: "rail-jam",
  method: "blended",
  format: "individual",
  sports: ["ski", "snowboard"],
  divisions: ["beginner", "intermediate", "expert"],
  date: "2027-02-13",
  startTime: "13:00",
  registrationOpens: "2027-01-15",
  registrationCloses: "2027-02-12",
  capacity: 60,
  venue: "Terrain park feature chosen by the resort",
  fee: {
    cents: 2500,
    currency: "CAD",
    refundPolicy: "Proposed: full refund up to a week before.",
    howToPay: "the organizer's own e-transfer, once they set it up",
  },
  judges: ["Judge A", "Judge B", "Judge C"],
  judgedPct: 70,
  sponsors: [
    {
      id: "sp1",
      name: "Example Sponsor (placeholder)",
      tier: "title",
      confirmed: false,
    },
  ],
  prizes: [
    { id: "p1", title: "Gold: placeholder prize", for: "place-1" },
    { id: "p2", title: "Silver: placeholder prize", for: "place-2" },
    { id: "p3", title: "Bronze: placeholder prize", for: "place-3" },
    { id: "p4", title: "Crowd favourite", for: "community" },
  ],
};

export const DEMO_SLALOM: Competition = {
  ...base,
  id: "demo-silverstar-slalom",
  title: "SilverStar Club Slalom",
  blurb:
    "PROPOSED, not announced. Two timed runs on a resort-run race course, ranked within each division. Official times only, from the resort's or club's own timekeeper.",
  discipline: "slalom",
  method: "timed",
  format: "individual",
  sports: ["ski", "snowboard"],
  divisions: ["beginner", "intermediate", "expert"],
  date: "2027-03-06",
  startTime: "09:30",
  registrationOpens: "2027-02-01",
  registrationCloses: "2027-03-05",
  capacity: 80,
  venue: "A resort-run race course chosen by the resort",
  fee: { cents: 0, currency: "CAD", refundPolicy: "", howToPay: "" },
  timing: {
    timekeeper: "A club timekeeper (to be confirmed)",
    course: "Resort race course (to be confirmed)",
    system: "Any system that exports bib, run and time",
    sanctioned: false,
    runs: 2,
  },
  judges: [],
  judgedPct: 0,
  sponsors: [],
  prizes: [
    { id: "p1", title: "Division winner", for: "place-1" },
    { id: "p4", title: "Everyone who races", for: "participation" },
  ],
};

export const DEMO_COMPETITIONS: readonly Competition[] = [
  DEMO_RAIL_JAM,
  DEMO_SLALOM,
];

export const demoById = (id: string) =>
  DEMO_COMPETITIONS.find((c) => c.id === id);

// ------------------------------------------------------------ the sandbox

/** A flat picture, drawn: the sandbox ships no photographs of anyone. */
export function drawn(label: string, hue: number): string {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 200'>` +
    `<rect width='320' height='200' fill='hsl(${hue} 55% 38%)'/>` +
    `<path d='M0 200 L90 70 L150 140 L210 50 L320 200Z' fill='hsl(${hue} 45% 88%)' opacity='.9'/>` +
    `<text x='160' y='34' font-size='20' font-family='sans-serif' fill='white' text-anchor='middle'>${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const FIELD: readonly [string, Sport, Division][] = [
  ["Powder Pete", "ski", "expert"],
  ["Alpine Ada", "snowboard", "expert"],
  ["Rail Ramona", "snowboard", "expert"],
  ["Corduroy Cal", "ski", "intermediate"],
  ["Switch Sam", "snowboard", "intermediate"],
  ["Mogul Mia", "ski", "intermediate"],
  ["Tuck Theo", "ski", "beginner"],
  ["Kicker Kai", "snowboard", "beginner"],
  ["Pizza Priya", "ski", "beginner"],
  ["Flat-Light Finn", "snowboard", "beginner"],
  ["Grab Gina", "ski", "expert"],
  ["Stomp Stella", "snowboard", "intermediate"],
];

export interface Sandbox {
  readonly competition: Competition;
  readonly data: CompetitionData;
}

/**
 * A **sandbox** copy of a demonstration event, **live on the day**, with
 * fictional riders, so an organizer can score, time, confirm and award it and
 * a rider can submit and vote. It is the proposal with the gates satisfied by
 * a labelled pretend resort, and it never leaves the device.
 */
export function sandboxOf(
  templateId: string,
  id: string,
  nowIso: string,
): Sandbox | null {
  const t = demoById(templateId);
  if (!t) return null;
  const timed = t.method === "timed";
  const competition: Competition = {
    ...t,
    id,
    title: `${t.title} (sandbox)`,
    blurb: `A sandbox: fictional riders, pretend resort, nothing real. ${t.blurb.replace(/^PROPOSED, not announced\. /, "")}`,
    status: "live",
    organizer: { name: "You (sandbox organizer)", kind: "independent" },
    permission: {
      status: "granted",
      by: "Sandbox (no resort involved)",
      ref: "sandbox",
    },
    safety: {
      helmetRequired: true,
      firstAid: "Sandbox: no real event",
      courseInspection: true,
      insuranceConfirmed: true,
    },
    timing: t.timing && {
      ...t.timing,
      timekeeper: "Sandbox timekeeper",
      course: "Sandbox course",
      sanctioned: true,
    },
    sponsors: t.sponsors.map((s) => ({ ...s, confirmed: true })),
    approval: { by: "Sandbox organizer", at: nowIso, paidApproved: true },
  };

  const regs: Registration[] = FIELD.map(([name, sport, division], i) => ({
    id: `${id}-r${i + 1}`,
    competitionId: id,
    name,
    personKey: personKeyOf(name, "adult"),
    ageBand: "adult",
    sport,
    division,
    bib: i + 1,
    waiverAccepted: true,
    mediaConsent: true,
    payment:
      competition.fee.cents > 0 ? (i % 4 === 3 ? "due" : "paid") : "none",
    status: "checked-in",
    createdAt: nowIso,
    demo: true,
  }));

  if (timed) {
    // Fictional times: sorted by skill so the board reads like a real one.
    const base = { expert: 3350, intermediate: 3900, beginner: 4650 } as const;
    const results: TimedResult[] = regs.flatMap((r, i) =>
      [1, 2].map((run) => ({
        id: `${id}-t${i}-${run}`,
        competitionId: id,
        regId: r.id,
        run,
        cs: base[r.division] + ((i * 137 + run * 61) % 420),
        status: "ok" as const,
        source: "import" as const,
      })),
    );
    return { competition, data: { ...EMPTY_DATA, regs, results } };
  }

  const scores: Score[] = regs.flatMap((r, i) =>
    competition.judges.map((judge, j) => ({
      id: `${id}-s${i}-${j}`,
      competitionId: id,
      regId: r.id,
      judge,
      run: 1,
      value: Math.round((9.1 - ((i * 7 + j * 3) % 13) * 0.45) * 10) / 10,
    })),
  );
  const entries: Entry[] = regs.slice(0, 8).map((r, i) => ({
    id: `${id}-e${i}`,
    competitionId: id,
    regId: r.id,
    kind: i % 3 === 0 ? "video" : "photo",
    image: drawn(r.name, (i * 47) % 360),
    caption: [
      "Stomped it",
      "Switch nose press",
      "Clean line",
      "Style for days",
    ][i % 4]!,
    status: "approved",
    createdAt: nowIso,
    demo: true,
  }));
  const votes = entries.flatMap((e, i) =>
    Array.from({ length: 8 - i }, (_, v) => ({
      competitionId: id,
      entryId: e.id,
      voter: `crowd-${v}`,
    })),
  );
  return {
    competition,
    data: { ...EMPTY_DATA, regs, scores, entries, votes },
  };
}

/** A sample timing export for the sandbox: bibs 1–12, two runs. */
export function sampleTimingCsv(): string {
  const rows = ["bib,run,time"];
  for (let bib = 1; bib <= 12; bib++)
    for (const run of [1, 2]) {
      if (bib === 12 && run === 2) continue;
      const cs = 3300 + ((bib * 211 + run * 97) % 1300);
      const m = Math.floor(cs / 6000);
      const s = Math.floor((cs % 6000) / 100);
      rows.push(
        `${bib},${run},${m > 0 ? `${m}:${String(s).padStart(2, "0")}` : s}.${String(cs % 100).padStart(2, "0")}`,
      );
    }
  rows.push("99,1,41.10"); // a bib nobody holds, to show the import says so
  rows.push("12,2,DNF");
  return rows.join("\n");
}

/**
 * A real organizer's **draft** from a proposal's shape: the format, divisions
 * and method carry over; everything that has to be true of a real event does
 * not (no date, no organizer, no permission, no sponsor, no safety sign-off).
 */
export function draftFrom(
  t: Competition,
  id: string,
  today: string,
): Competition {
  return {
    ...t,
    id,
    title: t.title,
    blurb: t.blurb.replace(/^PROPOSED, not announced\. /, ""),
    date: "",
    startTime: undefined,
    registrationOpens: today,
    registrationCloses: "",
    capacity: undefined,
    organizer: { name: "", kind: "independent" },
    fee: { cents: 0, currency: "CAD", refundPolicy: "", howToPay: "" },
    safety: {
      helmetRequired: true,
      firstAid: "",
      courseInspection: false,
      insuranceConfirmed: false,
    },
    permission: { status: "not-asked" },
    timing: t.timing && {
      timekeeper: "",
      course: "",
      system: t.timing.system,
      sanctioned: false,
      runs: t.timing.runs,
    },
    judges: [],
    sponsors: [],
    prizes: [],
    series: undefined,
    status: "draft",
    approval: undefined,
    resultsOfficial: false,
    demo: false,
  };
}
