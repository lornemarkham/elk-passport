import { checkName } from "@/domain/snow/sesh/safety";
import {
  addJudge,
  audit,
  checkIn,
  registerRider,
  withdraw,
} from "./operations";
import type { Out } from "./operations";
import { boards } from "./scoring";
import type {
  Attendance,
  Currency,
  Division,
  FeedbackEntry,
  Fee,
  Guardian,
  Management,
  Message,
  Need,
  PayLine,
  Payment,
  RailEvent,
  Rider,
  ScoreEntry,
  Sport,
  Sponsor,
  Volunteer,
  VolunteerRole,
  VolunteerStatus,
} from "./types";
import { announceIssues } from "@/domain/competitions/announce";

/**
 * **Event management** (M2270): everything an organizer does around the
 * competition itself: who may enter, how many, who has signed and paid, who
 * turned up, who is helping, what to tell people, and what happened.
 *
 * Like `operations.ts`, every function takes an event and returns the next one
 * or a sentence saying why not. The organizer stays in control: nothing here
 * lists an event, promotes a rider, refunds, or sends a message by itself. And
 * **Passport moves no money and sends nothing**: a payment is a record the
 * organizer makes; a reminder is a message the organizer copies or sends from
 * their own mail and then marks sent.
 */

const ok = (event: RailEvent): Out => ({ ok: true, event });
const no = (error: string): Out => ({ ok: false, error });

