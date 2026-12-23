/**
 * **Sesh Wars: Local Competitions** (M2268). Real-world mountain competitions
 * run by resorts, ski shops, clubs and independent organizers.
 *
 * Everything here is plain data. Leaderboards, standings, awards and highlights
 * are **derived on read, never stored** (the same rule as Snow Day's table), so
 * a corrected score or a withdrawn rider can never leave a stale table behind.
 */

export const SPORTS = ["ski", "snowboard"] as const;
export type Sport = (typeof SPORTS)[number];

export const DIVISIONS = ["beginner", "intermediate", "expert"] as const;
export type Division = (typeof DIVISIONS)[number];

export const DISCIPLINES = [
  "rail-jam",
  "slopestyle",
  "big-air",
  "style-session",
  "moguls",
  "slalom",
  "giant-slalom",
  "skier-cross",
  "photo-contest",
  "other",
] as const;
export type Discipline = (typeof DISCIPLINES)[number];

/** How the winner is decided. */
export const METHODS = ["judged", "community", "blended", "timed"] as const;
export type Method = (typeof METHODS)[number];

export type Format = "individual" | "team";

export type OrganizerKind = "resort" | "ski-shop" | "club" | "independent";

/**
 * A competition's life. Only `approved` and later are announced; `draft` and
 * `proposed` are visible to their organizer (and to a visitor, labelled, when
 * the record is a published proposal such as the SilverStar demonstration).
 */
export const STATUSES = [
  "draft",
  "proposed",
  "approved",
  "open",
  "live",
  "complete",
  "cancelled",
] as const;
export type Status = (typeof STATUSES)[number];

/** Money is whole cents. Passport moves none: see `Payment`. */
export interface Fee {
  readonly cents: number;
  readonly currency: "CAD" | "USD";
  /** What an organizer promises on refunds; required before a fee can open. */
  readonly refundPolicy: string;
  /** How a rider pays the organizer (e-transfer, at the desk). Not collected here. */
  readonly howToPay: string;
}

export interface Safety {
  /** Helmets are required in every Sesh Wars competition; this is not a switch. */
  readonly helmetRequired: true;
  /** Who is the first-aid / ski-patrol contact for the event. */
  readonly firstAid: string;
  /** The course or feature is inspected before riders use it. */
  readonly courseInspection: boolean;
  /** The organizer confirms insurance / the resort's sanction covers the event. */
  readonly insuranceConfirmed: boolean;
}

/**
 * A resort's permission to hold the event on its hill. Passport does not hold
 * this: the organizer records who gave it and a reference to it, and the event
 * cannot be announced without it.
 */
export interface Permission {
  readonly status: "not-asked" | "requested" | "granted";
  readonly by?: string;
  readonly ref?: string;
}

/**
 * **Official timing.** There is no stopwatch in Passport. Times come from a
 * named timekeeper on a resort-run course and are entered or imported by the
 * organizer (`parseTimingCsv`). The rule that speed is never timed on a public
 * run (M2266) is why `sanctioned` and `permission` gate a timed event.
 */
export interface Timing {
  readonly timekeeper: string;
  readonly course: string;
  /** The timing system or software the export came from, if any. */
  readonly system?: string;
  /** The course is a designated, resort-run, sanctioned race course. */
  readonly sanctioned: boolean;
  readonly runs: number;
}

export interface Sponsor {
  readonly id: string;
  readonly name: string;
  /** "title" | "prize" | "community"; a label, not a ranking. */
  readonly tier: "title" | "prize" | "community";
  readonly url?: string;
  /** The sponsor has agreed to be named. Nobody is named without it. */
  readonly confirmed: boolean;
}

export interface Prize {
  readonly id: string;
  readonly title: string;
  /** Finishing place in a division, the community pick, or everyone who rode. */
  readonly for:
    "place-1" | "place-2" | "place-3" | "community" | "participation";
  readonly sponsorId?: string;
  /** Said in words by the organizer; Passport never invents a value. */
  readonly value?: string;
}

export interface Approval {
  /** The person who is authorised to announce this event. */
  readonly by: string;
  readonly at: string;
  /** The organizer has also approved paid registration. */
  readonly paidApproved: boolean;
}

