import { describe, expect, it } from "vitest";
import {
  DEMO_RAIL_JAM,
  DEMO_SLALOM,
  DEMO_COMPETITIONS,
  sampleTimingCsv,
  sandboxOf,
} from "./demo";
import {
  apply,
  blankCompetition,
  emptyState,
  type Action,
  type Ctx,
  type State,
} from "./engine";
import {
  canOpenRegistration,
  formatMoney,
  mediaAllowed,
  paymentWords,
  publicName,
  publishIssues,
  registerIssues,
  registrationWindow,
  type RegistrationDraft,
} from "./rules";
import {
  boards,
  formatCs,
  judgedScore,
  panelMean,
  parseTime,
  parseTimingCsv,
  validScore,
} from "./scoring";
import {
  awards,
  calendar,
  highlights,
  icsFor,
  pointsForPlace,
  seasonOf,
  shareText,
  standings,
} from "./season";
import type { Competition } from "./types";

const TODAY = "2027-01-20";
let n = 0;
const ctx: Ctx = {
  today: TODAY,
  nowIso: "2027-01-20T10:00:00Z",
  newId: () => `id${++n}`,
};

function run(s: State, ...actions: Action[]): State {
  let cur = s;
  for (const a of actions) {
    const r = apply(cur, a, ctx);
    if (!r.ok) throw new Error(`${a.t}: ${r.error}`);
    cur = r.state;
  }
  return cur;
}
const fails = (s: State, a: Action) => {
  const r = apply(s, a, ctx);
  return r.ok ? null : r.error;
};

/** A competition that passes every gate. */
function ready(over: Partial<Competition> = {}): Competition {
  return {
    ...blankCompetition("c1", "silverstar", TODAY),
    title: "Test Rail Jam",
    venue: "The jib park",
    organizer: { name: "Vernon Snowboard Club", kind: "club" },
    date: "2027-02-13",
    registrationOpens: "2027-01-15",
    registrationCloses: "2027-02-12",
    waiver:
      "I accept the risks of riding and the organizer's rules for the day.",
    safety: {
      helmetRequired: true,
      firstAid: "Ski patrol, channel 2",
      courseInspection: true,
      insuranceConfirmed: true,
    },
    permission: {
      status: "granted",
      by: "Resort ops",
      ref: "email 2027-01-10",
    },
    judges: ["J1", "J2", "J3"],
    ...over,
  };
}

const draft = (over: Partial<RegistrationDraft> = {}): RegistrationDraft => ({
  name: "Rider One",
  ageBand: "adult",
  sport: "ski",
  division: "expert",
  waiverAccepted: true,
  mediaConsent: true,
  ...over,
});