const isDate = (s: string | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export const MIN_WAIVER = 120;

// ------------------------------------------------------------ defaults

/**
 * Template wording so a coordinator has something to react to. It is **not
 * legal advice**: the resort's own waiver, reviewed by whoever insures the
 * event, replaces it before the organizer approves it.
 */
export const WAIVER_DRAFT =
  "TEMPLATE WORDING, REPLACE WITH THE RESORT'S OWN WAIVER. I understand that terrain park riding and competing carry real risk of serious injury. I will inspect features before I use them, ride within my ability, wear a helmet, and follow the instructions of event staff and ski patrol. I release the organizer and the resort as far as the law allows. If I am under the age of majority, my parent or guardian has read this and consents.";

export function defaultMgmt(organizer = "Organizer"): Management {
  return {
    organizer,
    capacityTotal: null,
    capacityByDivision: {},
    minorAge: 18,
    fee: {
      cents: 0,
      currency: "CAD",
      howToPay: "",
      refundPolicy: "",
      refundPercentAfter: 0,
    },
    waiver: { text: WAIVER_DRAFT, version: 1 },
    autoPromote: false,
    selfCheckIn: true,
    volunteers: [],
    needs: DEFAULT_NEEDS,
    messages: [],
    feedback: [],
    attendance: [],
  };
}

export const DEFAULT_NEEDS: readonly Need[] = [
  { role: "judge", count: 3 },
  { role: "check-in", count: 2 },
  { role: "first-aid", count: 1 },
  { role: "announcer", count: 1 },
  { role: "feature-crew", count: 2 },
];

export const ROLE_LABEL: Record<VolunteerRole, string> = {
  "head-judge": "Head judge",
  judge: "Judge",
  scorer: "Scorer",
  "check-in": "Check-in desk",
  announcer: "Announcer",
  "first-aid": "First aid / patrol liaison",
  "feature-crew": "Feature crew (raking, setup)",
  gate: "Gate / spectator host",
};

/** The event's management record, with sensible empties for a pilot-era event. */
export function mgmtOf(e: RailEvent): Management {
  return e.mgmt ?? defaultMgmt();
}

/** A pilot-era event has no management record, so no gate applies to it. */
export const isManaged = (e: RailEvent): boolean => !!e.mgmt;

const withMgmt = (e: RailEvent, patch: Partial<Management>): RailEvent => ({
  ...e,
  mgmt: { ...mgmtOf(e), ...patch },
});

/** Give a pilot-era event a management record. */
export function manage(e: RailEvent, organizer: string, now: string): Out {
  if (e.mgmt) return ok(e);
  return ok(
    audit(
      { ...e, mgmt: defaultMgmt(organizer) },
      organizer,
      "Event management switched on",
      now,
    ),
  );
}

// -------------------------------------------------------------- setup

export function ageOn(birthDate: string, day: string): number | null {
  if (!isDate(birthDate) || !isDate(day)) return null;
  const [by, bm, bd] = birthDate.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  if (by > y || by < 1900) return null;
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age--;
  return age >= 0 ? age : null;
}

export function setCapacity(
  e: RailEvent,
  total: number | null,
  byDivision: Record<string, number>,
  now: string,
): Out {
  if (total !== null && (!Number.isInteger(total) || total < 1 || total > 500))
    return no("The whole-event limit is 1 to 500, or leave it blank.");
  const clean: Record<string, number> = {};
  for (const d of e.divisions) {
    const v = byDivision[d.id];
    if (v === undefined || v === null || Number.isNaN(v)) continue;
    if (!Number.isInteger(v) || v < 1 || v > 200)
      return no(`${d.label}: the limit is 1 to 200, or leave it blank.`);
    clean[d.id] = v;
  }
  return ok(
    audit(
      withMgmt(e, { capacityTotal: total, capacityByDivision: clean }),
      "Organizer",
      "Capacity changed",
      now,
    ),
  );
}

export function setFee(e: RailEvent, f: Fee, now: string): Out {
  if (!Number.isInteger(f.cents) || f.cents < 0 || f.cents > 100_000)
    return no("The entry fee is $0 to $1,000.");
  if (f.refundPercentAfter < 0 || f.refundPercentAfter > 100)
    return no("The refund share is 0 to 100 percent.");
  if (f.fullRefundUntil && !isDate(f.fullRefundUntil))
    return no("The full-refund date looks like 2027-02-14.");
  return ok(
    audit(
      withMgmt(e, { fee: f }),
      "Organizer",
      f.cents ? `Entry fee set to ${money(f.cents, f.currency)}` : "Free entry",
      now,
    ),
  );
}

export function setRegistrationWindow(
  e: RailEvent,
  opens: string | undefined,
  closes: string | undefined,
  now: string,
): Out {
  if (opens && !isDate(opens)) return no("Opening date looks like 2027-02-01.");
  if (closes && !isDate(closes))
    return no("Closing date looks like 2027-02-12.");
  if (opens && closes && closes < opens)
    return no("Registration closes before it opens.");
  if (closes && closes > e.date)
    return no("Registration has to close by the event day.");
  return ok(
    audit(
      withMgmt(e, {
        regOpens: opens || undefined,
        regCloses: closes || undefined,
      }),
      "Organizer",
      "Registration window changed",
      now,
    ),
  );
}

export function setPolicies(
  e: RailEvent,
  p: {
    minorAge?: number;
    autoPromote?: boolean;
    selfCheckIn?: boolean;
    organizer?: string;
    contactEmail?: string;
  },
  now: string,
): Out {
  if (
    p.minorAge !== undefined &&
    (!Number.isInteger(p.minorAge) || p.minorAge < 13 || p.minorAge > 19)
  )
    return no("The age needing a guardian is 13 to 19.");
  return ok(
    audit(
      withMgmt(e, {
        ...(p.minorAge !== undefined ? { minorAge: p.minorAge } : {}),
        ...(p.autoPromote !== undefined ? { autoPromote: p.autoPromote } : {}),
        ...(p.selfCheckIn !== undefined ? { selfCheckIn: p.selfCheckIn } : {}),
        ...(p.organizer !== undefined ? { organizer: p.organizer.trim() } : {}),
        ...(p.contactEmail !== undefined
          ? { contactEmail: p.contactEmail.trim() || undefined }
          : {}),
      }),
      "Organizer",
      "Event policies changed",
      now,
    ),
  );
}

export function setDivisions(
  e: RailEvent,
  divisions: readonly Division[],
  now: string,
): Out {
  if (divisions.length === 0) return no("Keep at least one division.");
  if (e.riders.some((r) => !divisions.some((d) => d.id === r.divisionId)))
    return no("A division with riders in it can't be removed.");
  for (const d of divisions) {
    if (d.label.trim().length < 2) return no("Every division needs a name.");
    if (d.minAge !== undefined && d.maxAge !== undefined && d.maxAge < d.minAge)
      return no(`${d.label}: the oldest age is below the youngest.`);
  }
  return ok(audit({ ...e, divisions }, "Organizer", "Divisions changed", now));
}

/** The division a rider of this age and skill would sit in, for a helpful error. */
export function suggestDivision(
  e: RailEvent,
  age: number | null,
): Division | undefined {
  if (age === null) return undefined;
  return e.divisions.find(
    (d) =>
      ageFits(d, age) && (d.minAge !== undefined || d.maxAge !== undefined),
  );
}

export const ageFits = (d: Division, age: number): boolean =>
  (d.minAge === undefined || age >= d.minAge) &&
  (d.maxAge === undefined || age <= d.maxAge);

export function ageBandWords(d: Division): string {
  if (d.minAge !== undefined && d.maxAge !== undefined)
    return `ages ${d.minAge} to ${d.maxAge}`;
  if (d.maxAge !== undefined) return `${d.maxAge} and under`;
  if (d.minAge !== undefined) return `${d.minAge} and over`;
  return "all ages";
}

// -------------------------------------------------------------- waiver

export function setWaiverText(e: RailEvent, text: string, now: string): Out {
  const t = text.trim();
  if (t.length < MIN_WAIVER)
    return no(
      "The waiver is too short to be one. Paste the resort's wording; Passport doesn't write legal text for you.",
    );
  const m = mgmtOf(e);
  if (t === m.waiver.text) return ok(e);
  return ok(
    audit(
      withMgmt(e, { waiver: { text: t, version: m.waiver.version + 1 } }),
      "Organizer",
      `Waiver changed (version ${m.waiver.version + 1}), approval cleared`,
      now,
    ),
  );
}

export function approveWaiver(e: RailEvent, by: string, now: string): Out {
  const m = mgmtOf(e);
  const who = by.trim();
  if (who.length < 2) return no("Put your name to approve the waiver.");
  if (m.waiver.text.startsWith("TEMPLATE WORDING"))
    return no(
      "This is still the template wording. Replace it with the resort's waiver first.",
    );
  if (m.waiver.text.trim().length < MIN_WAIVER)
    return no("The waiver is too short to approve.");
  return ok(
    audit(
      withMgmt(e, {
        waiver: { ...m.waiver, approvedBy: who, approvedAt: now },
      }),
      who,
      `Waiver version ${m.waiver.version} approved`,
      now,
    ),
  );
}

export const waiverApproved = (e: RailEvent): boolean =>
  !isManaged(e) || !!mgmtOf(e).waiver.approvedBy;

export type WaiverState =
  "done" | "missing" | "needs-guardian" | "outdated" | "n/a";

export function isMinor(e: RailEvent, r: Pick<Rider, "age">): boolean {
  return r.age !== undefined && r.age < mgmtOf(e).minorAge;
}

/**
 * A minor for public display: their stated age is under the guardian age, or
 * their division only takes riders under it (Groms), so a pilot-era or demo
 * rider without a birth date is still protected.
 */
export function isPublicMinor(
  e: RailEvent,
  r: Pick<Rider, "age" | "divisionId">,
): boolean {
  if (isMinor(e, r)) return true;
  const d = e.divisions.find((x) => x.id === r.divisionId);
  return d?.maxAge !== undefined && d.maxAge < mgmtOf(e).minorAge;
}

/**
 * The name a public page prints. Same rule as the M2268 competitions
 * `publicName`: an adult is the name they chose, a minor is first name only,
 * so a child is never findable by full name on a public leaderboard.
 */
export function publicRiderName(
  e: RailEvent,
  r: Pick<Rider, "name" | "age" | "divisionId">,
): string {
  if (!isPublicMinor(e, r)) return r.name;
  return r.name.trim().split(/\s+/)[0] ?? r.name;
}

/**
 * The event as a public page may hold it: minors by first name, and none of
 * the organizer-only fields (contact, birth date, guardian, waiver, payment).
 */
export function publicEvent(e: RailEvent): RailEvent {
  return {
    ...e,
    riders: e.riders.map((r) => ({
      id: r.id,
      name: publicRiderName(e, r),
      sport: r.sport,
      divisionId: r.divisionId,
      bib: r.bib,
      hometown: isPublicMinor(e, r) ? undefined : r.hometown,
      bio: r.bio,
      waiverAccepted: r.waiverAccepted,
      status: r.status,
      demo: r.demo,
    })),
  };
}

export function waiverState(e: RailEvent, r: Rider): WaiverState {
  if (!isManaged(e)) return "n/a";
  if (r.status === "withdrawn") return "n/a";
  if (!r.waiver) return "missing";
  if (isMinor(e, r) && !r.guardian) return "needs-guardian";
  if (r.waiver.version !== mgmtOf(e).waiver.version) return "outdated";
  return "done";
}

/** Sign the waiver (and, for a minor, the guardian's consent) after registering. */
export function signWaiver(
  e: RailEvent,
  riderId: string,
  s: { signedName: string; guardian?: Omit<Guardian, "consentAt"> },
  now: string,
  atDesk = false,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  const m = mgmtOf(e);
  if (!m.waiver.approvedBy)
    return no("The organizer hasn't approved the waiver yet.");
  const name = s.signedName.trim();
  if (name.length < 2) return no("Type your full name to sign.");
  let guardian = r.guardian;
  if (isMinor(e, r)) {
    const g = s.guardian;
    if (!g || g.name.trim().length < 2 || !g.contact.trim())
      return no(
        `A parent or guardian signs for anyone under ${m.minorAge}: their name and a way to reach them.`,
      );
    if (g.signedName.trim().length < 2)
      return no("The guardian types their full name to give consent.");
    guardian = {
      name: g.name.trim(),
      relationship: g.relationship.trim() || "Parent or guardian",
      contact: g.contact.trim(),
      signedName: g.signedName.trim(),
      consentAt: now,
    };
  }
  return ok(
    audit(
      {
        ...e,
        riders: e.riders.map((x) =>
          x.id === riderId
            ? {
                ...x,
                guardian,
                waiver: {
                  version: m.waiver.version,
                  signedName: name,
                  at: now,
                  ...(atDesk ? { atDesk: true } : {}),
                },
              }
            : x,
        ),
      },
      r.name,
      guardian
        ? `Waiver signed, guardian consent from ${guardian.name}`
        : "Waiver signed",
      now,
    ),
  );
}

// ------------------------------------------------------------ capacity

export interface Spots {
  readonly taken: number;
  readonly cap: number | null;
  readonly left: number | null;
  readonly waitlist: number;
}

const holdsSpot = (r: Rider) =>
  r.status === "registered" || r.status === "checked-in";

export function spotsIn(e: RailEvent, divisionId: string): Spots {
  const cap = mgmtOf(e).capacityByDivision[divisionId] ?? null;
  const taken = e.riders.filter(
    (r) => r.divisionId === divisionId && holdsSpot(r),
  ).length;
  return {
    taken,
    cap,
    left: cap === null ? null : Math.max(0, cap - taken),
    waitlist: e.riders.filter(
      (r) => r.divisionId === divisionId && r.status === "waitlisted",
    ).length,
  };
}

export function spotsTotal(e: RailEvent): Spots {
  const cap = mgmtOf(e).capacityTotal;
  const taken = e.riders.filter(holdsSpot).length;
  return {
    taken,
    cap,
    left: cap === null ? null : Math.max(0, cap - taken),
    waitlist: e.riders.filter((r) => r.status === "waitlisted").length,
  };
}

/** May one more rider take a place in this division right now? */
export function hasRoom(e: RailEvent, divisionId: string): boolean {
  const d = spotsIn(e, divisionId);
  const t = spotsTotal(e);
  return (d.left === null || d.left > 0) && (t.left === null || t.left > 0);
}

export function waitlistOrder(e: RailEvent, divisionId?: string): Rider[] {
  return e.riders
    .filter(
      (r) =>
        r.status === "waitlisted" &&
        (divisionId === undefined || r.divisionId === divisionId),
    )
    .sort(
      (a, b) =>
        (a.registeredAt ?? "").localeCompare(b.registeredAt ?? "") ||
        a.bib - b.bib,
    );
}

export function waitlistPosition(e: RailEvent, riderId: string): number {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return 0;
  return waitlistOrder(e, r.divisionId).findIndex((x) => x.id === riderId) + 1;
}

export type RegWindow = "not-yet" | "open" | "closed";

export function registrationWindow(e: RailEvent, today: string): RegWindow {
  const m = mgmtOf(e);
  if (e.status === "complete") return "closed";
  if (m.regOpens && today < m.regOpens) return "not-yet";
  if (m.regCloses && today > m.regCloses) return "closed";
  // M2283: the sample event in setup is not open either, so the walk-through's
  // "Open registration" step means something; a real event in setup opens once
  // it is listed (the announcement gate) or the organizer opens it.
  if (isManaged(e) && e.status === "setup" && (e.demo || !m.listing))
    return "not-yet";
  return "open";
}

// -------------------------------------------------------- registration

export interface Registration {
  readonly name: string;
  readonly sport: Sport;
  readonly divisionId: string;
  readonly birthDate?: string;
  readonly hometown?: string;
  readonly bio?: string;
  readonly contact?: string;
  /** The rider types their name to accept the waiver. Absent at the desk = pending. */
  readonly signedName?: string;
  readonly guardian?: Omit<Guardian, "consentAt">;
  readonly demo?: boolean;
}

export interface RegisterOpts {
  /** The organizer at the desk: the window and age rules can be set aside. */
  readonly desk?: boolean;
  readonly today: string;
}

const dueFor = (e: RailEvent): Payment => {
  const cents = mgmtOf(e).fee.cents;
  return {
    state: cents > 0 ? "unpaid" : "none",
    dueCents: cents,
    paidCents: 0,
    refundedCents: 0,
    history: [],
  };
};

/**
 * Register a rider with everything the organizer needs from them: age, waiver,
 * guardian consent for a minor, and a place or a waitlist spot. Online
 * registration holds to the rules; the desk may set the window and age rules
 * aside and may take a rider whose waiver is still to come (it shows up as
 * needing attention).
 */
export function register(
  e: RailEvent,
  d: Registration,
  id: string,
  now: string,
  o: RegisterOpts,
): Out {
  const m = mgmtOf(e);
  if (!o.desk) {
    const w = registrationWindow(e, o.today);
    if (w === "not-yet")
      return no(
        m.regOpens && o.today < m.regOpens
          ? `Registration opens ${m.regOpens}.`
          : "Registration isn't open yet: the organizer hasn't published this event.",
      );
    if (w === "closed") return no("Registration is closed.");
    if (!m.waiver.approvedBy && isManaged(e))
      return no("Registration opens once the organizer approves the waiver.");
  }
  const division = e.divisions.find((x) => x.id === d.divisionId);
  if (!division) return no("Pick a division.");
  let age: number | null = null;
  if (d.birthDate) {
    age = ageOn(d.birthDate, e.date);
    if (age === null) return no("Birth date looks like 2012-03-27.");
  } else if (!o.desk && isManaged(e))
    return no("Add your birth date: it decides your division and the waiver.");
  if (age !== null && !ageFits(division, age) && !o.desk) {
    const fit = suggestDivision(e, age);
    return no(
      `${division.label} is for ${ageBandWords(division)}; you'll be ${age} on the day.${fit ? ` Try ${fit.label}.` : ""}`,
    );
  }
  const minor = age !== null && age < m.minorAge;
  const signed = d.signedName?.trim() ?? "";
  if (!o.desk || signed) {
    if (isManaged(e) && signed.length < 2)
      return no("Type your full name to accept the waiver.");
    if (minor && !o.desk) {
      const g = d.guardian;
      if (!g || g.name.trim().length < 2 || !g.contact.trim())
        return no(
          `Riders under ${m.minorAge} need a parent or guardian: their name and a way to reach them.`,
        );
      if (g.signedName.trim().length < 2)
        return no("The guardian types their full name to give consent.");
    }
  }
  const out = registerRider(
    e,
    {
      name: d.name,
      sport: d.sport,
      divisionId: d.divisionId,
      hometown: d.hometown,
      bio: d.bio,
      contact: d.contact,
      waiverAccepted: true,
      demo: d.demo,
    },
    id,
    now,
  );
  if (!out.ok) return out;
  const waitlisted = !hasRoom(e, d.divisionId);
  const g: Guardian | undefined =
    minor && d.guardian && d.guardian.name.trim() && signed
      ? {
          name: d.guardian.name.trim(),
          relationship: d.guardian.relationship.trim() || "Parent or guardian",
          contact: d.guardian.contact.trim(),
          signedName: d.guardian.signedName.trim(),
          consentAt: now,
        }
      : undefined;
  const next: RailEvent = {
    ...out.event,
    riders: out.event.riders.map((r) =>
      r.id === id
        ? {
            ...r,
            status: waitlisted ? "waitlisted" : "registered",
            birthDate: d.birthDate || undefined,
            age: age ?? undefined,
            guardian: g,
            waiver:
              isManaged(e) && signed
                ? {
                    version: m.waiver.version,
                    signedName: signed,
                    at: now,
                    ...(o.desk ? { atDesk: true } : {}),
                  }
                : undefined,
            payment: isManaged(e) ? dueFor(e) : undefined,
            registeredAt: now,
          }
        : r,
    ),
  };
  return ok(
    waitlisted
      ? audit(next, d.name.trim(), `Full: waitlisted in ${division.label}`, now)
      : next,
  );
}

/** Give a freed place to a waitlisted rider. The organizer does this, or turns on auto. */
export function promote(
  e: RailEvent,
  riderId: string,
  now: string,
  by = "Organizer",
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r || r.status !== "waitlisted")
    return no("They aren't on the waitlist.");
  if (!hasRoom(e, r.divisionId))
    return no("There is no free place in that division yet.");
  return ok(
    audit(
      {
        ...e,
        riders: e.riders.map((x) =>
          x.id === riderId ? { ...x, status: "registered" as const } : x,
        ),
      },
      by,
      `Waitlist: ${r.name} offered a place`,
      now,
    ),
  );
}

