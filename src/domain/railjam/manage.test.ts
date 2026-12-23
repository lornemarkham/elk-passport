import { describe, expect, it } from "vitest";
import {
  addVolunteer,
  approveListing,
  approveWaiver,
  checkInCode,
  checkInGated,
  coverage,
  dashboard,
  planDay,
  discoverable,
  newRidersAt,
  reportText,
  publicEvent,
  publicRiderName,
  isPublicMinor,
  setSafety,
  eventReport,
  feedbackSummary,
  icsFor,
  listingIssues,
  mailtoFor,
  manage,
  markReminderSent,
  nextOnWaitlist,
  promote,
  recordPayment,
  recurringDates,
  refund,
  refundSuggestion,
  register,
  registrationWindow,
  repeatEvent,
  reminderPlan,
  rsvpSpectator,
  selfCheckIn,
  setCapacity,
  setFee,
  setNeeds,
  setRegistrationWindow,
  setVolunteerStatus,
  setWaiverText,
  signWaiver,
  spotsIn,
  submitFeedback,
  waiveFee,
  waiverState,
  withdrawRider,
} from "./manage";
import { addJudge, createFromTemplate } from "./operations";
import { DEMO_RAIL_JAM } from "@/domain/competitions/demo";
import { publishIssues } from "@/domain/competitions/rules";
import { seedDemo, seedPrevious } from "./seed";
import { seasonTable } from "./scoring";
import { TEMPLATES, type RailEvent } from "./types";

const T = "2027-02-01T18:00:00.000Z";
const TODAY = "2027-02-01";
const must = (o: { ok: boolean; event?: RailEvent; error?: string }) => {
  if (!o.ok) throw new Error(o.error);
  return o.event!;
};

const REAL_WAIVER =
  "The resort's own waiver wording goes here. I understand the risks of riding terrain park features, I will wear a helmet, follow staff instructions, and accept the conditions set by the resort and organizer for this event.";

function base(date = "2027-03-06", listed = true): RailEvent {
  let e = must(
    createFromTemplate({
      id: "ev1",
      resortId: "silverstar",
      title: "Test Rail Jam",
      date,
      template: TEMPLATES[0]!,
      now: T,
    }),
  );
  e = must(manage(e, "Pat Organizer", T));
  e = must(setWaiverText(e, REAL_WAIVER, T));
  e = must(approveWaiver(e, "Pat Organizer", T));
  e = must(addJudge(e, "Judge Ana", "j1", T));
  e = must(
    setSafety(
      e,
      {
        firstAid: "Ski patrol, base radio ch 3",
        courseInspection: true,
        insuranceConfirmed: true,
      },
      "Pat Organizer",
      T,
    ),
  );
  if (listed)
    e = must(
      approveListing(
        e,
        { by: "Pat Organizer", permissionRef: "email from the park director" },
        T,
        TODAY,
      ),
    );
  return e;
}

const rider = (n: string, d = "open", birth = "2000-05-05") => ({
  name: n,
  sport: "ski" as const,
  divisionId: d,
  birthDate: birth,
  contact: `${n.split(" ")[0]!.toLowerCase()}@x.test`,
  signedName: n,
});

const reg = (
  e: RailEvent,
  id: string,
  d: Parameters<typeof rider>[0],
  div = "open",
  birth?: string,
) => must(register(e, rider(d, div, birth), id, T, { today: TODAY }));

