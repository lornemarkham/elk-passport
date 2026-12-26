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
  /** Age band, in years on the day of the event. Absent = no age rule. */
  readonly minAge?: number;
  readonly maxAge?: number;
  readonly skill?: "beginner" | "intermediate" | "expert" | "open";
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
  readonly status: "registered" | "checked-in" | "withdrawn" | "waitlisted";
  /** Fictional rider in the demonstration; always labelled. */
  readonly demo?: boolean;
  /** Event management (M2270). All optional: a pilot-era rider has none. */
  /** `YYYY-MM-DD`. Organizer-only. */
  readonly birthDate?: string;
  /** Age on the day of the event, worked out at registration. */
  readonly age?: number;
  readonly guardian?: Guardian;
  readonly waiver?: WaiverSignature;
  readonly payment?: Payment;
  readonly registeredAt?: string;
}

export interface Guardian {
  readonly name: string;
  readonly relationship: string;
  /** Where reminders for a minor go. Organizer-only. */
  readonly contact: string;
  readonly consentAt: string;
  readonly signedName: string;
}

export interface WaiverSignature {
  /** The version of the organizer-approved text that was shown. */
  readonly version: number;
  readonly signedName: string;
  readonly at: string;
  /** Recorded in person at the desk rather than online. */
  readonly atDesk?: boolean;
}

export type PayState =
  "none" | "unpaid" | "paid" | "part-refunded" | "refunded" | "waived";

export interface PayLine {
  readonly at: string;
  readonly kind: "paid" | "refund" | "waived" | "note";
  readonly cents: number;
  readonly note: string;
}

/** What the organizer has recorded. Passport moves no money. */
export interface Payment {
  readonly state: PayState;
  readonly dueCents: number;
  readonly paidCents: number;
  readonly refundedCents: number;
  readonly history: readonly PayLine[];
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
  /** Management (M2270): the pipeline behind the name. */
  readonly stage?: "prospect" | "pitched" | "confirmed" | "declined";
  readonly valueCents?: number;
  readonly contact?: string;
  readonly deliverables?: string;
  readonly delivered?: boolean;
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
  /** Event management (M2270). Absent on a pilot-era event: no gates apply. */
  readonly mgmt?: Management;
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
      { id: "groms", label: "Groms (13 and under)", maxAge: 13 },
      { id: "open", label: "Open", minAge: 14, skill: "intermediate" },
      { id: "pro", label: "Expert", minAge: 14, skill: "expert" },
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
      { id: "beginner", label: "Beginner", skill: "beginner" },
      { id: "intermediate", label: "Intermediate", skill: "intermediate" },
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

/**
 * `start` (M2283) is the coordinator walk-through's first step: the sample
 * event set up (judges, waiver, fee, safety) but not yet open, nobody
 * registered, so every step of the day is the coordinator's own tap.
 */
export const DEMO_STAGES = ["start", "before", "live", "finished"] as const;
export type DemoStage = (typeof DEMO_STAGES)[number];

// ------------------------------------------------------- management

export type Currency = "CAD" | "USD";

export interface Fee {
  readonly cents: number;
  readonly currency: Currency;
  /** How riders pay the organizer. Passport collects nothing. */
  readonly howToPay: string;
  readonly refundPolicy: string;
  /** Last day (`YYYY-MM-DD`) for a full refund. */
  readonly fullRefundUntil?: string;
  /** After that day, this share of the fee comes back (0 to 100). */
  readonly refundPercentAfter: number;
}

export interface Waiver {
  readonly text: string;
  /** Goes up every time the text changes; a signature names the version. */
  readonly version: number;
  readonly approvedBy?: string;
  readonly approvedAt?: string;
}

export type VolunteerRole =
  | "head-judge"
  | "judge"
  | "scorer"
  | "check-in"
  | "announcer"
  | "first-aid"
  | "feature-crew"
  | "gate";

export type VolunteerStatus = "invited" | "confirmed" | "declined";

export interface Volunteer {
  readonly id: string;
  readonly name: string;
  readonly contact?: string;
  readonly role: VolunteerRole;
  /** Free text, e.g. `12:00 to 15:00`. */
  readonly shift: string;
  readonly status: VolunteerStatus;
  /** The judge-panel entry made for this person. */
  readonly judgeId?: string;
}

export interface Need {
  readonly role: VolunteerRole;
  readonly count: number;
}

export interface Message {
  readonly id: string;
  /** The reminder this answers, so it is never sent twice by accident. */
  readonly key: string;
  readonly subject: string;
  readonly body: string;
  readonly audience: string;
  readonly recipients: number;
  readonly sentAt: string;
  readonly sentBy: string;
}

export interface FeedbackEntry {
  readonly id: string;
  readonly at: string;
  readonly who: "rider" | "spectator" | "volunteer" | "parent";
  readonly rating: 1 | 2 | 3 | 4 | 5;
  readonly wouldReturn: boolean;
  readonly liked?: string;
  readonly better?: string;
}

export interface Attendance {
  readonly id: string;
  readonly at: string;
  /** First name or nickname only. */
  readonly name?: string;
  readonly party: number;
}

export interface Recurrence {
  readonly every: "week" | "two-weeks" | "month";
  /** The event this one was repeated from. */
  readonly fromEventId?: string;
}

export interface Management {
  readonly organizer: string;
  readonly contactEmail?: string;
  /** Whole-event cap and per-division caps. `null` = no limit. */
  readonly capacityTotal: number | null;
  readonly capacityByDivision: Readonly<Record<string, number>>;
  /** `YYYY-MM-DD`; absent = not set. */
  readonly regOpens?: string;
  readonly regCloses?: string;
  /** Under this age, a guardian must consent. */
  readonly minorAge: number;
  readonly fee: Fee;
  readonly waiver: Waiver;
  /** Offer a freed spot to the waitlist on its own. Default: the organizer taps. */
  readonly autoPromote: boolean;
  readonly selfCheckIn: boolean;
  /**
   * The safety floor the shared announcement gate asks for (M2271). Absent =
   * not confirmed. First aid is a confirmed "first-aid" volunteer, or named here.
   */
  readonly safety?: {
    readonly firstAid?: string;
    readonly courseInspection: boolean;
    readonly insuranceConfirmed: boolean;
  };
  /** The organizer's approval to list the event publicly. */
  readonly listing?: {
    readonly approvedBy: string;
    readonly approvedAt: string;
    readonly permissionRef: string;
  };
  readonly volunteers: readonly Volunteer[];
  readonly needs: readonly Need[];
  readonly messages: readonly Message[];
  readonly feedback: readonly FeedbackEntry[];
  readonly attendance: readonly Attendance[];
  readonly recurrence?: Recurrence;
}
