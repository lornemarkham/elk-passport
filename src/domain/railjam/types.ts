/**
 * **Rail Jam pilot** (M2269). The software an organizer runs a rail jam with:
 * registration, check-in, heats, judges' mobile scoring, a live public page and
 * published results. Plain data and pure functions; the reducer-style helpers
 * live in `operations.ts`, the derived tables in `scoring.ts`, the offline
 * outbox in `sync.ts`.
 *
 * Nothing here announces a real event. Every record the pilot ships is
 * `demo: true` with fictional people; see `seed.ts`.
 */

export type Sport = "ski" | "snowboard";

export interface Division {
  readonly id: string;
  readonly label: string;
}

/** One thing a judge marks, 0–10, weighted into the run's total. */
export interface Criterion {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  /** Relative weight; the total is the weighted mean, so weights need not sum to 100. */
  readonly weight: number;
}

export interface Judge {
  readonly id: string;
  readonly name: string;
}

export interface Rider {
  readonly id: string;
  readonly name: string;
  readonly sport: Sport;
  readonly divisionId: string;
  readonly bib: number;
  readonly hometown?: string;
  readonly bio?: string;
  /** Organizer-only. Never rendered on a public page. */
  readonly contact?: string;
  readonly waiverAccepted: boolean;
  readonly status: "registered" | "checked-in" | "withdrawn";
  /** Fictional rider in the demonstration; always labelled. */
  readonly demo?: boolean;
}

export type HeatStatus = "scheduled" | "running" | "done";

export interface Heat {
  readonly id: string;
  readonly name: string;
  readonly round: "qualifying" | "final";
  readonly divisionId: string;
  /** Running order. */
  readonly riderIds: readonly string[];
  /** Judges on this heat's panel (a subset of the event's judges). */
  readonly judgeIds: readonly string[];
  readonly status: HeatStatus;
  /** While running: the run and position (0-based) now on the feature. */
  readonly run: number;
  readonly pos: number;
}

export interface Sponsor {
  readonly id: string;
  readonly name: string;
  readonly tier: "title" | "presenting" | "community";
  readonly line: string;
  /** The sponsor agreed to be named. Placeholders in the demo are not confirmed. */
  readonly confirmed: boolean;
}

export interface Highlight {
  readonly id: string;
  readonly riderId: string;
  readonly title: string;
  readonly heatId?: string;
  readonly run?: number;
  /** A video link the organizer or rider supplied (not hosted here). */
  readonly url?: string;
  /** Hue for the drawn poster frame. */
  readonly hue: number;
  readonly placeholder: boolean;
}

export interface AuditLine {
  readonly at: string;
  readonly who: string;
  readonly what: string;
}

export type ScoringRule = "best-run" | "best-two";

export type EventStatus = "setup" | "registration" | "live" | "complete";

export interface RailEvent {
  readonly id: string;
  readonly resortId: string;
  readonly title: string;
  readonly blurb: string;
  /** `YYYY-MM-DD`. For the demonstration this is a placeholder date. */
  readonly date: string;
  readonly startTime: string;
  readonly venue: string;
  readonly templateId: string;
  readonly season: string;
  /** Events with the same series feed one seasonal championship. */
  readonly series?: string;
  readonly status: EventStatus;
  readonly divisions: readonly Division[];
  readonly criteria: readonly Criterion[];
  readonly runs: number;
  readonly scoring: ScoringRule;
  /** Riders per heat when heats are built. */
  readonly heatSize: number;
  /** Minutes allotted per heat, for the posted schedule. */
  readonly heatMinutes: number;
  /** How many per division reach the final; 0 means no final. */
  readonly finalCut: number;
  readonly judges: readonly Judge[];
  readonly riders: readonly Rider[];
  readonly heats: readonly Heat[];
  readonly sponsors: readonly Sponsor[];
  readonly highlights: readonly Highlight[];
  /** Until true every table is "live and provisional". */
  readonly resultsPublished: boolean;
  readonly audit: readonly AuditLine[];
  readonly demo: boolean;
}

/**
 * One judge's marks for one rider's run. **Append-only**: a correction is a new
 * entry that names the one it replaces and says why, so the history is never
 * rewritten. The current score is whichever entry for the same (heat, rider,
 * run, judge) is latest, which makes arrival order irrelevant (offline sync).
 */
