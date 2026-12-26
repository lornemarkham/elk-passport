import {
  canOpenRegistration,
  checkEntryCaption,
  isJudged,
  isFull,
  isPaid,
  isTimed,
  mediaAllowed,
  personKeyOf,
  publishIssues,
  registerIssues,
  type RegistrationDraft,
} from "./rules";
import { mergeResults, validScore } from "./scoring";
import { seasonOf } from "./season";
import {
  EMPTY_DATA,
  type Competition,
  type CompetitionData,
  type Entry,
  type PaymentState,
  type Registration,
  type TimeStatus,
  type TimedResult,
} from "./types";

/**
 * **The competition platform's one reducer.** Every organizer and participant
 * action goes through `apply`, which returns the next state or a sentence
 * saying why not. Nothing outside this file changes a competition, so the
 * rules in `rules.ts` cannot be skipped by a screen.
 *
 * Storage is a seam (`store.ts` today keeps it on the device; the proposed
 * tables in `docs/product/snow/COMPETITIONS.md` would keep it on a server).
 */

export interface State {
  readonly competitions: readonly Competition[];
  readonly data: CompetitionData;
  /** An opaque voter token for this device. */
  readonly voter: string;
}

export const emptyState = (voter: string): State => ({
  competitions: [],
  data: EMPTY_DATA,
  voter,
});

export interface Ctx {
  readonly today: string;
  readonly nowIso: string;
  readonly newId: () => string;
}

export type Action =
  | { t: "create"; competition: Competition }
  | { t: "adopt"; competition: Competition; data: CompetitionData }
  | { t: "update"; id: string; patch: Partial<Competition> }
  | { t: "propose"; id: string }
  | { t: "approve"; id: string; by: string }
  | { t: "approvePaid"; id: string; by: string }
  | { t: "openRegistration"; id: string }
  | { t: "start"; id: string }
  | { t: "complete"; id: string }
  | { t: "confirmResults"; id: string }
  | { t: "cancel"; id: string }
  | { t: "remove"; id: string }
  | { t: "register"; competitionId: string; draft: RegistrationDraft }
  | { t: "withdraw"; regId: string }
  | { t: "payment"; regId: string; state: PaymentState }
  | { t: "checkIn"; regId: string }
  | { t: "bib"; regId: string; bib: number }
  | {
      t: "entry";
      regId: string;
      kind: "photo" | "video";
      image: string;
      caption: string;
    }
  | { t: "moderate"; entryId: string; status: "approved" | "rejected" }
  | { t: "vote"; entryId: string }
  | { t: "unvote"; entryId: string }
  | { t: "score"; regId: string; judge: string; run: number; value: number }
  | {
      t: "time";
      regId: string;
      run: number;
      cs: number | null;
      status: TimeStatus;
    }
  | {
      t: "import";
      competitionId: string;
      rows: readonly {
        regId: string;
        run: number;
        cs: number | null;
        status: TimeStatus;
      }[];
    }
  | { t: "clearResult"; id: string };

export type Outcome = { ok: true; state: State } | { ok: false; error: string };

export const MAX_REGISTRATIONS = 500;
export const MAX_ENTRIES_PER_RIDER = 5;
export const MAX_VOTES_PER_VOTER = 5;

const ok = (state: State): Outcome => ({ ok: true, state });
const no = (error: string): Outcome => ({ ok: false, error });

const comp = (s: State, id: string) => s.competitions.find((c) => c.id === id);

function setComp(s: State, c: Competition): State {
  return {
    ...s,
    competitions: s.competitions.map((x) => (x.id === c.id ? c : x)),
  };
}

/** What may still change once a competition has been announced. */
const AFTER_APPROVAL = new Set<keyof Competition>([
  "blurb",
  "startTime",
  "sponsors",
  "prizes",
  "judges",
  "capacity",
  "registrationCloses",
]);