/** Who would take the next free place in this division, if there is one. */
export function nextOnWaitlist(e: RailEvent, divisionId: string): Rider | null {
  if (!hasRoom(e, divisionId)) return null;
  return waitlistOrder(e, divisionId)[0] ?? null;
}

/** Withdraw someone, and fill the place from the waitlist if the organizer has asked for that. */
export function withdrawRider(e: RailEvent, riderId: string, now: string): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  const out = withdraw(e, riderId, now);
  if (!out.ok) return out;
  if (!mgmtOf(e).autoPromote || r.status === "waitlisted") return out;
  const nxt = nextOnWaitlist(out.event, r.divisionId);
  return nxt ? promote(out.event, nxt.id, now, "Auto-promote") : out;
}

// ------------------------------------------------------------ payments

export const money = (cents: number, currency: Currency = "CAD"): string =>
  `${currency === "USD" ? "US$" : "$"}${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;

const payOf = (e: RailEvent, r: Rider): Payment => r.payment ?? dueFor(e);

const setPay = (e: RailEvent, riderId: string, p: Payment): RailEvent => ({
  ...e,
  riders: e.riders.map((r) => (r.id === riderId ? { ...r, payment: p } : r)),
});

/** The organizer records money they collected themselves. */
export function recordPayment(
  e: RailEvent,
  riderId: string,
  a: { cents?: number; note: string },
  now: string,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  const p = payOf(e, r);
  const cents = a.cents ?? p.dueCents - p.paidCents;
  if (!Number.isInteger(cents) || cents <= 0)
    return no("Nothing to record: the amount is zero.");
  const paidCents = p.paidCents + cents;
  const line: PayLine = { at: now, kind: "paid", cents, note: a.note.trim() };
  const state = paidCents >= p.dueCents ? "paid" : p.state;
  return ok(
    audit(
      setPay(e, riderId, {
        ...p,
        paidCents,
        state: state === "unpaid" && paidCents > 0 ? "unpaid" : state,
        history: [...p.history, line],
      }),
      "Organizer",
      `Payment recorded for ${r.name}: ${money(cents, mgmtOf(e).fee.currency)}`,
      now,
    ),
  );
}

export function waiveFee(
  e: RailEvent,
  riderId: string,
  reason: string,
  now: string,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  if (reason.trim().length < 3) return no("Say why the fee is waived.");
  const p = payOf(e, r);
  return ok(
    audit(
      setPay(e, riderId, {
        ...p,
        state: "waived",
        history: [
          ...p.history,
          { at: now, kind: "waived", cents: p.dueCents, note: reason.trim() },
        ],
      }),
      "Organizer",
      `Fee waived for ${r.name}`,
      now,
    ),
  );
}

/**
 * What the policy says comes back if this rider withdraws today: all of it up
 * to the full-refund date, then the stated share. A suggestion; the organizer
 * decides, and can refund any amount up to what was paid.
 */
export function refundSuggestion(
  e: RailEvent,
  r: Rider,
  today: string,
): number {
  const f = mgmtOf(e).fee;
  const p = payOf(e, r);
  const net = p.paidCents - p.refundedCents;
  if (net <= 0) return 0;
  if (!f.fullRefundUntil || today <= f.fullRefundUntil) return net;
  return Math.min(net, Math.round((p.paidCents * f.refundPercentAfter) / 100));
}

/** The organizer records money they paid back. Never more than was paid. */
export function refund(
  e: RailEvent,
  riderId: string,
  cents: number,
  reason: string,
  now: string,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  const p = payOf(e, r);
  if (!Number.isInteger(cents) || cents <= 0) return no("Enter an amount.");
  if (cents > p.paidCents - p.refundedCents)
    return no(
      `Only ${money(p.paidCents - p.refundedCents, mgmtOf(e).fee.currency)} is left to refund.`,
    );
  if (reason.trim().length < 3) return no("Say why, for the record.");
  const refundedCents = p.refundedCents + cents;
  return ok(
    audit(
      setPay(e, riderId, {
        ...p,
        refundedCents,
        state: refundedCents >= p.paidCents ? "refunded" : "part-refunded",
        history: [
          ...p.history,
          { at: now, kind: "refund", cents, note: reason.trim() },
        ],
      }),
      "Organizer",
      `Refund recorded for ${r.name}: ${money(cents, mgmtOf(e).fee.currency)}`,
      now,
    ),
  );
}

export const isSettled = (e: RailEvent, r: Rider): boolean => {
  const s = payOf(e, r).state;
  return s === "none" || s === "paid" || s === "waived";
};

// ------------------------------------------------------------- check-in

/** A short code a rider shows or types: stable, no look-alike characters. */
export function checkInCode(e: Pick<RailEvent, "id">, r: Pick<Rider, "id">) {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (const c of `${e.id}:${r.id}`)
    h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += alphabet[(h >>> 0) % alphabet.length];
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  }
  return out;
}

/** What stands between this rider and the start line. Empty = ready. */
export function readiness(e: RailEvent, r: Rider): string[] {
  if (!isManaged(e)) return [];
  const out: string[] = [];
  const w = waiverState(e, r);
  if (w === "missing") out.push("Waiver not signed");
  if (w === "needs-guardian") out.push("Guardian consent needed");
  if (w === "outdated") out.push("Waiver changed since they signed");
  if (!isSettled(e, r)) out.push("Entry fee not paid");
  return out;
}

/**
 * The desk's check-in. Refuses while something is open, unless the organizer
 * says to let them through anyway (which is written in the audit trail).
 */
export function checkInGated(
  e: RailEvent,
  riderId: string,
  now: string,
  override = false,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("No such rider.");
  if (r.status === "waitlisted")
    return no("They're on the waitlist: offer them a place first.");
  const open = readiness(e, r);
  if (open.length && !override) return no(`${r.name}: ${open.join("; ")}.`);
  const out = checkIn(e, riderId, now);
  if (!out.ok || !open.length) return out;
  return ok(
    audit(out.event, "Organizer", `Let through with: ${open.join("; ")}`, now),
  );
}

/** The rider checks themselves in on their phone with the code from their profile. */
export function selfCheckIn(
  e: RailEvent,
  riderId: string,
  code: string,
  now: string,
  today: string,
): Out {
  const r = e.riders.find((x) => x.id === riderId);
  if (!r) return no("We can't find that rider.");
  if (!mgmtOf(e).selfCheckIn)
    return no("Check-in is at the desk for this event.");
  if (!e.demo && today !== e.date)
    return no(`Check-in opens on the day: ${e.date}.`);
  if (code.trim().toUpperCase() !== checkInCode(e, r))
    return no("That code isn't right. It's on your rider page.");
  if (r.status === "checked-in") return ok(e);
  if (r.status === "waitlisted")
    return no("You're on the waitlist; the organizer will message you.");
  const open = readiness(e, r);
  if (open.length)
    return no(`Please see the desk first: ${open.join("; ").toLowerCase()}.`);
  const out = checkIn(e, riderId, now);
  if (!out.ok) return out;
  return ok(audit(out.event, r.name, "Checked in on their phone", now));
}

// ------------------------------------------------------------- listing

/** Everything between this event and being shown to the public. Empty = approvable. */
/** Who is the first-aid / ski-patrol contact: named in safety, or a confirmed volunteer. */
export function firstAidContact(e: RailEvent): string {
  const m = mgmtOf(e);
  return (
    m.safety?.firstAid?.trim() ||
    m.volunteers.find((v) => v.role === "first-aid" && v.status === "confirmed")
      ?.name ||
    ""
  );
}

/**
 * What stands between the event and the public. The rules are the shared
 * Sesh Wars announcement gate (`competitions/announce.ts`), so a Rail Jam and
 * an M2268 competition ask the same questions. The resort's permission is
 * recorded at approval (`approveListing`), not here.
 */
export function listingIssues(e: RailEvent, today: string): string[] {
  const m = mgmtOf(e);
  return announceIssues(
    {
      title: e.title,
      venue: e.venue,
      organizer: m.organizer,
      date: e.date,
      divisions: e.divisions.length,
      registrationOpens: m.regOpens,
      registrationCloses: m.regCloses,
      waiver: {
        ready: !!m.waiver.approvedBy,
        issue: "Approve the waiver: your name on the resort's wording.",
      },
      safety: {
        firstAid: firstAidContact(e),
        courseInspection: !!m.safety?.courseInspection,
        insuranceConfirmed: !!m.safety?.insuranceConfirmed,
      },
      judged: true,
      judges: e.judges.length,
      paid: m.fee.cents > 0,
      refundPolicy: m.fee.refundPolicy,
      howToPay: m.fee.howToPay,
      unconfirmedSponsors: e.sponsors
        .filter((s) => !s.confirmed)
        .map((s) => s.name),
    },
    today,
  );
}

/** The organizer confirms the safety floor. Recorded on the audit trail. */
export function setSafety(
  e: RailEvent,
  p: {
    firstAid?: string;
    courseInspection?: boolean;
    insuranceConfirmed?: boolean;
  },
  by: string,
  now: string,
): Out {
  const cur = mgmtOf(e).safety;
  const next = {
    firstAid: (p.firstAid ?? cur?.firstAid ?? "").trim() || undefined,
    courseInspection: p.courseInspection ?? cur?.courseInspection ?? false,
    insuranceConfirmed:
      p.insuranceConfirmed ?? cur?.insuranceConfirmed ?? false,
  };
  return ok(
    audit(
      withMgmt(e, { safety: next }),
      by.trim() || "Organizer",
      `Safety: first aid ${next.firstAid ?? "(volunteer list)"}, inspection ${next.courseInspection ? "confirmed" : "not confirmed"}, insurance ${next.insuranceConfirmed ? "confirmed" : "not confirmed"}`,
      now,
    ),
  );
}

/**
 * The organizer approves the event for the public. Needs the resort's
 * permission on record; nothing is ever listed without this.
 */
export function approveListing(
  e: RailEvent,
  a: { by: string; permissionRef: string },
  now: string,
  today: string,
): Out {
  if (e.demo) return no("The demonstration is never listed as a real event.");
  if (a.by.trim().length < 2) return no("Put your name to approve it.");
  if (a.permissionRef.trim().length < 3)
    return no(
      "Record the resort's permission: who gave it and a reference (email, permit number).",
    );
  const issues = listingIssues(e, today);
  if (issues.length) return no(issues[0]!);
  const next = withMgmt(e, {
    listing: {
      approvedBy: a.by.trim(),
      approvedAt: now,
      permissionRef: a.permissionRef.trim(),
    },
  });
  return ok(
    audit(
      { ...next, status: e.status === "setup" ? "registration" : e.status },
      a.by.trim(),
      "Approved for the public; registration open",
      now,
    ),
  );
}

export function unlist(e: RailEvent, by: string, now: string): Out {
  if (!mgmtOf(e).listing) return ok(e);
  const m = mgmtOf(e);
  return ok(
    audit(
      { ...e, mgmt: { ...m, listing: undefined } },
      by.trim() || "Organizer",
      "Taken off the public listing",
      now,
    ),
  );
}

/** Public means the organizer approved it. The demonstration is shown, labelled. */
export const isPublic = (e: RailEvent): boolean => !!e.mgmt?.listing || e.demo;

/** Events the public can find: approved or demo, not finished, soonest first. */
export function discoverable(
  events: readonly RailEvent[],
  today: string,
  opts: { resortId?: string; includeDemo?: boolean } = {},
): RailEvent[] {
  return events
    .filter(
      (e) =>
        isPublic(e) &&
        (opts.includeDemo !== false || !e.demo) &&
        (!opts.resortId || e.resortId === opts.resortId) &&
        (e.date >= today || e.status === "live"),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

// --------------------------------------------------------- volunteers

export function addVolunteer(
  e: RailEvent,
  v: {
    name: string;
    contact?: string;
    role: VolunteerRole;
    shift?: string;
    status?: VolunteerStatus;
  },
  id: string,
  now: string,
): Out {
  const c = checkName(v.name);
  if (!c.ok) return no(c.reason);
  if (!(v.role in ROLE_LABEL)) return no("Pick a role.");
  const m = mgmtOf(e);
  if (
    m.volunteers.some(
      (x) =>
        x.name.toLowerCase() === v.name.trim().toLowerCase() &&
        x.role === v.role,
    )
  )
    return no("They already have that role.");
  const vol: Volunteer = {
    id,
    name: v.name.trim(),
    contact: v.contact?.trim() || undefined,
    role: v.role,
    shift: v.shift?.trim() || "All day",
    status: v.status ?? "invited",
  };
  return ok(
    audit(
      withMgmt(e, { volunteers: [...m.volunteers, vol] }),
      "Organizer",
      `${vol.name}: ${ROLE_LABEL[vol.role]}`,
      now,
    ),
  );
}

export function setVolunteerStatus(
  e: RailEvent,
  id: string,
  status: VolunteerStatus,
  now: string,
): Out {
  const m = mgmtOf(e);
  const v = m.volunteers.find((x) => x.id === id);
  if (!v) return no("No such volunteer.");
  return ok(
    audit(
      withMgmt(e, {
        volunteers: m.volunteers.map((x) =>
          x.id === id ? { ...x, status } : x,
        ),
      }),
      "Organizer",
      `${v.name} ${status}`,
      now,
    ),
  );
}

export function removeVolunteer(e: RailEvent, id: string, now: string): Out {
  const m = mgmtOf(e);
  const v = m.volunteers.find((x) => x.id === id);
  if (!v) return no("No such volunteer.");
  if (
    v.judgeId &&
    e.heats.some(
      (h) => h.judgeIds.includes(v.judgeId!) && h.status !== "scheduled",
    )
  )
    return no("They've already judged a heat. Their marks stay on the record.");
  return ok(
    audit(
      withMgmt(e, { volunteers: m.volunteers.filter((x) => x.id !== id) }),
      "Organizer",
      `${v.name} removed from ${ROLE_LABEL[v.role]}`,
      now,
    ),
  );
}

export function setNeeds(
  e: RailEvent,
  needs: readonly Need[],
  now: string,
): Out {
  if (
    needs.some((n) => !Number.isInteger(n.count) || n.count < 0 || n.count > 30)
  )
    return no("Each count is 0 to 30.");
  return ok(
    audit(
      withMgmt(e, { needs: needs.filter((n) => n.count > 0) }),
      "Organizer",
      "Volunteer needs changed",
      now,
    ),
  );
}

/** Put a volunteer judge on the event's panel. */
export function seatAsJudge(
  e: RailEvent,
  volunteerId: string,
  judgeId: string,
  now: string,
): Out {
  const m = mgmtOf(e);
  const v = m.volunteers.find((x) => x.id === volunteerId);
  if (!v) return no("No such volunteer.");
  if (v.role !== "judge" && v.role !== "head-judge")
    return no("Only a judge can be put on the panel.");
  if (v.status !== "confirmed") return no("Confirm them first.");
  if (v.judgeId) return no("They're already on the panel.");
  const j = addJudge(e, v.name, judgeId, now);
  if (!j.ok) return j;
  return ok(
    withMgmt(j.event, {
      volunteers: mgmtOf(j.event).volunteers.map((x) =>
        x.id === volunteerId ? { ...x, judgeId } : x,
      ),
    }),
  );
}

export interface Coverage {
  readonly role: VolunteerRole;
  readonly needed: number;
  readonly confirmed: number;
  readonly invited: number;
  readonly short: number;
}

export function coverage(e: RailEvent): Coverage[] {
  const m = mgmtOf(e);
  return m.needs.map((n) => {
    const mine = m.volunteers.filter(
      (v) =>
        v.role === n.role || (n.role === "judge" && v.role === "head-judge"),
    );
    const confirmed = mine.filter((v) => v.status === "confirmed").length;
    return {
      role: n.role,
      needed: n.count,
      confirmed,
      invited: mine.filter((v) => v.status === "invited").length,
      short: Math.max(0, n.count - confirmed),
    };
  });
}

// ------------------------------------------------------------ reminders

export interface Reminder {
  readonly key: string;
  readonly title: string;
  readonly audience: string;
  /** The day it makes sense to send, `YYYY-MM-DD`. */
  readonly when: string;
  readonly due: boolean;
  readonly sent: boolean;
  readonly recipients: readonly { name: string; contact: string }[];
  readonly subject: string;
  readonly body: string;
}

const addDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const daysUntil = (from: string, to: string): number =>
  Math.round(
    (new Date(`${to}T12:00:00Z`).getTime() -
      new Date(`${from}T12:00:00Z`).getTime()) /
      86_400_000,
  );

/** Where a rider's messages go: a minor's go to their guardian. */
export function contactFor(r: Rider): string {
  return (r.guardian?.contact ?? r.contact ?? "").trim();
}

const who = (r: Rider) =>
  r.guardian ? `${r.guardian.name} (for ${r.name})` : r.name;

/**
 * The reminders this event needs, worked out from its state. Passport sends
 * none of them: each is a message the organizer copies or opens in their own
 * mail, then marks sent. A reminder never re-appears once marked.
 */
export function reminderPlan(
  e: RailEvent,
  today: string,
  base = "",
): Reminder[] {
  const m = mgmtOf(e);
  const sent = new Set(m.messages.map((x) => x.key));
  const active = e.riders.filter(holdsSpot);
  const link = (p: string) => (base ? `${base}/rail-jam/${e.id}${p}` : p);
  const place = `${e.venue}, ${dateWords(e.date)} at ${e.startTime}`;
  const rcpt = (rs: Rider[]) =>
    rs.flatMap((r) => {
      const c = contactFor(r);
      return c ? [{ name: who(r), contact: c }] : [];
    });
  const out: Reminder[] = [];
  const add = (r: Omit<Reminder, "due" | "sent">) =>
    out.push({
      ...r,
      due: today >= r.when && today <= e.date,
      sent: sent.has(r.key),
    });
  const sign = `\n\n${m.organizer}${m.contactEmail ? `\n${m.contactEmail}` : ""}`;

  add({
    key: "confirmation",
    title: "You're in",
    audience: "Everyone registered",
    when: m.regOpens ?? addDays(e.date, -30),
    recipients: rcpt(active),
    subject: `You're in: ${e.title}`,
    body: `You're registered for ${e.title}.\n\nWhen and where: ${place}.\nYour division and bib are on your rider page; on the day, check in at the desk or on your phone with the code there.\n${link("")}${sign}`,
  });
  const noWaiver = active.filter((r) => waiverState(e, r) !== "done");
  add({
    key: "waiver",
    title: "Waiver still to sign",
    audience: "Riders with an open waiver",
    when: addDays(e.date, -7),
    recipients: rcpt(noWaiver),
    subject: `One thing before ${e.title}: your waiver`,
    body: `We don't have your signed waiver for ${e.title} yet. Riders under ${m.minorAge} need a parent or guardian's consent. Please sign online, or bring it to the desk early.\n${link("/register")}${sign}`,
  });
  const unpaid = active.filter((r) => !isSettled(e, r));
  if (m.fee.cents > 0)
    add({
      key: "payment",
      title: "Entry fee outstanding",
      audience: "Riders who haven't paid",
      when: addDays(e.date, -5),
      recipients: rcpt(unpaid),
      subject: `Entry fee for ${e.title}`,
      body: `Your ${money(m.fee.cents, m.fee.currency)} entry for ${e.title} isn't marked paid yet.\n\nHow to pay: ${m.fee.howToPay || "see the organizer"}.\nRefunds: ${m.fee.refundPolicy || "ask the organizer"}.${sign}`,
    });
  add({
    key: "week-before",
    title: "A week to go",
    audience: "Everyone registered",
    when: addDays(e.date, -7),
    recipients: rcpt(active),
    subject: `A week until ${e.title}`,
    body: `${e.title} is a week away: ${place}.\n\nBring: helmet, ID if you're asked, and your check-in code (on your rider page).\n${link("")}${sign}`,
  });
  add({
    key: "day-before",
    title: "Tomorrow",
    audience: "Everyone registered",
    when: addDays(e.date, -1),
    recipients: rcpt(active),
    subject: `Tomorrow: ${e.title}`,
    body: `${e.title} is tomorrow: ${place}.\n\nCheck in on your phone from the morning with your code, or at the desk. The running order is posted on the event page once heats are set.\n${link("/checkin")}${sign}`,
  });
  add({
    key: "waitlist",
    title: "Waitlist update",
    audience: "People on the waitlist",
    when: addDays(e.date, -3),
    recipients: rcpt(waitlistOrder(e)),
    subject: `Your waitlist spot for ${e.title}`,
    body: `You're on the waitlist for ${e.title}. If a place opens we'll message you straight away. If you can't make it any more, tell us so the next person gets the place.${sign}`,
  });
  const vols = m.volunteers.filter((v) => v.status !== "declined" && v.contact);
  add({
    key: "volunteers",
    title: "Volunteer call times",
    audience: "Volunteers and judges",
    when: addDays(e.date, -2),
    recipients: vols.map((v) => ({ name: v.name, contact: v.contact! })),
    subject: `Your shift at ${e.title}`,
    body: `Thanks for helping at ${e.title}, ${place}.\n\nCheck your role and shift on the event page, and arrive 20 minutes early.${sign}`,
  });
  const thanks = e.riders.filter((r) => r.status === "checked-in");
  out.push({
    key: "feedback",
    title: "Thanks, and tell us how it went",
    audience: "Riders who came",
    when: addDays(e.date, 1),
    due: today > e.date || e.status === "complete",
    sent: sent.has("feedback"),
    recipients: rcpt(thanks),
    subject: `Thanks for riding ${e.title}`,
    body: `Thank you for riding ${e.title}. Two minutes of feedback helps us make the next one better.\n${link("/feedback")}${sign}`,
  });
  return out;
}