describe("waiver approval and registration gates", () => {
  it("refuses registration until the organizer approves the waiver", () => {
    let e = must(
      createFromTemplate({
        id: "x",
        resortId: "silverstar",
        title: "No Waiver Jam",
        date: "2027-03-06",
        template: TEMPLATES[0]!,
        now: T,
      }),
    );
    e = must(manage(e, "Pat", T));
    const r = register(e, rider("Ada Lane"), "a", T, { today: TODAY });
    expect(r.ok).toBe(false);
  });

  it("will not approve template wording or a stub", () => {
    let e = must(
      manage(
        must(
          createFromTemplate({
            id: "x",
            resortId: "silverstar",
            title: "Draft Jam",
            date: "2027-03-06",
            template: TEMPLATES[0]!,
            now: T,
          }),
        ),
        "Pat",
        T,
      ),
    );
    expect(approveWaiver(e, "Pat", T).ok).toBe(false);
    expect(setWaiverText(e, "too short", T).ok).toBe(false);
    e = must(setWaiverText(e, REAL_WAIVER, T));
    expect(e.mgmt!.waiver.version).toBe(2);
    expect(approveWaiver(e, "P", T).ok).toBe(false);
    e = must(approveWaiver(e, "Pat", T));
    // changing the words clears the approval and flags old signatures
    const changed = must(setWaiverText(e, REAL_WAIVER + " Updated.", T));
    expect(changed.mgmt!.waiver.approvedBy).toBeUndefined();
  });

  it("outdates a signature when the waiver changes", () => {
    let e = base();
    e = reg(e, "a", "Ada Lane");
    expect(waiverState(e, e.riders[0]!)).toBe("done");
    e = must(setWaiverText(e, REAL_WAIVER + " Plus a new clause.", T));
    e = must(approveWaiver(e, "Pat", T));
    expect(waiverState(e, e.riders[0]!)).toBe("outdated");
  });
});

