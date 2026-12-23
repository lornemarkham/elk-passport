import { checkCaption, checkName } from "@/domain/snow/sesh/safety";
import type {
  AgeBand,
  Competition,
  Division,
  Fee,
  Registration,
  Sport,
} from "./types";

/**
 * **What has to be true before a competition is announced, opened or paid
 * for.** These are the brief's two hard lines, written as code:
 *
 *   - nothing real is announced without the organizer's approval, and
 *   - nothing is paid for without the organizer's approval of paid entry.
 *
 * Plus the safety, permission and privacy floor every event stands on.
 */

export const isTimed = (c: Pick<Competition, "method">) => c.method === "timed";
export const isJudged = (c: Pick<Competition, "method">) =>
  c.method === "judged" || c.method === "blended";
export const isPaid = (c: Pick<Competition, "fee">) => c.fee.cents > 0;

/** Announced to the public: approved or later. Drafts and proposals are not. */
export const isAnnounced = (c: Pick<Competition, "status">) =>
  c.status === "approved" ||
  c.status === "open" ||
  c.status === "live" ||
  c.status === "complete";

const MIN_WAIVER = 40;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * Everything standing between this competition and being announced. Empty
 * means the organizer may approve it. Each line is a sentence an organizer can
 * act on.
 */
export function publishIssues(c: Competition, today: string): string[] {
  const out: string[] = [];
  if (c.title.trim().length < 4) out.push("Give the competition a name.");
  if (!c.venue.trim())
    out.push("Name the feature or course, as the resort calls it.");
  if (!c.organizer.name.trim()) out.push("Say who is organizing it.");
  if (!isDate(c.date)) out.push("Set the date.");
  else if (c.date < today) out.push("The date has already passed.");
  if (c.sports.length === 0) out.push("Choose ski, snowboard, or both.");
  if (c.divisions.length === 0)
    out.push("Choose at least one division (beginner, intermediate, expert).");
  if (
    isDate(c.registrationOpens) &&
    isDate(c.registrationCloses) &&
    c.registrationCloses < c.registrationOpens
  )
    out.push("Registration closes before it opens.");
  if (
    isDate(c.registrationCloses) &&
    isDate(c.date) &&
    c.registrationCloses > c.date
  )
    out.push("Registration must close by the event day.");
  if (c.waiver.trim().length < MIN_WAIVER)
    out.push(
      "Add the waiver riders accept. Passport doesn't write legal text for you.",
    );
  if (!c.safety.firstAid.trim())
    out.push("Name the first-aid or ski-patrol contact for the day.");
  if (!c.safety.courseInspection)
    out.push(
      "Confirm the course or feature is inspected before riders use it.",
    );
  if (!c.safety.insuranceConfirmed)
    out.push("Confirm insurance or the resort's sanction covers the event.");
  if (
    c.permission.status !== "granted" ||
    !c.permission.by?.trim() ||
    !c.permission.ref?.trim()
  )
    out.push(
      "The resort's permission is needed: who gave it, and a reference (email, permit number).",
    );
  if (isTimed(c)) {
    if (!c.timing?.timekeeper.trim() || !c.timing.course.trim())
      out.push("A timed event needs a named timekeeper and course.");
    if (!c.timing?.sanctioned)
      out.push(
        "Times come only from a designated, resort-run race course. Tick that it is one.",
      );
  }
  if (isJudged(c) && c.judges.length === 0)
    out.push("Name at least one judge.");
  if (c.format === "team") {
    const t = c.team;
    if (
      !t ||
      t.min < 2 ||
      t.max < t.min ||
      t.counting < 1 ||
      t.counting > t.max
    )
      out.push("Set the team size and how many results count.");
  }
  if (isPaid(c)) {
    if (!c.fee.refundPolicy.trim())
      out.push("A paid event needs a refund policy.");
    if (!c.fee.howToPay.trim())
      out.push("Say how riders pay you (Passport collects no money).");
  }
  const named = c.sponsors.filter((s) => !s.confirmed);
  if (named.length)
    out.push(
      `${named.map((s) => s.name).join(", ")} hasn't confirmed being named. Confirm them or remove them.`,
    );
  return out;
}

export type Window = "not-yet" | "open" | "closed";

export function registrationWindow(c: Competition, today: string): Window {
  if (c.status !== "open") {
    return c.status === "live" ||
      c.status === "complete" ||
      c.status === "cancelled"
      ? "closed"
      : "not-yet";
  }
  if (today < c.registrationOpens) return "not-yet";
  if (today > c.registrationCloses) return "closed";
  return "open";
}