export function markReminderSent(
  e: RailEvent,
  r: Reminder,
  by: string,
  id: string,
  now: string,
): Out {
  const m = mgmtOf(e);
  if (m.messages.some((x) => x.key === r.key))
    return no("That reminder is already marked sent.");
  const msg: Message = {
    id,
    key: r.key,
    subject: r.subject,
    body: r.body,
    audience: r.audience,
    recipients: r.recipients.length,
    sentAt: now,
    sentBy: by.trim() || "Organizer",
  };
  return ok(
    audit(
      withMgmt(e, { messages: [...m.messages, msg] }),
      msg.sentBy,
      `Reminder sent: ${r.title} (${r.recipients.length})`,
      now,
    ),
  );
}

/** Undo "sent", e.g. when the email never went out. */
export function unmarkReminder(e: RailEvent, key: string, now: string): Out {
  const m = mgmtOf(e);
  return ok(
    audit(
      withMgmt(e, { messages: m.messages.filter((x) => x.key !== key) }),
      "Organizer",
      `Reminder reopened: ${key}`,
      now,
    ),
  );
}

/** A `mailto:` that puts recipients in Bcc, so nobody's address is shared. */
export function mailtoFor(
  recipients: readonly { contact: string }[],
  subject: string,
  body: string,
): string {
  const emails = recipients.map((r) => r.contact).filter((c) => /@/.test(c));
  return `mailto:?bcc=${encodeURIComponent(emails.join(","))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// ------------------------------------------------------------- sponsors

export function updateSponsor(
  e: RailEvent,
  id: string,
  p: Partial<
    Pick<
      Sponsor,
      "stage" | "valueCents" | "contact" | "deliverables" | "delivered" | "line"
    >
  >,
  now: string,
): Out {
  const s = e.sponsors.find((x) => x.id === id);
  if (!s) return no("No such sponsor.");
  if (
    p.valueCents !== undefined &&
    (!Number.isInteger(p.valueCents) || p.valueCents < 0)
  )
    return no("The value is a dollar amount.");
  const next: Sponsor = {
    ...s,
    ...p,
    confirmed: p.stage === "confirmed" ? true : p.stage ? false : s.confirmed,
  };
  return ok(
    audit(
      { ...e, sponsors: e.sponsors.map((x) => (x.id === id ? next : x)) },
      "Organizer",
      `Sponsor updated: ${s.name}`,
      now,
    ),
  );
}

export function sponsorPipeline(e: RailEvent) {
  const stage = (s: Sponsor) =>
    s.stage ?? (s.confirmed ? "confirmed" : "prospect");
  const sum = (xs: Sponsor[]) =>
    xs.reduce((n, s) => n + (s.valueCents ?? 0), 0);
  const by = (st: string) => e.sponsors.filter((s) => stage(s) === st);
  return {
    confirmed: by("confirmed"),
    pending: [...by("prospect"), ...by("pitched")],
    declined: by("declined"),
    confirmedCents: sum(by("confirmed")),
    pendingCents: sum([...by("prospect"), ...by("pitched")]),
    undelivered: by("confirmed").filter((s) => s.deliverables && !s.delivered),
  };
}

// ------------------------------------------------------------ feedback

export function submitFeedback(
  e: RailEvent,
  f: Omit<FeedbackEntry, "id" | "at">,
  id: string,
  now: string,
): Out {
  if (![1, 2, 3, 4, 5].includes(f.rating)) return no("Pick 1 to 5 stars.");
  const clip = (s?: string) => s?.trim().slice(0, 400) || undefined;
  const m = mgmtOf(e);
  const entry: FeedbackEntry = {
    id,
    at: now,
    who: f.who,
    rating: f.rating,
    wouldReturn: f.wouldReturn,
    liked: clip(f.liked),
    better: clip(f.better),
  };
  return ok({ ...e, mgmt: { ...m, feedback: [...m.feedback, entry] } });
}

export function feedbackSummary(e: RailEvent) {
  const fs = mgmtOf(e).feedback;
  const n = fs.length;
  return {
    count: n,
    average: n
      ? Math.round((fs.reduce((a, f) => a + f.rating, 0) / n) * 10) / 10
      : 0,
    wouldReturnPct: n
      ? Math.round((100 * fs.filter((f) => f.wouldReturn).length) / n)
      : 0,
    byStar: [5, 4, 3, 2, 1].map((s) => ({
      stars: s,
      n: fs.filter((f) => f.rating === s).length,
    })),
    liked: fs.flatMap((f) => (f.liked ? [f.liked] : [])),
    better: fs.flatMap((f) => (f.better ? [f.better] : [])),
  };
}

// ----------------------------------------------------------- attendance

/** A spectator says they're coming. Counts people; keeps no contact details. */
export function rsvpSpectator(
  e: RailEvent,
  a: { name?: string; party: number },
  id: string,
  now: string,
): Out {
  if (!Number.isInteger(a.party) || a.party < 1 || a.party > 12)
    return no("How many are coming? 1 to 12.");
  const m = mgmtOf(e);
  const entry: Attendance = {
    id,
    at: now,
    name: a.name?.trim().split(/\s+/)[0]?.slice(0, 20) || undefined,
    party: a.party,
  };
  return ok({ ...e, mgmt: { ...m, attendance: [...m.attendance, entry] } });
}

export const spectatorCount = (e: RailEvent): number =>
  mgmtOf(e).attendance.reduce((n, a) => n + a.party, 0);

// ------------------------------------------------------------ dashboard

export type Severity = "now" | "soon" | "info";
export type ManageTab =
  | "dashboard"
  | "setup"
  | "riders"
  | "judges"
  | "messages"
  | "heats"
  | "results"
  | "extras"
  | "report";

export interface Attention {
  readonly id: string;
  readonly severity: Severity;
  readonly text: string;
  readonly tab: ManageTab;
}

export interface DivisionFill {
  readonly id: string;
  readonly label: string;
  readonly taken: number;
  readonly cap: number | null;
  readonly waitlist: number;
  readonly state: "open" | "filling" | "full" | "no-limit";
}

export interface Dashboard {
  readonly registered: number;
  readonly waitlisted: number;
  readonly withdrawn: number;
  readonly total: Spots;
  readonly divisions: readonly DivisionFill[];
  readonly waiver: { done: number; open: number; needGuardian: number };
  readonly money: {
    paid: number;
    unpaid: number;
    waived: number;
    collectedCents: number;
    outstandingCents: number;
    refundedCents: number;
    free: boolean;
  };
  readonly checkedIn: number;
  readonly spectators: number;
  readonly daysToGo: number;
  readonly attention: readonly Attention[];
}

export function dashboard(e: RailEvent, today: string): Dashboard {
  const m = mgmtOf(e);
  const live = e.riders.filter(holdsSpot);
  const daysToGo = daysUntil(today, e.date);
  const divisions: DivisionFill[] = e.divisions.map((d) => {
    const s = spotsIn(e, d.id);
    return {
      id: d.id,
      label: d.label,
      taken: s.taken,
      cap: s.cap,
      waitlist: s.waitlist,
      state:
        s.cap === null
          ? "no-limit"
          : s.taken >= s.cap
            ? "full"
            : s.taken / s.cap >= 0.75
              ? "filling"
              : "open",
    };
  });
  const states = live.map((r) => waiverState(e, r));
  const waiver = {
    done: states.filter((s) => s === "done" || s === "n/a").length,
    open: states.filter((s) => s === "missing" || s === "outdated").length,
    needGuardian: states.filter((s) => s === "needs-guardian").length,
  };
  const pay = (r: Rider) => payOf(e, r);
  const every = e.riders.filter((r) => r.status !== "waitlisted");
  const owing = live.filter((r) => !isSettled(e, r));
  const money = {
    paid: live.filter((r) => pay(r).state === "paid").length,
    unpaid: owing.length,
    waived: live.filter((r) => pay(r).state === "waived").length,
    collectedCents: every.reduce((n, r) => n + pay(r).paidCents, 0),
    outstandingCents: owing.reduce(
      (n, r) => n + Math.max(0, pay(r).dueCents - pay(r).paidCents),
      0,
    ),
    refundedCents: every.reduce((n, r) => n + pay(r).refundedCents, 0),
    free: m.fee.cents === 0,
  };

  const a: Attention[] = [];
  const push = (id: string, severity: Severity, text: string, tab: ManageTab) =>
    a.push({ id, severity, text, tab });
  const pl = (n: number, one: string, many = `${one}s`) =>
    `${n} ${n === 1 ? one : many}`;

  if (e.status !== "complete") {
    if (isManaged(e) && !e.demo && !m.listing)
      push(
        "listing",
        "now",
        "Not published yet: the public can't see or register for this event.",
        "setup",
      );
    if (isManaged(e) && !m.waiver.approvedBy)
      push(
        "waiver-approval",
        "now",
        "Approve the waiver so riders can sign it.",
        "setup",
      );
    if (isManaged(e) && m.fee.cents > 0 && !m.fee.howToPay.trim())
      push("how-to-pay", "now", "Say how riders pay you.", "setup");
    for (const d of divisions)
      if (d.waitlist > 0 && d.state !== "full") {
        const nxt = nextOnWaitlist(e, d.id);
        if (nxt)
          push(
            `promote-${d.id}`,
            "now",
            `A place is free in ${d.label} and ${nxt.name} is waiting. Offer it?`,
            "riders",
          );
      }
    if (waiver.needGuardian)
      push(
        "guardian",
        "now",
        `${pl(waiver.needGuardian, "minor")} still needs a guardian's consent.`,
        "riders",
      );
    if (waiver.open && daysToGo <= 7)
      push(
        "waivers",
        daysToGo <= 1 ? "now" : "soon",
        `${pl(waiver.open, "waiver")} still to sign.`,
        "riders",
      );
    else if (waiver.open)
      push(
        "waivers",
        "info",
        `${pl(waiver.open, "waiver")} still to sign.`,
        "riders",
      );
    if (money.unpaid && !money.free)
      push(
        "unpaid",
        daysToGo <= 2 ? "now" : daysToGo <= 7 ? "soon" : "info",
        `${pl(money.unpaid, "rider")} haven't paid (${moneyWords(money.outstandingCents, m.fee.currency)} outstanding).`,
        "riders",
      );
    const owed = e.riders.filter(
      (r) =>
        r.status === "withdrawn" &&
        payOf(e, r).paidCents - payOf(e, r).refundedCents > 0,
    );
    if (owed.length)
      push(
        "refunds",
        "soon",
        `${pl(owed.length, "withdrawn rider")} paid and haven't been refunded.`,
        "riders",
      );
    for (const d of divisions)
      if (d.state === "filling")
        push(
          `filling-${d.id}`,
          "info",
          `${d.label} is filling: ${d.taken} of ${d.cap}.`,
          "dashboard",
        );
    if (m.regCloses) {
      const left = daysUntil(today, m.regCloses);
      if (left >= 0 && left <= 3)
        push(
          "closing",
          "soon",
          `Registration closes ${left === 0 ? "today" : `in ${pl(left, "day")}`}.`,
          "setup",
        );
    }
    for (const c of coverage(e))
      if (c.short > 0)
        push(
          `cover-${c.role}`,
          daysToGo <= 3 ? "now" : "soon",
          `${ROLE_LABEL[c.role]}: ${c.confirmed} of ${c.needed} confirmed.`,
          "judges",
        );
    if (e.judges.length === 0)
      push(
        "judges",
        daysToGo <= 3 ? "now" : "soon",
        "No judges on the panel yet.",
        "judges",
      );
    if (e.heats.length === 0 && live.length > 0 && daysToGo <= 2)
      push("heats", "now", "Heats aren't built yet.", "heats");
    const due = reminderPlan(e, today).filter(
      (r) =>
        r.due && !r.sent && r.recipients.length > 0 && r.key !== "feedback",
    );
    if (due.length)
      push(
        "reminders",
        "soon",
        `${pl(due.length, "reminder")} ready to send.`,
        "messages",
      );
    const sp = sponsorPipeline(e);
    if (sp.pending.length)
      push(
        "sponsors",
        "info",
        `${pl(sp.pending.length, "sponsor")} not confirmed yet.`,
        "extras",
      );
  } else {
    const fb = reminderPlan(e, today).find((r) => r.key === "feedback");
    if (fb && !fb.sent && fb.recipients.length)
      push("feedback", "soon", "Ask riders for feedback.", "messages");
    const owed = e.riders.filter(
      (r) =>
        payOf(e, r).paidCents - payOf(e, r).refundedCents > 0 &&
        r.status === "withdrawn",
    );
    if (owed.length)
      push(
        "refunds",
        "soon",
        `${pl(owed.length, "refund")} still open.`,
        "riders",
      );
    if (!e.resultsPublished)
      push("publish", "now", "Results aren't published yet.", "results");
    const sp = sponsorPipeline(e);
    if (sp.undelivered.length)
      push(
        "deliverables",
        "soon",
        `${pl(sp.undelivered.length, "sponsor")} still owed what you promised.`,
        "extras",
      );
  }
  const order: Record<Severity, number> = { now: 0, soon: 1, info: 2 };
  a.sort((x, y) => order[x.severity] - order[y.severity]);

  return {
    registered: live.length,
    waitlisted: e.riders.filter((r) => r.status === "waitlisted").length,
    withdrawn: e.riders.filter((r) => r.status === "withdrawn").length,
    total: spotsTotal(e),
    divisions,
    waiver,
    money,
    checkedIn: e.riders.filter((r) => r.status === "checked-in").length,
    spectators: spectatorCount(e),
    daysToGo,
    attention: a,
  };
}