export function apply(s: State, a: Action, ctx: Ctx): Outcome {
  switch (a.t) {
    case "create": {
      if (s.competitions.some((c) => c.id === a.competition.id))
        return no("That competition already exists.");
      return ok({
        ...s,
        competitions: [
          ...s.competitions,
          {
            ...a.competition,
            status: "draft",
            approval: undefined,
            resultsOfficial: false,
          },
        ],
      });
    }
    case "adopt": {
      if (s.competitions.some((c) => c.id === a.competition.id))
        return no("You already have a copy.");
      return ok({
        ...s,
        competitions: [...s.competitions, a.competition],
        data: {
          regs: [...s.data.regs, ...a.data.regs],
          entries: [...s.data.entries, ...a.data.entries],
          scores: [...s.data.scores, ...a.data.scores],
          votes: [...s.data.votes, ...a.data.votes],
          results: [...s.data.results, ...a.data.results],
        },
      });
    }
    case "update": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      if (c.status === "complete" || c.status === "cancelled")
        return no("A finished competition can't be edited.");
      const keys = Object.keys(a.patch) as (keyof Competition)[];
      const locked = ["status", "approval", "resultsOfficial", "id", "demo"];
      if (keys.some((k) => locked.includes(k)))
        return no("That can only change through its own step.");
      if (c.status !== "draft" && c.status !== "proposed") {
        const bad = keys.filter((k) => !AFTER_APPROVAL.has(k));
        if (bad.length)
          return no(
            `Once announced, ${bad.join(", ")} can't change. Cancel and start a new one if it must.`,
          );
      }
      const next = { ...c, ...a.patch };
      return ok(
        setComp(
          s,
          a.patch.date &&
            !a.patch.season &&
            /^\d{4}-\d{2}-\d{2}$/.test(a.patch.date)
            ? { ...next, season: seasonOf(a.patch.date) }
            : next,
        ),
      );
    }
    case "propose": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      if (c.status !== "draft") return no("Only a draft can be proposed.");
      return ok(setComp(s, { ...c, status: "proposed" }));
    }
    case "approve": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      if (c.status !== "draft" && c.status !== "proposed")
        return no("It's already approved.");
      if (!a.by.trim())
        return no(
          "Approval needs the name of the person authorised to announce it.",
        );
      const issues = publishIssues(c, ctx.today);
      if (issues.length) return no(issues[0]!);
      return ok(
        setComp(s, {
          ...c,
          status: "approved",
          approval: { by: a.by.trim(), at: ctx.nowIso, paidApproved: false },
        }),
      );
    }
    case "approvePaid": {
      const c = comp(s, a.id);
      if (!c?.approval) return no("Approve the competition first.");
      if (!isPaid(c)) return no("This competition is free.");
      if (!a.by.trim()) return no("Say who is approving paid entry.");
      if (c.status !== "approved" && c.status !== "open")
        return no("It's too late to change that.");
      return ok(
        setComp(s, { ...c, approval: { ...c.approval, paidApproved: true } }),
      );
    }
    case "openRegistration": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      const why = canOpenRegistration(c);
      if (why) return no(why);
      return ok(setComp(s, { ...c, status: "open" }));
    }
    case "start": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      if (c.status !== "open" && c.status !== "approved")
        return no("Only an approved competition can go live.");
      return ok(setComp(s, { ...c, status: "live" }));
    }
    case "complete": {
      const c = comp(s, a.id);
      if (!c || c.status !== "live")
        return no("Only a live competition can finish.");
      return ok(setComp(s, { ...c, status: "complete" }));
    }
    case "confirmResults": {
      const c = comp(s, a.id);
      if (!c || (c.status !== "live" && c.status !== "complete"))
        return no("Results are confirmed after the event.");
      const has = isTimed(c)
        ? s.data.results.some((r) => r.competitionId === c.id)
        : isJudged(c)
          ? s.data.scores.some((r) => r.competitionId === c.id)
          : s.data.votes.some((v) => v.competitionId === c.id);
      if (!has) return no("There are no results to confirm yet.");
      return ok(
        setComp(s, { ...c, status: "complete", resultsOfficial: true }),
      );
    }
    case "cancel": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      if (c.status === "complete") return no("It's already finished.");
      return ok(setComp(s, { ...c, status: "cancelled" }));
    }
    case "remove": {
      const c = comp(s, a.id);
      if (!c) return no("No such competition.");
      if (
        c.status !== "draft" &&
        c.status !== "proposed" &&
        c.status !== "cancelled"
      )
        return no("Cancel it first. Riders may have registered.");
      return ok({
        ...s,
        competitions: s.competitions.filter((x) => x.id !== a.id),
        data: dropCompetition(s.data, a.id),
      });
    }

    case "register": {
      const c = comp(s, a.competitionId);
      if (!c) return no("No such competition.");
      const issues = registerIssues(c, a.draft, s.data.regs, ctx.today);
      if (issues.length) return no(issues[0]!);
      if (
        s.data.regs.filter((r) => r.competitionId === c.id).length >=
        MAX_REGISTRATIONS
      )
        return no("This event has reached its registration limit.");
      const bibs = s.data.regs
        .filter((r) => r.competitionId === c.id)
        .map((r) => r.bib ?? 0);
      const full = isFull(c, s.data.regs);
      const minor = a.draft.ageBand !== "adult";
      const reg: Registration = {
        id: ctx.newId(),
        competitionId: c.id,
        name: a.draft.name.trim(),
        personKey: personKeyOf(a.draft.name, a.draft.ageBand),
        ageBand: a.draft.ageBand,
        guardian:
          minor && a.draft.guardianName
            ? { name: a.draft.guardianName.trim(), consent: true }
            : undefined,
        sport: a.draft.sport,
        division: a.draft.division,
        teamName: a.draft.teamName?.trim() || undefined,
        bib: Math.max(0, ...bibs) + 1,
        contact: a.draft.contact?.trim() || undefined,
        waiverAccepted: true,
        voter: s.voter,
        mediaConsent:
          a.draft.ageBand === "child" ? false : a.draft.mediaConsent,
        payment: isPaid(c) ? "due" : "none",
        status: full ? "waitlist" : "registered",
        createdAt: ctx.nowIso,
      };
      return ok({ ...s, data: { ...s.data, regs: [...s.data.regs, reg] } });
    }
    case "withdraw": {
      const r = reg(s, a.regId);
      if (!r) return no("No such rider.");
      const c = comp(s, r.competitionId);
      let regs = s.data.regs.map((x) =>
        x.id === r.id ? { ...x, status: "withdrawn" as const } : x,
      );
      if (c && r.status !== "waitlist") {
        const next = regs.find(
          (x) => x.competitionId === c.id && x.status === "waitlist",
        );
        if (next)
          regs = regs.map((x) =>
            x.id === next.id ? { ...x, status: "registered" as const } : x,
          );
      }
      return ok({ ...s, data: { ...s.data, regs } });
    }
    case "payment": {
      const r = reg(s, a.regId);
      const c = r && comp(s, r.competitionId);
      if (!r || !c) return no("No such rider.");
      if (!isPaid(c) && a.state !== "none")
        return no("This competition is free.");
      if (isPaid(c) && !c.approval?.paidApproved)
        return no("Approve paid entry before recording payments.");
      return ok(patchReg(s, r.id, { payment: a.state }));
    }
    case "checkIn": {
      const r = reg(s, a.regId);
      const c = r && comp(s, r.competitionId);
      if (!r || !c) return no("No such rider.");
      if (r.status !== "registered")
        return no("Only a registered rider checks in.");
      if (isPaid(c) && r.payment === "due")
        return no("Payment is still due. Mark it paid or waived first.");
      return ok(patchReg(s, r.id, { status: "checked-in" }));
    }
    case "bib": {
      const r = reg(s, a.regId);
      if (!r) return no("No such rider.");
      if (!Number.isInteger(a.bib) || a.bib < 1 || a.bib > 9999)
        return no("A bib is a number from 1 to 9999.");
      if (
        s.data.regs.some(
          (x) =>
            x.competitionId === r.competitionId &&
            x.id !== r.id &&
            x.bib === a.bib,
        )
      )
        return no(`Bib ${a.bib} is taken.`);
      return ok(patchReg(s, r.id, { bib: a.bib }));
    }

    case "entry": {
      const r = reg(s, a.regId);
      const c = r && comp(s, r.competitionId);
      if (!r || !c) return no("No such rider.");
      if (r.status === "withdrawn" || r.status === "waitlist")
        return no("Only riders in the field can submit.");
      if (c.status !== "open" && c.status !== "live")
        return no(
          "Submissions open once registration does and close when the event finishes.",
        );
      if (!mediaAllowed(r))
        return no(
          r.ageBand === "child"
            ? "Photos and clips from riders under 13 aren't shown publicly."
            : "You didn't agree to your photos being shown. Re-register to change that.",
        );
      if (
        s.data.entries.filter(
          (e) => e.regId === r.id && e.status !== "rejected",
        ).length >= MAX_ENTRIES_PER_RIDER
      )
        return no(
          `That's ${MAX_ENTRIES_PER_RIDER} submissions. Remove one first.`,
        );
      const cap = checkEntryCaption(a.caption);
      if (!cap.ok) return no(cap.reason);
      if (!a.image.startsWith("data:image/"))
        return no("That isn't a picture.");
      const e: Entry = {
        id: ctx.newId(),
        competitionId: c.id,
        regId: r.id,
        kind: a.kind,
        image: a.image,
        caption: a.caption.trim(),
        status: "pending",
        createdAt: ctx.nowIso,
      };
      return ok({ ...s, data: { ...s.data, entries: [...s.data.entries, e] } });
    }
    case "moderate": {
      if (!s.data.entries.some((e) => e.id === a.entryId))
        return no("No such entry.");
      return ok({
        ...s,
        data: {
          ...s.data,
          entries: s.data.entries.map((e) =>
            e.id === a.entryId ? { ...e, status: a.status } : e,
          ),
        },
      });
    }
    case "vote": {
      const e = s.data.entries.find((x) => x.id === a.entryId);
      const c = e && comp(s, e.competitionId);
      const r = e && reg(s, e.regId);
      if (!e || !c || !r) return no("No such entry.");
      if (c.status !== "live" && c.status !== "open")
        return no("Voting is open while the event is on.");
      if (c.resultsOfficial) return no("Voting is closed.");
      if (e.status !== "approved") return no("That entry isn't up yet.");
      if (r.voter && r.voter === s.voter)
        return no("You can't vote for your own entry.");
      if (s.data.votes.some((v) => v.entryId === e.id && v.voter === s.voter))
        return no("You already voted for that one.");
      if (
        s.data.votes.filter(
          (v) => v.competitionId === c.id && v.voter === s.voter,
        ).length >= MAX_VOTES_PER_VOTER
      )
        return no(
          `You have ${MAX_VOTES_PER_VOTER} votes. Take one back to use it elsewhere.`,
        );
      return ok({
        ...s,
        data: {
          ...s.data,
          votes: [
            ...s.data.votes,
            { competitionId: c.id, entryId: e.id, voter: s.voter },
          ],
        },
      });
    }
    case "unvote": {
      const e = s.data.entries.find((x) => x.id === a.entryId);
      const c = e && comp(s, e.competitionId);
      if (c?.resultsOfficial) return no("Voting is closed.");
      return ok({
        ...s,
        data: {
          ...s.data,
          votes: s.data.votes.filter(
            (v) => !(v.entryId === a.entryId && v.voter === s.voter),
          ),
        },
      });
    }

    case "score": {
      const r = reg(s, a.regId);
      const c = r && comp(s, r.competitionId);
      if (!r || !c) return no("No such rider.");
      if (!isJudged(c)) return no("This competition isn't judged.");
      if (c.status !== "live" && c.status !== "complete")
        return no("Judging happens on the day.");
      if (c.resultsOfficial)
        return no("Results are confirmed. Scores are locked.");
      if (!c.judges.includes(a.judge))
        return no("That isn't one of the named judges.");
      if (!validScore(a.value)) return no("A score is 0 to 10, one decimal.");
      const runs = c.timing?.runs ?? 2;
      if (!Number.isInteger(a.run) || a.run < 1 || a.run > runs)
        return no(`Runs are 1 to ${runs}.`);
      if (r.status === "withdrawn" || r.status === "waitlist")
        return no("That rider isn't in the field.");
      const scores = [
        ...s.data.scores.filter(
          (x) => !(x.regId === r.id && x.judge === a.judge && x.run === a.run),
        ),
        {
          id: ctx.newId(),
          competitionId: c.id,
          regId: r.id,
          judge: a.judge,
          run: a.run,
          value: Math.round(a.value * 10) / 10,
        },
      ];
      return ok({ ...s, data: { ...s.data, scores } });
    }
    case "time": {
      const r = reg(s, a.regId);
      const c = r && comp(s, r.competitionId);
      if (!r || !c) return no("No such rider.");
      const why = timedWhy(c, a.run, a.cs, a.status);
      if (why) return no(why);
      const row: TimedResult = {
        id: ctx.newId(),
        competitionId: c.id,
        regId: r.id,
        run: a.run,
        cs: a.status === "ok" ? a.cs : null,
        status: a.status,
        source: "manual",
      };
      return ok({
        ...s,
        data: { ...s.data, results: mergeResults(s.data.results, [row]) },
      });
    }
    case "import": {
      const c = comp(s, a.competitionId);
      if (!c) return no("No such competition.");
      for (const row of a.rows) {
        const r = reg(s, row.regId);
        if (!r || r.competitionId !== c.id)
          return no("A bib in that file isn't in this event.");
        const why = timedWhy(c, row.run, row.cs, row.status);
        if (why) return no(why);
      }
      const rows: TimedResult[] = a.rows.map((row) => ({
        id: ctx.newId(),
        competitionId: c.id,
        regId: row.regId,
        run: row.run,
        cs: row.status === "ok" ? row.cs : null,
        status: row.status,
        source: "import",
      }));
      return ok({
        ...s,
        data: { ...s.data, results: mergeResults(s.data.results, rows) },
      });
    }
    case "clearResult": {
      const r = s.data.results.find((x) => x.id === a.id);
      const c = r && comp(s, r.competitionId);
      if (c?.resultsOfficial)
        return no("Results are confirmed. They're locked.");
      return ok({
        ...s,
        data: {
          ...s.data,
          results: s.data.results.filter((x) => x.id !== a.id),
        },
      });
    }
  }
}