describe("age, divisions and guardian consent", () => {
  it("enforces the division's age band and says which one fits", () => {
    const e = base();
    const r = register(e, rider("Kid Rider", "pro", "2016-04-01"), "k", T, {
      today: TODAY,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Groms/);
  });

  it("needs a guardian under the age of majority, online", () => {
    const e = base();
    const no = register(e, rider("Kid Rider", "groms", "2016-04-01"), "k", T, {
      today: TODAY,
    });
    expect(no.ok).toBe(false);
    const yes = must(
      register(
        e,
        {
          ...rider("Kid Rider", "groms", "2016-04-01"),
          guardian: {
            name: "Pat Rider",
            relationship: "Parent",
            contact: "pat@x.test",
            signedName: "Pat Rider",
          },
        },
        "k",
        T,
        { today: TODAY },
      ),
    );
    const k = yes.riders[0]!;
    expect(k.age).toBe(10);
    expect(k.guardian?.name).toBe("Pat Rider");
    expect(waiverState(yes, k)).toBe("done");
  });

  it("the desk can take a minor and add the consent after", () => {
    let e = base();
    e = must(
      register(
        e,
        {
          ...rider("Kid Rider", "groms", "2016-04-01"),
          signedName: "Kid Rider",
        },
        "k",
        T,
        {
          today: TODAY,
          desk: true,
        },
      ),
    );
    expect(waiverState(e, e.riders[0]!)).toBe("needs-guardian");
    e = must(
      signWaiver(
        e,
        "k",
        {
          signedName: "Kid Rider",
          guardian: {
            name: "Pat Rider",
            relationship: "Parent",
            contact: "pat@x.test",
            signedName: "Pat Rider",
          },
        },
        T,
        true,
      ),
    );
    expect(waiverState(e, e.riders[0]!)).toBe("done");
  });
});

describe("capacity and waitlist", () => {
  it("waitlists when a division is full and offers the spot on withdrawal", () => {
    let e = base();
    e = must(setCapacity(e, null, { open: 2 }, T));
    e = reg(e, "a", "Ada Lane");
    e = reg(e, "b", "Bo Kerr");
    e = reg(e, "c", "Cy Dean");
    e = reg(e, "d", "Di Frost");
    expect(e.riders.map((r) => r.status)).toEqual([
      "registered",
      "registered",
      "waitlisted",
      "waitlisted",
    ]);
    expect(spotsIn(e, "open")).toMatchObject({
      taken: 2,
      left: 0,
      waitlist: 2,
    });
    expect(nextOnWaitlist(e, "open")).toBeNull();
    expect(promote(e, "c", T).ok).toBe(false);
    // organizer in control: a withdrawal does not move anyone on its own
    const w = must(withdrawRider(e, "a", T));
    expect(w.riders.find((r) => r.id === "c")!.status).toBe("waitlisted");
    expect(nextOnWaitlist(w, "open")?.id).toBe("c");
    expect(
      dashboard(w, TODAY).attention.some((a) => a.id === "promote-open"),
    ).toBe(true);
    const p = must(promote(w, "c", T));
    expect(p.riders.find((r) => r.id === "c")!.status).toBe("registered");
    expect(promote(p, "d", T).ok).toBe(false);
  });

  it("promotes by itself only when the organizer turned that on", () => {
    let e = base();
    e = must(setCapacity(e, null, { open: 1 }, T));
    e = { ...e, mgmt: { ...e.mgmt!, autoPromote: true } };
    e = reg(e, "a", "Ada Lane");
    e = reg(e, "b", "Bo Kerr");
    e = must(withdrawRider(e, "a", T));
    expect(e.riders.find((r) => r.id === "b")!.status).toBe("registered");
  });

  it("holds a whole-event cap across divisions", () => {
    let e = base();
    e = must(setCapacity(e, 2, {}, T));
    e = reg(e, "a", "Ada Lane");
    e = reg(e, "b", "Bo Kerr", "pro");
    e = reg(e, "c", "Cy Dean", "pro");
    expect(e.riders[2]!.status).toBe("waitlisted");
    expect(setCapacity(e, 0, {}, T).ok).toBe(false);
  });
});

describe("fees, refunds and the money record", () => {
  it("records payments, waives, and never refunds more than was paid", () => {
    let e = base();
    e = must(
      setFee(
        e,
        {
          cents: 2500,
          currency: "CAD",
          howToPay: "E-transfer",
          refundPolicy: "Full refund to Feb 20, half after",
          fullRefundUntil: "2027-02-20",
          refundPercentAfter: 50,
        },
        T,
      ),
    );
    e = reg(e, "a", "Ada Lane");
    e = reg(e, "b", "Bo Kerr");
    expect(e.riders[0]!.payment?.state).toBe("unpaid");
    e = must(recordPayment(e, "a", { note: "E-transfer" }, T));
    expect(e.riders[0]!.payment).toMatchObject({
      state: "paid",
      paidCents: 2500,
    });
    e = must(waiveFee(e, "b", "Judge's kid", T));
    expect(e.riders[1]!.payment?.state).toBe("waived");
    expect(refundSuggestion(e, e.riders[0]!, "2027-02-10")).toBe(2500);
    expect(refundSuggestion(e, e.riders[0]!, "2027-02-25")).toBe(1250);
    expect(refund(e, "a", 3000, "too much", T).ok).toBe(false);
    e = must(refund(e, "a", 1250, "Half back per policy", T));
    expect(e.riders[0]!.payment?.state).toBe("part-refunded");
    e = must(refund(e, "a", 1250, "Rest back", T));
    expect(e.riders[0]!.payment?.state).toBe("refunded");
    expect(refund(e, "a", 1, "again", T).ok).toBe(false);
  });

  it("totals on the dashboard", () => {
    let e = base();
    e = must(
      setFee(
        e,
        {
          cents: 2000,
          currency: "CAD",
          howToPay: "Cash",
          refundPolicy: "None",
          refundPercentAfter: 0,
        },
        T,
      ),
    );
    e = reg(e, "a", "Ada Lane");
    e = reg(e, "b", "Bo Kerr");
    e = must(recordPayment(e, "a", { note: "cash" }, T));
    const d = dashboard(e, TODAY);
    expect(d.money).toMatchObject({
      paid: 1,
      unpaid: 1,
      collectedCents: 2000,
      outstandingCents: 2000,
    });
  });
});

describe("check-in", () => {
  it("holds a rider with an open waiver or fee, unless the organizer overrides", () => {
    let e = base();
    e = must(
      setFee(
        e,
        {
          cents: 1000,
          currency: "CAD",
          howToPay: "Cash",
          refundPolicy: "None",
          refundPercentAfter: 0,
        },
        T,
      ),
    );
    e = reg(e, "a", "Ada Lane");
    const held = checkInGated(e, "a", T);
    expect(held.ok).toBe(false);
    if (!held.ok) expect(held.error).toMatch(/fee/i);
    const through = must(checkInGated(e, "a", T, true));
    expect(through.riders[0]!.status).toBe("checked-in");
    expect(through.audit.at(-1)!.what).toMatch(/Let through/);
    e = must(recordPayment(e, "a", { note: "cash" }, T));
    expect(must(checkInGated(e, "a", T)).riders[0]!.status).toBe("checked-in");
  });

  it("self check-in needs the code, the day, and a clear record", () => {
    let e = base("2027-03-06");
    e = reg(e, "a", "Ada Lane");
    const code = checkInCode(e, e.riders[0]!);
    expect(code).toMatch(/^[A-Z2-9]{4}$/);
    expect(selfCheckIn(e, "a", code, T, "2027-03-05").ok).toBe(false);
    expect(selfCheckIn(e, "a", "ZZZZ", T, "2027-03-06").ok).toBe(false);
    const done = must(selfCheckIn(e, "a", code.toLowerCase(), T, "2027-03-06"));
    expect(done.riders[0]!.status).toBe("checked-in");
    const off = { ...e, mgmt: { ...e.mgmt!, selfCheckIn: false } };
    expect(selfCheckIn(off, "a", code, T, "2027-03-06").ok).toBe(false);
  });

  it("a waitlisted rider can't check in", () => {
    let e = base();
    e = must(setCapacity(e, null, { open: 1 }, T));
    e = reg(e, "a", "Ada Lane");
    e = reg(e, "b", "Bo Kerr");
    expect(checkInGated(e, "b", T, true).ok).toBe(false);
  });
});

describe("listing: the organizer approves, nothing is public before", () => {
  it("lists only with the resort's permission on record", () => {
    const e = base("2027-03-06", false);
    expect(discoverable([e], TODAY, { includeDemo: false })).toHaveLength(0);
    expect(
      approveListing(e, { by: "Pat", permissionRef: "" }, T, TODAY).ok,
    ).toBe(false);
    const l = must(
      approveListing(
        e,
        { by: "Pat", permissionRef: "email from the park director, Jan 5" },
        T,
        TODAY,
      ),
    );
    expect(l.status).toBe("registration");
    expect(discoverable([l], TODAY, { includeDemo: false })).toHaveLength(1);
  });

  it("names what is missing", () => {
    let e = must(
      manage(
        must(
          createFromTemplate({
            id: "z",
            resortId: "silverstar",
            title: "Paid Jam",
            date: "2027-03-06",
            template: TEMPLATES[0]!,
            now: T,
          }),
        ),
        "Pat",
        T,
      ),
    );
    e = must(
      setFee(
        e,
        {
          cents: 1500,
          currency: "CAD",
          howToPay: "",
          refundPolicy: "",
          refundPercentAfter: 0,
        },
        T,
      ),
    );
    const issues = listingIssues(e, TODAY).join(" | ");
    expect(issues).toMatch(/waiver/i);
    expect(issues).toMatch(/refund policy/i);
    expect(issues).toMatch(/how riders pay/i);
    // The shared Sesh Wars gate (M2271): the same safety floor as a competition.
    expect(issues).toMatch(/first-aid/);
    expect(issues).toMatch(/inspected/);
    expect(issues).toMatch(/insurance/);
    expect(issues).toMatch(/at least one judge/);
  });

  it("asks the same questions as an M2268 competition", () => {
    const e = base("2027-03-06", false);
    expect(listingIssues(e, TODAY)).toEqual([]);
    const bare = {
      ...e,
      judges: [],
      mgmt: { ...e.mgmt!, safety: undefined, volunteers: [] },
    };
    const rail = listingIssues(bare, TODAY);
    const comp = publishIssues(
      {
        ...DEMO_RAIL_JAM,
        date: "2027-03-06",
        judges: [],
        safety: {
          ...DEMO_RAIL_JAM.safety,
          firstAid: "",
          courseInspection: false,
          insuranceConfirmed: false,
        },
      },
      TODAY,
    );
    for (const line of rail) expect(comp).toContain(line);
    // A confirmed first-aid volunteer counts as the contact.
    const vol = must(
      addVolunteer(
        bare,
        { name: "Sam Patrol", role: "first-aid", status: "confirmed" },
        "v9",
        T,
      ),
    );
    expect(listingIssues(vol, TODAY).join()).not.toMatch(/first-aid/);
  });

  it("never lists the demonstration as a real event", () => {
    const d = seedDemo("before").event;
    expect(
      approveListing(d, { by: "Pat", permissionRef: "abc" }, T, TODAY).ok,
    ).toBe(false);
  });

  it("registration windows", () => {
    let e = base("2027-03-06", false);
    e = must(setRegistrationWindow(e, "2027-02-10", "2027-03-01", T));
    expect(
      registrationWindow({ ...e, status: "registration" }, "2027-02-01"),
    ).toBe("not-yet");
    expect(
      registrationWindow({ ...e, status: "registration" }, "2027-02-15"),
    ).toBe("open");
    expect(
      registrationWindow({ ...e, status: "registration" }, "2027-03-02"),
    ).toBe("closed");
    expect(setRegistrationWindow(e, "2027-03-03", "2027-03-01", T).ok).toBe(
      false,
    );
    expect(setRegistrationWindow(e, "2027-02-10", "2027-03-07", T).ok).toBe(
      false,
    );
  });
});

describe("volunteers and reminders", () => {
  it("counts only confirmed volunteers toward coverage", () => {
    let e = base();
    e = must(setNeeds(e, [{ role: "first-aid", count: 1 }], T));
    expect(coverage(e)[0]).toMatchObject({ needed: 1, confirmed: 0, short: 1 });
    e = must(
      addVolunteer(e, { name: "Sam Patrol", role: "first-aid" }, "v1", T),
    );
    expect(coverage(e)[0]!.short).toBe(1);
    e = must(setVolunteerStatus(e, "v1", "confirmed", T));
    expect(coverage(e)[0]!.short).toBe(0);
  });

  it("plans reminders, sends minors' to the guardian, and never repeats one", () => {
    let e = base("2027-03-06");
    e = must(
      register(
        e,
        {
          ...rider("Kid Rider", "groms", "2016-04-01"),
          contact: "kid@x.test",
          guardian: {
            name: "Pat Rider",
            relationship: "Parent",
            contact: "pat@x.test",
            signedName: "Pat Rider",
          },
        },
        "k",
        T,
        { today: TODAY },
      ),
    );
    e = reg(e, "a", "Ada Lane");
    const plan = reminderPlan(e, "2027-03-05", "https://x.test");
    const day = plan.find((r) => r.key === "day-before")!;
    expect(day.due).toBe(true);
    expect(day.recipients.map((r) => r.contact).sort()).toEqual([
      "ada@x.test",
      "pat@x.test",
    ]);
    expect(day.body).toContain("https://x.test/rail-jam/ev1/checkin");
    expect(mailtoFor(day.recipients, day.subject, day.body)).toMatch(
      /^mailto:\?bcc=/,
    );
    e = must(markReminderSent(e, day, "Pat", "m1", T));
    expect(
      reminderPlan(e, "2027-03-05").find((r) => r.key === "day-before")!.sent,
    ).toBe(true);
    expect(markReminderSent(e, day, "Pat", "m2", T).ok).toBe(false);
  });
});

describe("dashboard", () => {
  it("answers the organizer's six questions on the demonstration", () => {
    const d = dashboard(seedDemo("before").event, TODAY);
    expect(d.registered).toBeGreaterThan(20);
    expect(d.waitlisted).toBe(3);
    expect(d.divisions.find((x) => x.id === "pro")!.state).toBe("full");
    expect(d.waiver.open).toBe(2);
    expect(d.waiver.needGuardian).toBe(1);
    expect(d.money.unpaid).toBeGreaterThan(0);
    expect(d.money.collectedCents).toBeGreaterThan(0);
    expect(d.checkedIn).toBe(0);
    expect(d.attention.length).toBeGreaterThan(2);
    expect(d.attention[0]!.severity).toBe("now");
  });

  it("finished demonstration: everyone settled, nothing owed", () => {
    const e = seedDemo("finished").event;
    const d = dashboard(e, "2027-02-14");
    expect(d.money.unpaid).toBe(0);
    expect(d.waiver.open).toBe(0);
    expect(d.checkedIn).toBe(27);
  });
});

describe("feedback, spectators, report", () => {
  it("collects feedback and spectator counts without contact details", () => {
    let e = seedDemo("finished").event;
    e = must(
      submitFeedback(
        e,
        { who: "rider", rating: 5, wouldReturn: true, liked: "Great vibe" },
        "f1",
        T,
      ),
    );
    e = must(
      submitFeedback(
        e,
        {
          who: "parent",
          rating: 3,
          wouldReturn: false,
          better: "Start on time",
        },
        "f2",
        T,
      ),
    );
    const s = feedbackSummary(e);
    expect(s.count).toBe(10);
    expect(s.liked).toContain("Great vibe");
    expect(s.better).toContain("Start on time");
    expect(
      submitFeedback(
        e,
        { who: "rider", rating: 9 as 5, wouldReturn: true },
        "f3",
        T,
      ).ok,
    ).toBe(false);
    e = must(rsvpSpectator(e, { name: "Jo Bloggs", party: 3 }, "s1", T));
    expect(e.mgmt!.attendance.at(-1)!.name).toBe("Jo");
    expect(rsvpSpectator(e, { party: 0 }, "s2", T).ok).toBe(false);
  });

  it("reports what happened", () => {
    const b = seedDemo("finished");
    const r = eventReport(b.event, b.log, "2027-02-14");
    expect(r.attended).toBe(27);
    expect(r.attendanceRate).toBe(100);
    expect(r.winners.length).toBe(3);
    expect(r.scoring.runsScored).toBeGreaterThan(30);
    expect(r.money.collectedCents).toBeGreaterThan(0);
    // No series history supplied: unknown, not zero.
    expect(r.newRiders).toBeNull();
  });

  it("counts riders new to the series against earlier events", () => {
    const b = seedDemo("finished");
    const prev = seedPrevious().event;
    const cameBefore = new Set(
      prev.riders
        .filter((x) => x.status === "checked-in")
        .map((x) => x.name.toLowerCase()),
    );
    const came = b.event.riders.filter((x) => x.status === "checked-in");
    const expected = came.filter(
      (x) => !cameBefore.has(x.name.toLowerCase()),
    ).length;
    expect(expected).toBeGreaterThan(0);
    expect(expected).toBeLessThan(came.length);
    const r = eventReport(b.event, b.log, "2027-02-14", [prev, b.event]);
    expect(r.newRiders).toBe(expected);
    expect(reportText(b.event, r)).toContain(
      `New to the series: ${expected} of the ${r.attended} who came`,
    );
    // A later event in the series does not make earlier riders "returning".
    const later = { ...prev, id: "later", date: "2027-03-01" };
    expect(eventReport(b.event, b.log, "2027-02-14", [later]).newRiders).toBe(
      came.length,
    );
    expect(newRidersAt({ ...b.event, series: undefined }, [prev])).toBeNull();
  });
});

describe("public pages hold minors by first name (same rule as M2268)", () => {
  it("masks Groms and under-age riders, keeps adults, drops organizer-only fields", () => {
    const e = seedDemo("finished").event;
    const pub = publicEvent(e);
    const grom = e.riders.find((r) => r.divisionId === "groms")!;
    const adult = e.riders.find(
      (r) => r.divisionId !== "groms" && !isPublicMinor(e, r),
    )!;
    expect(grom.name.split(" ").length).toBeGreaterThan(1);
    const pg = pub.riders.find((r) => r.id === grom.id)!;
    expect(pg.name).toBe(grom.name.split(" ")[0]);
    expect(pg.hometown).toBeUndefined();
    expect(pub.riders.find((r) => r.id === adult.id)!.name).toBe(adult.name);
    for (const r of pub.riders) {
      expect(r.contact).toBeUndefined();
      expect(r.birthDate).toBeUndefined();
      expect(r.guardian).toBeUndefined();
      expect(r.payment).toBeUndefined();
    }
    // A stated age under the guardian age counts too, whatever the division.
    expect(
      publicRiderName(e, { name: "Kit Young", age: 16, divisionId: "open" }),
    ).toBe("Kit");
  });

  it("season table prints the public name but keeps full-name identity", () => {
    const b = seedDemo("finished");
    const ev = { ...b.event, resultsPublished: true };
    const label = ev.divisions.find((d) => d.id === "groms")!.label;
    const rows = seasonTable(
      [{ event: ev, log: b.log }],
      label,
      3,
      publicRiderName,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.name).not.toMatch(/\s/);
    expect(new Set(rows.map((r) => r.key)).size).toBe(rows.length);
  });
});

describe("repeat, recurrence and season", () => {
  it("carries the format and clears the people, approvals and listing", () => {
    let e = base("2027-03-06");
    e = must(setCapacity(e, 40, { groms: 10 }, T));
    e = must(
      addVolunteer(
        e,
        { name: "Sam Patrol", role: "first-aid", status: "confirmed" },
        "v1",
        T,
      ),
    );
    e = reg(e, "a", "Ada Lane");
    e = must(
      approveListing(e, { by: "Pat", permissionRef: "email Jan 5" }, T, TODAY),
    );
    const n = must(repeatEvent(e, { id: "ev2", date: "2027-03-20" }, T));
    expect(n.riders).toHaveLength(0);
    expect(n.mgmt!.capacityTotal).toBe(40);
    expect(n.mgmt!.listing).toBeUndefined();
    expect(n.mgmt!.waiver.approvedBy).toBeUndefined();
    expect(n.mgmt!.volunteers[0]!.status).toBe("invited");
    expect(n.status).toBe("setup");
    expect(n.divisions).toEqual(e.divisions);
    expect(repeatEvent(e, { id: "ev3", date: "2027-03-01" }, T).ok).toBe(false);
  });

  it("makes recurring dates weekly, fortnightly and monthly", () => {
    expect(recurringDates("2027-01-09", "two-weeks", 3)).toEqual([
      "2027-01-09",
      "2027-01-23",
      "2027-02-06",
    ]);
    expect(recurringDates("2027-01-31", "week", 2)).toEqual([
      "2027-01-31",
      "2027-02-07",
    ]);
    expect(recurringDates("2027-01-09", "month", 3)).toEqual([
      "2027-01-09",
      "2027-02-09",
      "2027-03-09",
    ]);
    expect(recurringDates("nope", "week", 3)).toEqual([]);
  });

  it("makes a calendar file", () => {
    const e = base("2027-03-06");
    const ics = icsFor(e, "https://x.test/rail-jam/ev1/event");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20270306T130000");
  });
});

describe("day planning", () => {
  it("estimates heats and the finish time from who is registered", () => {
    let e = base("2027-03-06");
    for (let i = 0; i < 13; i++)
      e = reg(e, `r${i}`, `Rider Number${String.fromCharCode(65 + i)}`, "open");
    const p = planDay(e);
    // 13 in one division at 6 per heat = 3 heats, 12 min each, plus the open final
    expect(p.qualifyingHeats).toBe(3);
    expect(p.finals).toBe(1);
    expect(p.minutes).toBe(4 * 12 + 10);
    expect(p.start).toBe("13:00");
    expect(p.end).toBe("13:58");
  });
});
