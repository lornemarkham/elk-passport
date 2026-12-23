/**
 * **The one announcement gate** (M2271, reconciling ADR 031 with the Rail Jam
 * pilot). Sesh Wars has two event models: the M2268 competitions reducer
 * (`engine.ts`, any format, timed or judged) and the M2269/M2270 Rail Jam
 * event manager (`src/domain/railjam`, judged rail jams with full event
 * management). Before either announces anything real, both must ask the same
 * questions, so the rules that decide "may the public see this?" live here and
 * each model maps its own record onto these facts.
 *
 * Format-specific rules stay with their model (timing and teams in
 * `competitions/rules.ts`; waiver approval and the demonstration ban in
 * `railjam/manage.ts`).
 */

export interface AnnounceFacts {
  readonly title: string;
  readonly venue: string;
  readonly organizer: string;
  /** `YYYY-MM-DD`, or anything else for "not set". */
  readonly date: string;
  readonly divisions: number;
  readonly registrationOpens?: string;
  readonly registrationCloses?: string;
  /** Whether the waiver is ready, and the model's own words when it isn't. */
  readonly waiver: { readonly ready: boolean; readonly issue: string };
  readonly safety: {
    /** Named first-aid or ski-patrol contact for the day; empty = none. */
    readonly firstAid: string;
    readonly courseInspection: boolean;
    readonly insuranceConfirmed: boolean;
  };
  /**
   * The resort's permission. Absent when the model records it at the moment
   * of approval instead (Rail Jam's `approveListing` refuses without it).
   */
  readonly permission?: {
    readonly granted: boolean;
    readonly by?: string;
    readonly ref?: string;
  };
  readonly judged: boolean;
  readonly judges: number;
  readonly paid: boolean;
  readonly refundPolicy: string;
  readonly howToPay: string;
  readonly unconfirmedSponsors: readonly string[];
}

const isDate = (s: string | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Everything that stands between an event and the public, in words. */
export function announceIssues(f: AnnounceFacts, today: string): string[] {
  const out: string[] = [];
  if (f.title.trim().length < 4) out.push("Give the event a name.");
  if (!f.venue.trim())
    out.push("Name the feature or course, as the resort calls it.");
  if (!f.organizer.trim()) out.push("Say who is organizing it.");
  if (!isDate(f.date)) out.push("Set the date.");
  else if (f.date < today) out.push("The date has already passed.");
  if (f.divisions === 0) out.push("Choose at least one division.");
  if (
    isDate(f.registrationOpens) &&
    isDate(f.registrationCloses) &&
    f.registrationCloses < f.registrationOpens
  )
    out.push("Registration closes before it opens.");
  if (
    isDate(f.registrationCloses) &&
    isDate(f.date) &&
    f.registrationCloses > f.date
  )
    out.push("Registration must close by the event day.");
  if (!f.waiver.ready) out.push(f.waiver.issue);
  if (!f.safety.firstAid.trim())
    out.push("Name the first-aid or ski-patrol contact for the day.");
  if (!f.safety.courseInspection)
    out.push(
      "Confirm the course or feature is inspected before riders use it.",
    );
  if (!f.safety.insuranceConfirmed)
    out.push("Confirm insurance or the resort's sanction covers the event.");
  if (
    f.permission &&
    (!f.permission.granted ||
      !f.permission.by?.trim() ||
      !f.permission.ref?.trim())
  )
    out.push(
      "The resort's permission is needed: who gave it, and a reference (email, permit number).",
    );
  if (f.judged && f.judges === 0) out.push("Name at least one judge.");
  if (f.paid) {
    if (!f.refundPolicy.trim()) out.push("A paid event needs a refund policy.");
    if (!f.howToPay.trim())
      out.push("Say how riders pay you (Passport collects no money).");
  }
  if (f.unconfirmedSponsors.length)
    out.push(
      `${f.unconfirmedSponsors.join(", ")} hasn't confirmed being named. Confirm them or remove them.`,
    );
  return out;
}