function timedWhy(
  c: Competition,
  run: number,
  cs: number | null,
  status: TimeStatus,
): string | null {
  if (!isTimed(c)) return "This competition isn't timed.";
  if (!c.timing?.sanctioned)
    return "Times are accepted only from a designated, resort-run course.";
  if (c.status !== "live" && c.status !== "complete")
    return "Times are entered on the day.";
  if (c.resultsOfficial) return "Results are confirmed. Times are locked.";
  if (!Number.isInteger(run) || run < 1 || run > c.timing.runs)
    return `Runs are 1 to ${c.timing.runs}.`;
  if (status === "ok" && (cs === null || cs < 300 || cs > 180000))
    return "A time is between 3 seconds and 30 minutes.";
  return null;
}

const reg = (s: State, id: string) => s.data.regs.find((r) => r.id === id);

function patchReg(s: State, id: string, patch: Partial<Registration>): State {
  return {
    ...s,
    data: {
      ...s.data,
      regs: s.data.regs.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    },
  };
}

function dropCompetition(d: CompetitionData, id: string): CompetitionData {
  return {
    regs: d.regs.filter((x) => x.competitionId !== id),
    entries: d.entries.filter((x) => x.competitionId !== id),
    scores: d.scores.filter((x) => x.competitionId !== id),
    votes: d.votes.filter((x) => x.competitionId !== id),
    results: d.results.filter((x) => x.competitionId !== id),
  };
}

/** A blank competition for the organizer's form. Nothing here is announced. */
export function blankCompetition(
  id: string,
  mountainId: string,
  today: string,
): Competition {
  return {
    id,
    mountainId,
    title: "",
    blurb: "",
    discipline: "rail-jam",
    method: "judged",
    format: "individual",
    sports: ["ski", "snowboard"],
    divisions: ["beginner", "intermediate", "expert"],
    date: "",
    registrationOpens: today,
    registrationCloses: "",
    venue: "",
    organizer: { name: "", kind: "independent" },
    fee: { cents: 0, currency: "CAD", refundPolicy: "", howToPay: "" },
    allowMinors: false,
    waiver: "",
    safety: {
      helmetRequired: true,
      firstAid: "",
      courseInspection: false,
      insuranceConfirmed: false,
    },
    permission: { status: "not-asked" },
    judges: [],
    judgedPct: 70,
    sponsors: [],
    prizes: [],
    season: seasonOf(today),
    status: "draft",
    resultsOfficial: false,
    demo: false,
  };
}