const moneyWords = (cents: number, c: Currency) => money(cents, c);

export function dateWords(iso: string): string {
  if (!isDate(iso)) return iso;
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

// ---------------------------------------------------------------- report

export interface Report {
  readonly registered: number;
  readonly attended: number;
  readonly noShows: number;
  readonly withdrawn: number;
  readonly waitlisted: number;
  readonly attendanceRate: number;
  readonly divisions: readonly {
    label: string;
    registered: number;
    attended: number;
    cap: number | null;
  }[];
  readonly money: {
    collectedCents: number;
    refundedCents: number;
    netCents: number;
    outstandingCents: number;
  };
  readonly sponsors: ReturnType<typeof sponsorPipeline>;
  readonly volunteers: { confirmed: number; roles: number };
  readonly scoring: { runsScored: number; corrections: number; judges: number };
  readonly feedback: ReturnType<typeof feedbackSummary>;
  readonly spectators: number;
  readonly winners: readonly {
    division: string;
    name: string;
    score: number;
  }[];
  /**
   * Riders who came and had not ridden an earlier event of the same series.
   * `null` when the series history was not supplied (or the event has no series).
   */
  readonly newRiders: number | null;
  readonly lessons: readonly string[];
}

/** Same person across events: events are separate records, so match on the name. */
const personKey = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Riders who came to `e` and did not come to any earlier event of its series
 * in `history`. `null` when there is no history to compare against.
 */
export function newRidersAt(
  e: RailEvent,
  history?: readonly RailEvent[],
): number | null {
  if (!history || !e.series) return null;
  const seen = new Set(
    history
      .filter((x) => x.id !== e.id && x.series === e.series && x.date < e.date)
      .flatMap((x) =>
        x.riders
          .filter((r) => r.status === "checked-in")
          .map((r) => personKey(r.name)),
      ),
  );
  return e.riders.filter(
    (r) => r.status === "checked-in" && !seen.has(personKey(r.name)),
  ).length;
}

export function eventReport(
  e: RailEvent,
  log: readonly ScoreEntry[],
  today: string,
  history?: readonly RailEvent[],
): Report {
  const m = mgmtOf(e);
  const in_ = e.riders.filter(holdsSpot);
  const attended = e.riders.filter((r) => r.status === "checked-in").length;
  const noShows = in_.filter((r) => r.status === "registered").length;
  const d = dashboard(e, today);
  const sp = sponsorPipeline(e);
  const fb = feedbackSummary(e);
  const supersedes = new Set(
    log.flatMap((x) => (x.supersedes ? [x.supersedes] : [])),
  );
  const bs = boards(e, log);
  const winners = bs.flatMap((b) =>
    b.rows[0]
      ? [
          {
            division: b.label,
            name: b.rows[0].rider.name,
            score: b.rows[0].score,
          },
        ]
      : [],
  );
  const lessons: string[] = [];
  const rate = in_.length ? Math.round((100 * attended) / in_.length) : 0;
  if (in_.length && rate < 70)
    lessons.push(
      `Only ${rate}% of those registered came. A day-before reminder and a small deposit often help.`,
    );
  for (const x of d.divisions)
    if (x.waitlist > 0)
      lessons.push(
        `${x.label} had a waitlist of ${x.waitlist}: consider more places next time.`,
      );
  for (const x of d.divisions)
    if (x.cap !== null && x.taken < x.cap / 2 && in_.length > 0)
      lessons.push(
        `${x.label} was under half full: promote it earlier, or merge divisions.`,
      );
  if (fb.count && fb.better.length)
    lessons.push(`Riders asked: "${fb.better[0]}"`);
  if (sp.undelivered.length)
    lessons.push(
      `${sp.undelivered.length} sponsor(s) are still owed what you promised.`,
    );
  return {
    registered: in_.length,
    attended,
    noShows,
    withdrawn: d.withdrawn,
    waitlisted: d.waitlisted,
    attendanceRate: rate,
    divisions: e.divisions.map((dv) => ({
      label: dv.label,
      registered: in_.filter((r) => r.divisionId === dv.id).length,
      attended: e.riders.filter(
        (r) => r.divisionId === dv.id && r.status === "checked-in",
      ).length,
      cap: m.capacityByDivision[dv.id] ?? null,
    })),
    money: {
      collectedCents: d.money.collectedCents,
      refundedCents: d.money.refundedCents,
      netCents: d.money.collectedCents - d.money.refundedCents,
      outstandingCents: d.money.outstandingCents,
    },
    sponsors: sp,
    volunteers: {
      confirmed: m.volunteers.filter((v) => v.status === "confirmed").length,
      roles: new Set(m.volunteers.map((v) => v.role)).size,
    },
    scoring: {
      runsScored: new Set(log.map((x) => `${x.heatId}|${x.riderId}|${x.run}`))
        .size,
      corrections: supersedes.size,
      judges: e.judges.length,
    },
    feedback: fb,
    spectators: spectatorCount(e),
    winners,
    newRiders: newRidersAt(e, history),
    lessons,
  };
}

/** The report as plain text, to paste into an email to the resort or a sponsor. */
export function reportText(e: RailEvent, r: Report): string {
  const c = mgmtOf(e).fee.currency;
  const L = [
    `${e.title}: post-event report`,
    `${dateWords(e.date)} · ${e.venue}`,
    "",
    `Riders: ${r.registered} registered, ${r.attended} came (${r.attendanceRate}%), ${r.noShows} no-shows, ${r.withdrawn} withdrew, ${r.waitlisted} waitlisted`,
    ...r.divisions.map(
      (d) =>
        `  ${d.label}: ${d.attended}/${d.registered}${d.cap ? ` (limit ${d.cap})` : ""}`,
    ),
    ...(r.newRiders !== null
      ? [`New to the series: ${r.newRiders} of the ${r.attended} who came`]
      : []),
    `Spectators who said they were coming: ${r.spectators}`,
    "",
    `Entry fees: ${money(r.money.collectedCents, c)} collected, ${money(r.money.refundedCents, c)} refunded, ${money(r.money.netCents, c)} net, ${money(r.money.outstandingCents, c)} outstanding`,
    `Sponsors: ${r.sponsors.confirmed.map((s) => s.name).join(", ") || "none confirmed"}`,
    `Volunteers: ${r.volunteers.confirmed} confirmed`,
    `Scoring: ${r.scoring.runsScored} runs scored, ${r.scoring.corrections} corrected, ${r.scoring.judges} judges`,
    "",
    r.winners.length
      ? `Winners: ${r.winners.map((w) => `${w.division}: ${w.name} (${w.score.toFixed(1)})`).join("; ")}`
      : "Winners: results not scored yet",
    "",
    r.feedback.count
      ? `Feedback: ${r.feedback.average}/5 from ${r.feedback.count}; ${r.feedback.wouldReturnPct}% would come again`
      : "Feedback: none yet",
    ...(r.lessons.length
      ? ["", "For next time:", ...r.lessons.map((l) => `- ${l}`)]
      : []),
  ];
  return L.join("\n");
}

// -------------------------------------------------------------- repeat

export type Every = NonNullable<Management["recurrence"]>["every"];

/** `count` dates starting from `from`, stepping weekly, fortnightly or monthly. */
export function recurringDates(
  from: string,
  every: Every,
  count: number,
): string[] {
  if (!isDate(from)) return [];
  const out: string[] = [];
  const d = new Date(`${from}T12:00:00Z`);
  for (let i = 0; i < Math.min(count, 26); i++) {
    out.push(d.toISOString().slice(0, 10));
    if (every === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCDate(d.getUTCDate() + (every === "week" ? 7 : 14));
  }
  return out;
}

/**
 * Run it again: the same format, divisions, criteria, capacity, fee, waiver
 * wording and volunteer needs on a new date, with nobody registered, nothing
 * approved and nothing listed. The organizer re-approves the waiver and the
 * listing for the new date, and re-confirms sponsors; the new event joins the
 * same series so the season table carries on.
 */
export function repeatEvent(
  e: RailEvent,
  a: {
    id: string;
    date: string;
    title?: string;
    every?: Every;
    series?: string;
  },
  now: string,
): Out {
  if (!isDate(a.date)) return no("Pick the new date.");
  if (a.date <= e.date) return no("The new date has to be after this one.");
  const m = mgmtOf(e);
  const title = (a.title ?? e.title).trim();
  if (title.length < 3) return no("Give the event a name.");
  const series = a.series ?? e.series;
  const next: RailEvent = {
    ...e,
    id: a.id,
    title,
    date: a.date,
    season: e.season,
    series,
    status: "setup",
    judges: [],
    riders: [],
    heats: [],
    highlights: [],
    resultsPublished: false,
    audit: [],
    demo: false,
    sponsors: e.sponsors
      .filter(
        (s) =>
          (s.stage ?? (s.confirmed ? "confirmed" : "prospect")) !== "declined",
      )
      .map((s) => ({
        ...s,
        confirmed: false,
        stage: "pitched" as const,
        delivered: false,
      })),
    mgmt: {
      ...m,
      listing: undefined,
      regOpens: undefined,
      regCloses: undefined,
      waiver: { text: m.waiver.text, version: m.waiver.version },
      volunteers: m.volunteers.map((v) => ({
        ...v,
        status: "invited" as const,
        judgeId: undefined,
      })),
      messages: [],
      feedback: [],
      attendance: [],
      recurrence: {
        every: a.every ?? m.recurrence?.every ?? "month",
        fromEventId: e.id,
      },
    },
  };
  const withSeason: RailEvent = {
    ...next,
    season: seasonFor(a.date),
  };
  return ok(
    audit(
      withSeason,
      "Organizer",
      `Repeated from "${e.title}" (${e.date})`,
      now,
    ),
  );
}

const seasonFor = (date: string): string => {
  const y = Number(date.slice(0, 4));
  const mo = Number(date.slice(5, 7));
  const start = mo >= 7 ? y : y - 1;
  return `${start}-${String(start + 1).slice(2)}`;
};

// ------------------------------------------------------------- calendar

const ics = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");

/** An `.ics` file so a spectator or rider can put it in their calendar. */
export function icsFor(e: RailEvent, url: string): string {
  const day = e.date.replace(/-/g, "");
  const [h, mi] = e.startTime.split(":");
  const startH = Number(h ?? 13);
  const end = `${String(Math.min(23, startH + 3)).padStart(2, "0")}${mi ?? "00"}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Go Have a Day//Rail Jam//EN",
    "BEGIN:VEVENT",
    `UID:${e.id}@gohaveaday`,
    `DTSTAMP:${day}T000000Z`,
    `DTSTART:${day}T${h ?? "13"}${mi ?? "00"}00`,
    `DTEND:${day}T${end}`,
    `SUMMARY:${ics(e.title)}`,
    `LOCATION:${ics(e.venue)}`,
    `DESCRIPTION:${ics(`${e.blurb}\n${url}`)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

// ------------------------------------------------------- day planning

export interface DayPlan {
  readonly start: string;
  readonly end: string;
  readonly minutes: number;
  readonly qualifyingHeats: number;
  readonly finals: number;
  readonly lines: readonly {
    readonly label: string;
    readonly riders: number;
    readonly heats: number;
    readonly final: boolean;
  }[];
}

const hm = (t: number) =>
  `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;

/**
 * How long the day will run, from who is registered, before any heat is built:
 * heats per division from the heat size, the posted minutes per heat, a break
 * before the finals, and a final where the format has one. An estimate to plan
 * the schedule and the volunteers' shifts around; the real order is built from
 * who checks in.
 */
export function planDay(e: RailEvent, breakMinutes = 10): DayPlan {
  const [h0, m0] = e.startTime.split(":").map(Number);
  const start = (h0 ?? 13) * 60 + (m0 ?? 0);
  const lines = e.divisions.map((d) => {
    const n = e.riders.filter(
      (r) => r.divisionId === d.id && holdsSpot(r),
    ).length;
    return {
      label: d.label,
      riders: n,
      heats: n === 0 ? 0 : Math.ceil(n / Math.max(1, e.heatSize)),
      final: e.finalCut > 0 && n > 1,
    };
  });
  const q = lines.reduce((n, l) => n + l.heats, 0);
  const f = lines.filter((l) => l.final).length;
  const minutes = (q + f) * e.heatMinutes + (f ? breakMinutes : 0);
  return {
    start: hm(start),
    end: hm(start + minutes),
    minutes,
    qualifyingHeats: q,
    finals: f,
    lines,
  };
}