export interface ScoreEntry {
  readonly opId: string;
  readonly eventId: string;
  readonly heatId: string;
  readonly riderId: string;
  readonly run: number;
  readonly judgeId: string;
  readonly marks: Readonly<Record<string, number>>;
  /** Weighted total at the time of scoring (criteria may change later). */
  readonly total: number;
  /** ISO time the judge pressed Submit, on the judge's device. */
  readonly at: string;
  readonly deviceId: string;
  readonly supersedes?: string;
  readonly reason?: string;
}

// ------------------------------------------------------------- resorts

/** Demo styling for a resort-branded event. No logos; colours only. */
export interface Brand {
  readonly id: string;
  readonly mountain: string;
  readonly place: string;
  readonly accent: string;
  readonly deep: string;
  readonly tint: string;
  readonly tagline: string;
}

export const BRANDS: readonly Brand[] = [
  {
    id: "silverstar",
    mountain: "SilverStar",
    place: "Vernon, BC",
    accent: "#2f7fd1",
    deep: "#0f2a47",
    tint: "#e8f1fb",
    tagline: "Rail Jam",
  },
  {
    id: "big-white",
    mountain: "Big White",
    place: "Kelowna, BC",
    accent: "#e0662a",
    deep: "#2a1710",
    tint: "#fbefe7",
    tagline: "Rail Jam",
  },
  {
    id: "winter-park",
    mountain: "Winter Park",
    place: "Colorado",
    accent: "#2f9e6e",
    deep: "#0f2f22",
    tint: "#e6f6ee",
    tagline: "Rail Jam",
  },
];

export const brandOf = (id: string): Brand =>
  BRANDS.find((b) => b.id === id) ?? BRANDS[0]!;

// ----------------------------------------------------------- templates

export interface Template {
  readonly id: string;
  readonly name: string;
  readonly blurb: string;
  readonly divisions: readonly Division[];
  readonly criteria: readonly Criterion[];
  readonly runs: number;
  readonly scoring: ScoringRule;
  readonly heatSize: number;
  readonly heatMinutes: number;
  readonly finalCut: number;
  /** Saved by an organizer on this device, not shipped. */
  readonly custom?: boolean;
}

export const STANDARD_CRITERIA: readonly Criterion[] = [
  {
    id: "difficulty",
    label: "Difficulty",
    hint: "Trick, feature, risk taken",
    weight: 3,
  },
  {
    id: "execution",
    label: "Execution",
    hint: "Clean landing, control, no hand-down",
    weight: 3,
  },
  {
    id: "style",
    label: "Style",
    hint: "Flow, creativity, how it looks",
    weight: 2,
  },
  {
    id: "progression",
    label: "Progression",
    hint: "Something new, beyond the usual",
    weight: 1,
  },
];

export const TEMPLATES: readonly Template[] = [
  {
    id: "classic",
    name: "Classic rail jam: heats and a final",
    blurb:
      "Qualifying heats by division, two runs each, best run counts. The top riders in each division ride a final.",
    divisions: [
      { id: "groms", label: "Groms (13 and under)" },
      { id: "open", label: "Open" },
      { id: "pro", label: "Expert" },
    ],
    criteria: STANDARD_CRITERIA,
    runs: 2,
    scoring: "best-run",
    heatSize: 6,
    heatMinutes: 12,
    finalCut: 4,
  },
  {
    id: "jam-session",
    name: "Open jam session",
    blurb:
      "One open division, three runs each, your best two runs added. No final: a relaxed afternoon.",
    divisions: [{ id: "open", label: "Open" }],
    criteria: STANDARD_CRITERIA.slice(0, 3),
    runs: 3,
    scoring: "best-two",
    heatSize: 8,
    heatMinutes: 15,
    finalCut: 0,
  },
  {
    id: "youth",
    name: "Youth progression jam",
    blurb:
      "Beginner and intermediate boards with a lighter panel mark: execution and progression count most.",
    divisions: [
      { id: "beginner", label: "Beginner" },
      { id: "intermediate", label: "Intermediate" },
    ],
    criteria: [
      {
        id: "execution",
        label: "Execution",
        hint: "Clean, in control",
        weight: 3,
      },
      {
        id: "progression",
        label: "Progression",
        hint: "Tried something new",
        weight: 3,
      },
      { id: "style", label: "Style", hint: "Looked good doing it", weight: 1 },
    ],
    runs: 2,
    scoring: "best-run",
    heatSize: 8,
    heatMinutes: 10,
    finalCut: 0,
  },
];

export const templateById = (
  id: string,
  custom: readonly Template[] = [],
): Template | undefined => [...TEMPLATES, ...custom].find((t) => t.id === id);

export const DEMO_STAGES = ["before", "live", "finished"] as const;
export type DemoStage = (typeof DEMO_STAGES)[number];