export function canOpenRegistration(c: Competition): string | null {
  if (c.status !== "approved")
    return "Approve the competition first. Nothing is announced before that.";
  if (isPaid(c) && !c.approval?.paidApproved)
    return "A fee is set but paid entry isn't approved. Approve paid entry, or make it free.";
  return null;
}

// ------------------------------------------------------------ registration

export interface RegistrationDraft {
  name: string;
  ageBand: AgeBand;
  guardianName?: string;
  guardianConsent?: boolean;
  sport: Sport;
  division: Division;
  teamName?: string;
  contact?: string;
  waiverAccepted: boolean;
  mediaConsent: boolean;
}

/** Lowercase letters and digits only: one person across a season's events. */
export function personKeyOf(name: string, age: AgeBand): string {
  return `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}:${age}`;
}

/**
 * What a table prints. An adult is the name they chose; a minor is first name
 * only, so a child is never findable by a full name on a public leaderboard.
 */
export function publicName(r: Pick<Registration, "name" | "ageBand">): string {
  if (r.ageBand === "adult") return r.name;
  return r.name.trim().split(/\s+/)[0] ?? r.name;
}

/** May this rider's photos and clips appear publicly? A child's never do. */
export const mediaAllowed = (
  r: Pick<Registration, "ageBand" | "mediaConsent">,
): boolean => r.mediaConsent && r.ageBand !== "child";

export function registerIssues(
  c: Competition,
  d: RegistrationDraft,
  existing: readonly Registration[],
  today: string,
): string[] {
  const out: string[] = [];
  const w = registrationWindow(c, today);
  if (w === "not-yet") out.push(`Registration opens ${c.registrationOpens}.`);
  if (w === "closed") out.push("Registration is closed.");
  const nm = checkName(d.name);
  if (!nm.ok) out.push(nm.reason);
  if (!c.sports.includes(d.sport))
    out.push("This event doesn't take that sport.");
  if (!c.divisions.includes(d.division))
    out.push("This event doesn't run that division.");
  if (!d.waiverAccepted) out.push("Accept the waiver to register.");
  if (d.ageBand !== "adult") {
    if (!c.allowMinors) out.push("This event is 18 and over.");
    else if (!d.guardianName?.trim() || !d.guardianConsent)
      out.push("A parent or guardian has to name themselves and consent.");
  }
  const key = personKeyOf(d.name, d.ageBand);
  if (
    existing.some(
      (r) =>
        r.competitionId === c.id &&
        r.personKey === key &&
        r.status !== "withdrawn",
    )
  )
    out.push("That name is already registered. Use a different one.");
  if (c.format === "team") {
    if (!d.teamName?.trim()) out.push("Name your team.");
    else if (c.team) {
      const mates = existing.filter(
        (r) =>
          r.competitionId === c.id &&
          r.status !== "withdrawn" &&
          r.teamName?.toLowerCase() === d.teamName!.trim().toLowerCase(),
      );
      if (mates.length >= c.team.max)
        out.push(`That team is full (${c.team.max} riders).`);
    }
  }
  return out;
}

/** Registered riders who hold a place (not waitlisted or withdrawn). */
export function placesTaken(
  c: Competition,
  regs: readonly Registration[],
): number {
  return regs.filter(
    (r) =>
      r.competitionId === c.id &&
      (r.status === "registered" || r.status === "checked-in"),
  ).length;
}

export const isFull = (c: Competition, regs: readonly Registration[]) =>
  c.capacity !== undefined && placesTaken(c, regs) >= c.capacity;

/** A team that registers below the minimum is listed but cannot be scored. */
export function teamsShort(
  c: Competition,
  regs: readonly Registration[],
): string[] {
  if (c.format !== "team" || !c.team) return [];
  const by = new Map<string, number>();
  for (const r of regs)
    if (r.competitionId === c.id && r.status !== "withdrawn" && r.teamName)
      by.set(r.teamName, (by.get(r.teamName) ?? 0) + 1);
  return [...by].filter(([, n]) => n < c.team!.min).map(([t]) => t);
}

// ------------------------------------------------------------------- money

export function formatMoney(f: Pick<Fee, "cents" | "currency">): string {
  if (f.cents <= 0) return "Free";
  const dollars = (f.cents / 100).toFixed(f.cents % 100 === 0 ? 0 : 2);
  return `$${dollars} ${f.currency}`;
}

/** What a rider sees about paying: Passport collects nothing. */
export function paymentWords(c: Competition): string {
  if (!isPaid(c)) return "Free to enter.";
  return `${formatMoney(c.fee)}. Passport doesn't take payment: ${c.fee.howToPay || "the organizer says how to pay"}. Your place is held as "payment due" until they mark it paid.`;
}

// ------------------------------------------------------------------- media

/** A photo or clip caption, held to Sesh Wars' own safety line. */
export const checkEntryCaption = checkCaption;