export interface Competition {
  readonly id: string;
  /** The Snow Day mountain id (`domain/snow/mountains.ts`). */
  readonly mountainId: string;
  readonly title: string;
  readonly blurb: string;
  readonly discipline: Discipline;
  readonly method: Method;
  readonly format: Format;
  /** Team events: members per team, and how many results count toward the team. */
  readonly team?: { min: number; max: number; counting: number };
  readonly sports: readonly Sport[];
  readonly divisions: readonly Division[];
  /** Inclusive `YYYY-MM-DD`. */
  readonly date: string;
  readonly startTime?: string;
  readonly registrationOpens: string;
  readonly registrationCloses: string;
  readonly capacity?: number;
  /** The resort-designated feature or course, in the organizer's words. */
  readonly venue: string;
  readonly organizer: {
    readonly name: string;
    readonly kind: OrganizerKind;
    /** Only the organizer sees this; it never leaves the organizer's device. */
    readonly contact?: string;
  };
  readonly fee: Fee;
  /** Under-18s may ride only if the organizer says so (guardian consent follows). */
  readonly allowMinors: boolean;
  readonly waiver: string;
  readonly safety: Safety;
  readonly permission: Permission;
  readonly timing?: Timing;
  /** Judged methods: the named panel. */
  readonly judges: readonly string[];
  /** Weight of the panel in a blended score, 0–100. */
  readonly judgedPct: number;
  readonly sponsors: readonly Sponsor[];
  readonly prizes: readonly Prize[];
  /** `2026-27`: the season a result counts toward. */
  readonly season: string;
  /** A series ties events into one standings table (e.g. a mountain's tour). */
  readonly series?: string;
  readonly status: Status;
  readonly approval?: Approval;
  /** The organizer has confirmed the results; before then a table is provisional. */
  readonly resultsOfficial: boolean;
  /** Fictional or proposed: shown with its label, never as a real event. */
  readonly demo: boolean;
}

export type AgeBand = "adult" | "teen" | "child";

export type PaymentState = "none" | "due" | "paid" | "waived" | "refunded";

export interface Registration {
  readonly id: string;
  readonly competitionId: string;
  /** A rider's chosen display name. */
  readonly name: string;
  /** Stable per person, for seasonal standings (a normalised name + age band). */
  readonly personKey: string;
  readonly ageBand: AgeBand;
  readonly guardian?: { readonly name: string; readonly consent: true };
  readonly sport: Sport;
  readonly division: Division;
  readonly teamName?: string;
  readonly bib?: number;
  /** Organizer-only, on-device. */
  readonly contact?: string;
  readonly waiverAccepted: true;
  /** The device's voter token, so a rider can never vote for themselves. */
  readonly voter?: string;
  /** Photos and clips of this rider may appear in the gallery and highlights. */
  readonly mediaConsent: boolean;
  readonly payment: PaymentState;
  readonly status: "registered" | "waitlist" | "checked-in" | "withdrawn";
  readonly createdAt: string;
  readonly demo?: boolean;
}

export interface Entry {
  readonly id: string;
  readonly competitionId: string;
  readonly regId: string;
  readonly kind: "photo" | "video";
  /** A JPEG data URL; a video's clip is not uploaded, its still frame is. */
  readonly image: string;
  readonly caption: string;
  readonly status: "pending" | "approved" | "rejected";
  readonly createdAt: string;
  readonly demo?: boolean;
}

export interface Score {
  readonly id: string;
  readonly competitionId: string;
  readonly regId: string;
  readonly judge: string;
  readonly run: number;
  /** 0–10, one decimal. */
  readonly value: number;
}

export interface Vote {
  readonly competitionId: string;
  readonly entryId: string;
  /** An opaque per-device voter token; never a name. */
  readonly voter: string;
}

export type TimeStatus = "ok" | "dnf" | "dns" | "dsq";

export interface TimedResult {
  readonly id: string;
  readonly competitionId: string;
  readonly regId: string;
  readonly run: number;
  /** Hundredths of a second; null unless `ok`. */
  readonly cs: number | null;
  readonly status: TimeStatus;
  readonly source: "import" | "manual";
}

/** Everything the tables are derived from. */
export interface CompetitionData {
  readonly regs: readonly Registration[];
  readonly entries: readonly Entry[];
  readonly scores: readonly Score[];
  readonly votes: readonly Vote[];
  readonly results: readonly TimedResult[];
}

export const EMPTY_DATA: CompetitionData = {
  regs: [],
  entries: [],
  scores: [],
  votes: [],
  results: [],
};