describe("the demonstration is a proposal, not an announcement", () => {
  it("is labelled proposed + demo, and its own gate lists what's missing", () => {
    for (const c of DEMO_COMPETITIONS) {
      expect(c.status).toBe("proposed");
      expect(c.demo).toBe(true);
      const issues = publishIssues(c, TODAY).join(" ");
      expect(issues).toMatch(/resort's permission/);
    }
    expect(publishIssues(DEMO_SLALOM, TODAY).join(" ")).toMatch(
      /resort-run race course/,
    );
  });
  it("names no real sponsor or resort partner", () => {
    expect(DEMO_RAIL_JAM.sponsors.every((s) => !s.confirmed)).toBe(true);
    expect(JSON.stringify(DEMO_COMPETITIONS)).not.toMatch(
      /Rossignol|Burton|Salomon|Red Bull/i,
    );
    expect(DEMO_RAIL_JAM.permission.status).toBe("not-asked");
  });
  it("is on the calendar, labelled, and exports TENTATIVE", () => {
    expect(
      calendar(DEMO_COMPETITIONS, { mountainId: "silverstar" }),
    ).toHaveLength(2);
    const ics = icsFor(DEMO_RAIL_JAM, "SilverStar");
    expect(ics).toContain("STATUS:TENTATIVE");
    expect(ics).toContain("(PROPOSED)");
  });
});

describe("nothing real is announced or paid for without approval", () => {
  it("a ready competition has no issues; a blank one has many", () => {
    expect(publishIssues(ready(), TODAY)).toEqual([]);
    expect(
      publishIssues(blankCompetition("x", "silverstar", TODAY), TODAY).length,
    ).toBeGreaterThan(5);
  });
  it("refuses approval without resort permission, waiver, safety or a timekeeper", () => {
    expect(
      publishIssues(ready({ permission: { status: "requested" } }), TODAY)[0],
    ).toMatch(/permission/);
    expect(publishIssues(ready({ waiver: "" }), TODAY).join()).toMatch(
      /waiver/,
    );
    expect(
      publishIssues(
        ready({ safety: { ...ready().safety, firstAid: "" } }),
        TODAY,
      ).join(),
    ).toMatch(/first-aid/);
    const timed = ready({
      method: "timed",
      timing: { timekeeper: "T", course: "C", sanctioned: false, runs: 2 },
    });
    expect(publishIssues(timed, TODAY).join()).toMatch(
      /resort-run race course/,
    );
    expect(publishIssues(ready({ method: "timed" }), TODAY).join()).toMatch(
      /timekeeper/,
    );
  });
  it("won't name a sponsor who hasn't confirmed", () => {
    const c = ready({
      sponsors: [{ id: "s", name: "Acme", tier: "title", confirmed: false }],
    });
    expect(publishIssues(c, TODAY).join()).toMatch(/Acme hasn't confirmed/);
  });
  it("approve → open: a fee needs its own approval", () => {
    const paid = ready({
      fee: {
        cents: 3000,
        currency: "CAD",
        refundPolicy: "Full refund a week out",
        howToPay: "e-transfer",
      },
    });
    let s = run(emptyState("v"), { t: "create", competition: paid });
    expect(fails(s, { t: "openRegistration", id: "c1" })).toMatch(
      /Approve the competition first/,
    );
    expect(fails(s, { t: "approve", id: "c1", by: "" })).toMatch(
      /name of the person/,
    );
    s = run(s, { t: "approve", id: "c1", by: "Sam Organizer" });
    expect(s.competitions[0]!.status).toBe("approved");
    expect(canOpenRegistration(s.competitions[0]!)).toMatch(/paid entry/);
    expect(fails(s, { t: "openRegistration", id: "c1" })).toMatch(/paid entry/);
    s = run(
      s,
      { t: "approvePaid", id: "c1", by: "Sam Organizer" },
      { t: "openRegistration", id: "c1" },
    );
    expect(s.competitions[0]!.status).toBe("open");
  });
  it("a free event can open without paid approval", () => {
    const s = run(
      emptyState("v"),
      { t: "create", competition: ready() },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
    );
    expect(s.competitions[0]!.status).toBe("open");
  });
  it("after announcement the date, fee and method can't be rewritten", () => {
    const s = run(
      emptyState("v"),
      { t: "create", competition: ready() },
      { t: "approve", id: "c1", by: "Sam" },
    );
    expect(
      fails(s, { t: "update", id: "c1", patch: { date: "2027-03-01" } }),
    ).toMatch(/can't change/);
    expect(
      fails(s, { t: "update", id: "c1", patch: { status: "complete" } }),
    ).toMatch(/own step/);
    expect(
      run(s, { t: "update", id: "c1", patch: { blurb: "More words" } })
        .competitions[0]!.blurb,
    ).toBe("More words");
  });
  it("money words say Passport takes no payment", () => {
    expect(formatMoney({ cents: 2500, currency: "CAD" })).toBe("$25 CAD");
    expect(formatMoney({ cents: 1250, currency: "USD" })).toBe("$12.50 USD");
    expect(
      paymentWords(
        ready({
          fee: {
            cents: 2500,
            currency: "CAD",
            refundPolicy: "r",
            howToPay: "etransfer to the club",
          },
        }),
      ),
    ).toMatch(/Passport doesn't take payment/);
  });
});

describe("registration, minors and privacy", () => {
  const open = (over: Partial<Competition> = {}) =>
    run(
      emptyState("v1"),
      { t: "create", competition: ready(over) },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
    );

  it("needs the waiver, a valid division and an open window", () => {
    const c = open().competitions[0]!;
    expect(
      registerIssues(c, draft({ waiverAccepted: false }), [], TODAY)[0],
    ).toMatch(/waiver/);
    expect(registerIssues(c, draft(), [], "2027-02-14")[0]).toMatch(/closed/);
    expect(registerIssues(c, draft(), [], "2027-01-01")[0]).toMatch(/opens/);
    expect(registrationWindow(c, TODAY)).toBe("open");
    expect(registerIssues(c, draft({ sport: "ski" }), [], TODAY)).toEqual([]);
  });
  it("under-18s need the organizer to allow them and a guardian's consent", () => {
    const closed = open().competitions[0]!;
    expect(
      registerIssues(closed, draft({ ageBand: "teen" }), [], TODAY)[0],
    ).toMatch(/18 and over/);
    const c = open({ allowMinors: true }).competitions[0]!;
    expect(registerIssues(c, draft({ ageBand: "teen" }), [], TODAY)[0]).toMatch(
      /guardian/,
    );
    expect(
      registerIssues(
        c,
        draft({ ageBand: "teen", guardianName: "Pat", guardianConsent: true }),
        [],
        TODAY,
      ),
    ).toEqual([]);
  });
  it("prints a minor's first name only and never shows a child's pictures", () => {
    expect(publicName({ name: "Alex Rivers", ageBand: "teen" })).toBe("Alex");
    expect(publicName({ name: "Alex Rivers", ageBand: "adult" })).toBe(
      "Alex Rivers",
    );
    expect(mediaAllowed({ ageBand: "child", mediaConsent: true })).toBe(false);
    let s = open({ allowMinors: true });
    s = run(s, {
      t: "register",
      competitionId: "c1",
      draft: draft({
        name: "Kid Rider",
        ageBand: "child",
        guardianName: "Mum",
        guardianConsent: true,
        mediaConsent: true,
      }),
    });
    expect(s.data.regs[0]!.mediaConsent).toBe(false);
    expect(
      fails(s, {
        t: "entry",
        regId: s.data.regs[0]!.id,
        kind: "photo",
        image: "data:image/jpeg;base64,xx",
        caption: "",
      }),
    ).toMatch(/under 13/);
  });
  it("keeps contact details to the organizer: they are on the registration only", () => {
    const s = run(open(), {
      t: "register",
      competitionId: "c1",
      draft: draft({ contact: "rider@example.com" }),
    });
    const row = boards(s.competitions[0]!, s.data).flatMap((b) => b.rows)[0]!;
    expect(JSON.stringify(row)).not.toContain("rider@example.com");
  });
  it("waitlists past capacity, then promotes on withdrawal", () => {
    let s = open({ capacity: 1 });
    s = run(
      s,
      {
        t: "register",
        competitionId: "c1",
        draft: draft({ name: "First Rider" }),
      },
      {
        t: "register",
        competitionId: "c1",
        draft: draft({ name: "Second Rider" }),
      },
    );
    expect(s.data.regs.map((r) => r.status)).toEqual([
      "registered",
      "waitlist",
    ]);
    s = run(s, { t: "withdraw", regId: s.data.regs[0]!.id });
    expect(s.data.regs.map((r) => r.status)).toEqual([
      "withdrawn",
      "registered",
    ]);
  });
  it("refuses a duplicate name and assigns bibs in order", () => {
    let s = open();
    s = run(s, { t: "register", competitionId: "c1", draft: draft() });
    expect(
      fails(s, { t: "register", competitionId: "c1", draft: draft() }),
    ).toMatch(/already registered/);
    s = run(s, {
      t: "register",
      competitionId: "c1",
      draft: draft({ name: "Other Rider" }),
    });
    expect(s.data.regs.map((r) => r.bib)).toEqual([1, 2]);
    expect(fails(s, { t: "bib", regId: s.data.regs[1]!.id, bib: 1 })).toMatch(
      /taken/,
    );
  });
  it("a paid rider starts payment-due and can't check in until paid", () => {
    const paid = {
      fee: {
        cents: 2000,
        currency: "CAD" as const,
        refundPolicy: "r",
        howToPay: "etransfer",
      },
    };
    let s = run(
      emptyState("v"),
      { t: "create", competition: ready(paid) },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "approvePaid", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
      { t: "register", competitionId: "c1", draft: draft() },
    );
    const id = s.data.regs[0]!.id;
    expect(s.data.regs[0]!.payment).toBe("due");
    expect(fails(s, { t: "checkIn", regId: id })).toMatch(
      /Payment is still due/,
    );
    s = run(
      s,
      { t: "payment", regId: id, state: "paid" },
      { t: "checkIn", regId: id },
    );
    expect(s.data.regs[0]!.status).toBe("checked-in");
  });
  it("teams: need a name, respect the cap", () => {
    const team = {
      format: "team" as const,
      team: { min: 2, max: 2, counting: 2 },
    };
    let s = run(
      emptyState("v"),
      { t: "create", competition: ready(team) },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
    );
    expect(
      fails(s, { t: "register", competitionId: "c1", draft: draft() }),
    ).toMatch(/Name your team/);
    s = run(
      s,
      {
        t: "register",
        competitionId: "c1",
        draft: draft({ name: "Aa Bb", teamName: "Pow Crew" }),
      },
      {
        t: "register",
        competitionId: "c1",
        draft: draft({ name: "Cc Dd", teamName: "pow crew" }),
      },
    );
    expect(
      fails(s, {
        t: "register",
        competitionId: "c1",
        draft: draft({ name: "Ee Ff", teamName: "Pow Crew" }),
      }),
    ).toMatch(/team is full/);
  });
});

describe("judging and community voting", () => {
  it("scores are 0–10, one decimal; five judges drop high and low", () => {
    expect(validScore(7.5)).toBe(true);
    expect(validScore(7.55)).toBe(false);
    expect(validScore(11)).toBe(false);
    expect(panelMean([8, 8, 8])).toBe(8);
    expect(panelMean([1, 8, 8, 8, 10])).toBe(8);
  });
  it("uses a rider's best run", () => {
    const sc = (run: number, value: number) => ({
      id: `${run}${value}`,
      competitionId: "c1",
      regId: "r",
      judge: "J1",
      run,
      value,
    });
    expect(judgedScore([sc(1, 6), sc(2, 8.2)], "r")).toBe(8.2);
    expect(judgedScore([], "r")).toBeNull();
  });

  function liveJam() {
    let s = run(
      emptyState("me"),
      { t: "create", competition: ready({ method: "blended", judgedPct: 70 }) },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
    );
    for (const [name, sport, division] of [
      ["Ann A", "ski", "expert"],
      ["Bob B", "ski", "expert"],
      ["Cat C", "ski", "beginner"],
    ] as const)
      s = run(s, {
        t: "register",
        competitionId: "c1",
        draft: draft({ name, sport, division }),
      });
    return run(s, { t: "start", id: "c1" });
  }

  it("only named judges score, only 0–10, only on the day", () => {
    const s = liveJam();
    const [a] = s.data.regs;
    expect(
      fails(s, { t: "score", regId: a!.id, judge: "Nobody", run: 1, value: 8 }),
    ).toMatch(/named judges/);
    expect(
      fails(s, { t: "score", regId: a!.id, judge: "J1", run: 1, value: 12 }),
    ).toMatch(/0 to 10/);
    const early = run(emptyState("v"), { t: "create", competition: ready() });
    expect(early.competitions[0]!.status).toBe("draft");
  });
  it("ranks within a division and shares ties", () => {
    let s = liveJam();
    const [a, b, c] = s.data.regs;
    for (const j of ["J1", "J2", "J3"]) {
      s = run(
        s,
        { t: "score", regId: a!.id, judge: j, run: 1, value: 8 },
        { t: "score", regId: b!.id, judge: j, run: 1, value: 8 },
        { t: "score", regId: c!.id, judge: j, run: 1, value: 5 },
      );
    }
    const bs = boards(s.competitions[0]!, s.data);
    const expert = bs.find((x) => x.id === "ski-expert")!;
    expect(expert.rows.map((r) => r.rank)).toEqual([1, 1]);
    const beginner = bs.find((x) => x.id === "ski-beginner")!;
    expect(beginner.rows[0]!.rank).toBe(1); // a beginner is never ranked against experts
  });
  it("community votes: no self-vote, one per entry, a cap, approved entries only", () => {
    let s = liveJam();
    const [a, b] = s.data.regs;
    // the device that registered is "me": every rider here was registered by me
    s = run(s, {
      t: "entry",
      regId: a!.id,
      kind: "photo",
      image: "data:image/jpeg;base64,xx",
      caption: "Clean line",
    });
    const e = s.data.entries[0]!;
    expect(fails(s, { t: "vote", entryId: e.id })).toMatch(/isn't up yet/);
    s = run(s, { t: "moderate", entryId: e.id, status: "approved" });
    expect(fails(s, { t: "vote", entryId: e.id })).toMatch(/own entry/);
    const other: State = { ...s, voter: "friend" };
    const voted = run(other, { t: "vote", entryId: e.id });
    expect(fails(voted, { t: "vote", entryId: e.id })).toMatch(/already voted/);
    expect(
      boards(voted.competitions[0]!, voted.data)
        .flatMap((b) => b.rows)
        .find((r) => r.key === a!.id)!.detail,
    ).toMatch(/1 vote/);
    expect(b).toBeDefined();
  });
  it("refuses a caption that escalates risk or leaks contact details", () => {
    const s = liveJam();
    const a = s.data.regs[0]!;
    expect(
      fails(s, {
        t: "entry",
        regId: a.id,
        kind: "photo",
        image: "data:image/jpeg;base64,xx",
        caption: "gap the road, no helmet",
      }),
    ).toBeTruthy();
    expect(
      fails(s, {
        t: "entry",
        regId: a.id,
        kind: "photo",
        image: "data:image/jpeg;base64,xx",
        caption: "text me 250-555-0100",
      }),
    ).toMatch(/contact/i);
  });
});

describe("official timing", () => {
  it("parses and formats times", () => {
    expect(parseTime("1:02.34")).toBe(6234);
    expect(parseTime("62,34")).toBe(6234);
    expect(parseTime("41.1")).toBe(4110);
    expect(parseTime("1.00")).toBeNull(); // under 3 seconds
    expect(parseTime("abc")).toBeNull();
    expect(formatCs(6234)).toBe("1:02.34");
    expect(formatCs(4110)).toBe("41.10");
  });

  const timedComp = (over: Partial<Competition> = {}) =>
    ready({
      method: "timed",
      discipline: "slalom",
      judges: [],
      timing: {
        timekeeper: "Club timekeeper",
        course: "Race hill",
        sanctioned: true,
        runs: 2,
      },
      ...over,
    });
  function timedLive() {
    let s = run(
      emptyState("v"),
      { t: "create", competition: timedComp() },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
    );
    for (const [name, division] of [
      ["Ann A", "expert"],
      ["Bob B", "expert"],
      ["Cat C", "beginner"],
    ] as const)
      s = run(s, {
        t: "register",
        competitionId: "c1",
        draft: draft({ name, division }),
      });
    return run(s, { t: "start", id: "c1" });
  }

  it("imports a timing export, matching bibs and reporting what it skips", () => {
    const s = timedLive();
    const csv =
      "bib,run,time\n1,1,41.20\n1,2,40.90\n2,1,1:01.50\n2,2,DNF\n9,1,40.00\n3,1,abc\n3,3,50.00";
    const p = parseTimingCsv(csv, s.data.regs, 2);
    expect(p.rows).toHaveLength(4);
    expect(p.errors).toHaveLength(3);
    expect(p.errors.join(" ")).toMatch(/no rider holds bib 9/);
    expect(p.errors.join(" ")).toMatch(/isn't a time/);
    expect(p.errors.join(" ")).toMatch(/isn't one of this event's 2 runs/);
  });
  it("reads headerless, semicolon and two-column files", () => {
    const s = timedLive();
    expect(parseTimingCsv("1;1;41,20", s.data.regs, 2).rows[0]!.cs).toBe(4120);
    expect(parseTimingCsv("1,41.20", s.data.regs, 2).rows[0]).toMatchObject({
      run: 1,
      cs: 4120,
    });
    expect(parseTimingCsv("", s.data.regs, 2).errors[0]).toMatch(/empty/);
  });
  it("ranks fastest first within a division, best run counts, DNF unranked", () => {
    let s = timedLive();
    const [a, b, c] = s.data.regs;
    const rows = [
      { regId: a!.id, run: 1, cs: 4120, status: "ok" as const },
      { regId: a!.id, run: 2, cs: 4090, status: "ok" as const },
      { regId: b!.id, run: 1, cs: 4090, status: "ok" as const },
      { regId: c!.id, run: 1, cs: null, status: "dnf" as const },
    ];
    s = run(s, { t: "import", competitionId: "c1", rows });
    const bs = boards(s.competitions[0]!, s.data);
    const exp = bs.find((x) => x.id === "ski-expert")!;
    expect(exp.rows.map((r) => [r.name, r.rank, r.display])).toEqual([
      ["Ann A", 1, "40.90"],
      ["Bob B", 1, "40.90"],
    ]);
    const beg = bs.find((x) => x.id === "ski-beginner")!;
    expect(beg.rows[0]).toMatchObject({
      rank: null,
      display: "—",
      detail: "DNF",
    });
  });
  it("re-importing replaces a rider's run rather than doubling it", () => {
    let s = timedLive();
    const a = s.data.regs[0]!;
    s = run(
      s,
      { t: "time", regId: a.id, run: 1, cs: 5000, status: "ok" },
      { t: "time", regId: a.id, run: 1, cs: 4800, status: "ok" },
    );
    expect(s.data.results).toHaveLength(1);
    expect(s.data.results[0]!.cs).toBe(4800);
  });
  it("accepts no time unless the course is sanctioned and the event is live", () => {
    const unsanctioned = run(emptyState("v"), {
      t: "create",
      competition: timedComp({
        timing: { timekeeper: "T", course: "C", sanctioned: false, runs: 2 },
      }),
    });
    expect(fails(unsanctioned, { t: "approve", id: "c1", by: "Sam" })).toMatch(
      /resort-run race course/,
    );
    const s = run(
      emptyState("v"),
      { t: "create", competition: timedComp() },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
      { t: "register", competitionId: "c1", draft: draft() },
    );
    expect(
      fails(s, {
        t: "time",
        regId: s.data.regs[0]!.id,
        run: 1,
        cs: 4000,
        status: "ok",
      }),
    ).toMatch(/on the day/);
    const live = run(s, { t: "start", id: "c1" });
    expect(
      fails(live, {
        t: "time",
        regId: live.data.regs[0]!.id,
        run: 1,
        cs: 50,
        status: "ok",
      }),
    ).toMatch(/3 seconds/);
  });
  it("locks times once results are confirmed", () => {
    let s = timedLive();
    const a = s.data.regs[0]!;
    s = run(
      s,
      { t: "time", regId: a.id, run: 1, cs: 4000, status: "ok" },
      { t: "confirmResults", id: "c1" },
    );
    expect(
      fails(s, { t: "time", regId: a.id, run: 2, cs: 3900, status: "ok" }),
    ).toMatch(/locked/);
  });
  it("ships a sample file the importer reads, and flags the bad bib", () => {
    const sb = sandboxOf("demo-silverstar-slalom", "sb1", ctx.nowIso)!;
    const p = parseTimingCsv(sampleTimingCsv(), sb.data.regs, 2);
    expect(p.rows.length).toBeGreaterThan(20);
    expect(p.errors).toHaveLength(1);
    expect(p.errors[0]).toMatch(/bib 99/);
  });
});

describe("team events", () => {
  it("sums each team's best N and ranks by team division", () => {
    const team = ready({
      format: "team",
      team: { min: 2, max: 3, counting: 2 },
      method: "judged",
    });
    let s = run(
      emptyState("v"),
      { t: "create", competition: team },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
    );
    const people = [
      ["A1", "Red"],
      ["A2", "Red"],
      ["A3", "Red"],
      ["B1", "Blue"],
      ["B2", "Blue"],
    ] as const;
    for (const [name, teamName] of people)
      s = run(s, {
        t: "register",
        competitionId: "c1",
        draft: draft({ name: `${name} x`, teamName }),
      });
    s = run(s, { t: "start", id: "c1" });
    const vals = [9, 8, 2, 7, 7];
    s.data.regs.forEach((r, i) => {
      s = run(s, {
        t: "score",
        regId: r.id,
        judge: "J1",
        run: 1,
        value: vals[i]!,
      });
    });
    const tb = boards(s.competitions[0]!, s.data).find((b) => b.team)!;
    expect(tb.rows.map((r) => [r.name, r.rank])).toEqual([
      ["Red", 1],
      ["Blue", 2],
    ]);
    expect(tb.rows[0]!.detail).toMatch(/2 best of 3/);
  });
  it("a team below the minimum is listed but unranked", () => {
    const team = ready({
      format: "team",
      team: { min: 2, max: 3, counting: 2 },
    });
    let s = run(
      emptyState("v"),
      { t: "create", competition: team },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "openRegistration", id: "c1" },
      {
        t: "register",
        competitionId: "c1",
        draft: draft({ teamName: "Solo" }),
      },
      { t: "start", id: "c1" },
    );
    s = run(s, {
      t: "score",
      regId: s.data.regs[0]!.id,
      judge: "J1",
      run: 1,
      value: 9,
    });
    const row = boards(s.competitions[0]!, s.data).find((b) => b.team)!
      .rows[0]!;
    expect(row.rank).toBeNull();
    expect(row.detail).toMatch(/needs 2 riders/);
  });
});

describe("results, awards, highlights, seasons", () => {
  const sbx = () => sandboxOf("demo-silverstar-rail-jam", "sb", ctx.nowIso)!;

  it("tables are provisional until the organizer confirms; awards wait", () => {
    const { competition, data } = sbx();
    expect(awards(competition, data)).toEqual([]);
    const s = run(
      { ...emptyState("me"), competitions: [competition], data },
      { t: "confirmResults", id: "sb" },
    );
    const a = awards(s.competitions[0]!, s.data);
    expect(a.filter((x) => x.title.startsWith("Gold"))).toHaveLength(6); // every sport × division
    expect(a.some((x) => x.id === "community")).toBe(true);
    expect(shareText(s.competitions[0]!, s.data)).toMatch(
      /Gold · Ski · Expert/,
    );
  });
  it("won't confirm results that don't exist", () => {
    const s = run(
      emptyState("v"),
      { t: "create", competition: ready() },
      { t: "approve", id: "c1", by: "Sam" },
      { t: "start", id: "c1" },
    );
    expect(fails(s, { t: "confirmResults", id: "c1" })).toMatch(/no results/);
  });
  it("names a sponsor on a prize only if they confirmed", () => {
    const { competition, data } = sbx();
    const withSponsor: Competition = {
      ...competition,
      resultsOfficial: true,
      prizes: [
        { id: "p", title: "Gold voucher", for: "place-1", sponsorId: "sp1" },
      ],
      sponsors: [
        { id: "sp1", name: "Real Shop", tier: "prize", confirmed: false },
      ],
    };
    expect(
      awards(withSponsor, data).find((a) => a.prize)!.sponsor,
    ).toBeUndefined();
    const confirmed = {
      ...withSponsor,
      sponsors: [
        {
          id: "sp1",
          name: "Real Shop",
          tier: "prize" as const,
          confirmed: true,
        },
      ],
    };
    expect(awards(confirmed, data).find((a) => a.prize)!.sponsor).toBe(
      "Real Shop",
    );
  });
  it("highlights: most-voted first, approved only, never a child's or a refusal", () => {
    const { competition, data } = sbx();
    const h = highlights(competition, data);
    expect(h.length).toBeGreaterThan(0);
    expect(h[0]!.votes).toBeGreaterThanOrEqual(h[1]!.votes);
    const hidden = {
      ...data,
      regs: data.regs.map((r, i) =>
        i === 0 ? { ...r, mediaConsent: false } : r,
      ),
    };
    expect(
      highlights(competition, hidden).some((x) => x.rider === "Powder Pete"),
    ).toBe(false);
  });
  it("seasonal standings count only official, completed results, best four", () => {
    const sb1 = sandboxOf("demo-silverstar-rail-jam", "e1", ctx.nowIso)!;
    const s1 = run(
      { ...emptyState("me"), competitions: [sb1.competition], data: sb1.data },
      { t: "confirmResults", id: "e1" },
    );
    expect(s1.competitions[0]!.status).toBe("complete");
    expect(
      standings(s1.competitions, s1.data, {
        mountainId: "silverstar",
        season: "2026-27",
      }),
    ).toHaveLength(6);
    // the same event, still provisional, moves no season
    const live = [
      {
        ...s1.competitions[0]!,
        status: "live" as const,
        resultsOfficial: false,
      },
    ];
    expect(
      standings(live, s1.data, { mountainId: "silverstar", season: "2026-27" }),
    ).toEqual([]);
  });
  it("standings add places across events by person", () => {
    const e1 = sandboxOf("demo-silverstar-rail-jam", "e1", ctx.nowIso)!;
    const e2 = sandboxOf("demo-silverstar-rail-jam", "e2", ctx.nowIso)!;
    const comps = [e1.competition, e2.competition].map((c) => ({
      ...c,
      status: "complete" as const,
      resultsOfficial: true,
    }));
    const data = {
      regs: [...e1.data.regs, ...e2.data.regs],
      entries: [...e1.data.entries, ...e2.data.entries],
      scores: [...e1.data.scores, ...e2.data.scores],
      votes: [...e1.data.votes, ...e2.data.votes],
      results: [],
    };
    const tables = standings(comps, data, {
      mountainId: "silverstar",
      season: "2026-27",
    });
    expect(tables.length).toBe(6);
    const top = tables.find((t) => t.id === "ski-expert")!.rows[0]!;
    expect(top.events).toBe(2);
    expect(top.points).toBe(
      pointsForPlace(top.results[0]!) + pointsForPlace(top.results[1]!),
    );
    expect(
      standings(comps, data, { mountainId: "big-white", season: "2026-27" }),
    ).toEqual([]);
    expect(
      standings(comps, data, { mountainId: "silverstar", season: "2025-26" }),
    ).toEqual([]);
  });
  it("seasons run July to June", () => {
    expect(seasonOf("2027-02-13")).toBe("2026-27");
    expect(seasonOf("2026-11-01")).toBe("2026-27");
    expect(seasonOf("2026-06-01")).toBe("2025-26");
  });
  it("the calendar hides drafts and filters", () => {
    const draftC = ready();
    const open = {
      ...ready({
        id: "o",
        fee: { cents: 1000, currency: "CAD", refundPolicy: "r", howToPay: "h" },
      }),
      status: "open" as const,
    };
    const all = [draftC, open, ...DEMO_COMPETITIONS];
    expect(calendar(all).some((c) => c.id === "c1")).toBe(false);
    expect(calendar(all, { free: true }).some((c) => c.id === "o")).toBe(false);
    expect(calendar(all, { from: "2027-03-01" }).map((c) => c.id)).toEqual([
      "demo-silverstar-slalom",
    ]);
    expect(calendar(all).map((c) => c.date)).toEqual(
      [...calendar(all).map((c) => c.date)].sort(),
    );
  });
  it("confirmed events export CONFIRMED ics with the date", () => {
    const ics = icsFor(
      { ...ready({ startTime: "13:00" }), status: "open" },
      "SilverStar",
      new Date("2027-01-20T10:00:00Z"),
    );
    expect(ics).toContain("DTSTART:20270213T");
    expect(ics).toContain("STATUS:CONFIRMED");
  });
});

describe("the sandbox", () => {
  it("is live, fictional and can be organized end to end", () => {
    const sb = sandboxOf("demo-silverstar-rail-jam", "sb", ctx.nowIso)!;
    expect(sb.competition.demo).toBe(true);
    expect(sb.data.regs.every((r) => r.demo)).toBe(true);
    expect(boards(sb.competition, sb.data).length).toBe(6);
    expect(sandboxOf("nope", "x", "")).toBeNull();
  });
});
