import { describe, expect, it } from "vitest";
import {
  addJudge,
  advance,
  assignJudges,
  buildHeats,
  checkIn,
  createFromTemplate,
  makeFinals,
  moveRider,
  moveRiderToHeat,
  publish,
  registerRider,
  schedule,
  setCriteria,
  setStatus,
  startHeat,
  type Out,
} from "./operations";
import { seedDemo, seedPrevious } from "./seed";
import {
  achievementsFor,
  boards,
  corrections,
  currentScores,
  historyOf,
  pointsFor,
  roundScore,
  runScores,
  seasonTable,
  weightedTotal,
} from "./scoring";
import {
  checkEntry,
  flush,
  makeEntry,
  mergeLog,
  retryDelayMs,
  type Transport,
} from "./sync";
import { TEMPLATES, type RailEvent, type ScoreEntry } from "./types";

const must = (o: Out): RailEvent => {
  if (!o.ok) throw new Error(o.error);
  return o.event;
};
const T = "2027-02-13T20:00:00.000Z";

function fresh(): RailEvent {
  let e = must(
    createFromTemplate({
      id: "e1",
      resortId: "big-white",
      title: "Test Jam",
      date: "2027-03-01",
      template: TEMPLATES[0]!,
      now: T,
    }),
  );
  ["Ana", "Ben", "Cal"].forEach(
    (n, i) => (e = must(addJudge(e, `Judge ${n}`, `j${i}`, T))),
  );
  const names = [
    "Alpha One",
    "Bravo Two",
    "Charlie Three",
    "Delta Four",
    "Echo Five",
    "Foxtrot Six",
    "Golf Seven",
  ];
  names.forEach((n, i) => {
    e = must(
      registerRider(
        e,
        {
          name: n,
          sport: i % 2 ? "ski" : "snowboard",
          divisionId: "open",
          waiverAccepted: true,
        },
        `r${i}`,
        T,
      ),
    );
  });
  return e;
}

const entry = (
  e: RailEvent,
  over: Partial<ScoreEntry> & { marks?: Record<string, number> },
): ScoreEntry => {
  const r = makeEntry(e, {
    opId: over.opId ?? "o1",
    heatId: over.heatId ?? e.heats[0]!.id,
    riderId: over.riderId ?? e.heats[0]!.riderIds[0]!,
    run: over.run ?? 1,
    judgeId: over.judgeId ?? "j0",
    marks: over.marks ?? {
      difficulty: 8,
      execution: 8,
      style: 8,
      progression: 8,
    },
    at: over.at ?? T,
    deviceId: "d",
    supersedes: over.supersedes,
    reason: over.reason,
  });
  if (!r.ok) throw new Error(r.error);
  return r.entry;
};

describe("registration and check-in", () => {
  it("assigns bibs, refuses duplicates and a missing waiver", () => {
    const e = fresh();
    expect(e.riders.map((r) => r.bib)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const dup = registerRider(
      e,
      {
        name: "alpha one",
        sport: "snowboard",
        divisionId: "open",
        waiverAccepted: true,
      },
      "x",
      T,
    );
    expect(dup.ok).toBe(false);
    const nw = registerRider(
      e,
      {
        name: "Newcomer",
        sport: "ski",
        divisionId: "open",
        waiverAccepted: false,
      },
      "x",
      T,
    );
    expect(nw.ok).toBe(false);
    const nd = registerRider(
      e,
      {
        name: "Newcomer",
        sport: "ski",
        divisionId: "nope",
        waiverAccepted: true,
      },
      "x",
      T,
    );
    expect(nd.ok).toBe(false);
  });
  it("never puts contact details on the audit log", () => {
    const e = must(
      registerRider(
        fresh(),
        {
          name: "Private Person",
          sport: "ski",
          divisionId: "open",
          contact: "secret@example.com",
          waiverAccepted: true,
        },
        "p",
        T,
      ),
    );
    expect(JSON.stringify(e.audit)).not.toContain("secret@example.com");
  });
});

describe("heats", () => {
  it("builds even heats from checked-in riders only", () => {
    let e = fresh();
    e.riders.slice(0, 7).forEach((r) => (e = must(checkIn(e, r.id, T))));
    e = must(buildHeats(e, { order: "bib" }, T));
    expect(e.heats.map((h) => h.riderIds.length)).toEqual([4, 3]);
    expect(buildHeats(fresh(), { order: "bib" }, T).ok).toBe(false);
  });
  it("a draw is repeatable", () => {
    let e = fresh();
    e.riders.forEach((r) => (e = must(checkIn(e, r.id, T))));
    const a = must(buildHeats(e, { order: "draw", seed: 3 }, T)).heats[0]!
      .riderIds;
    const b = must(buildHeats(e, { order: "draw", seed: 3 }, T)).heats[0]!
      .riderIds;
    expect(a).toEqual(b);
  });
  it("reorders riders and heats until they start, never after", () => {
    let e = fresh();
    e.riders.forEach((r) => (e = must(checkIn(e, r.id, T))));
    e = must(buildHeats(e, { order: "bib" }, T));
    const h0 = e.heats[0]!;
    const moved = must(moveRider(e, h0.id, h0.riderIds[0]!, 1, T));
    expect(moved.heats[0]!.riderIds[1]).toBe(h0.riderIds[0]);
    const across = must(moveRiderToHeat(e, h0.riderIds[0]!, e.heats[1]!.id, T));
    expect(across.heats[1]!.riderIds).toContain(h0.riderIds[0]);
    e = must(setStatus(e, "live", T));
    e = must(startHeat(e, h0.id, T));
    expect(moveRider(e, h0.id, h0.riderIds[0]!, 1, T).ok).toBe(false);
    expect(startHeat(e, e.heats[1]!.id, T).ok).toBe(false); // one heat at a time
    expect(buildHeats(e, { order: "bib" }, T).ok).toBe(false);
  });
  it("advances rider, run, then finishes the heat", () => {
    let e = fresh();
    e.riders.forEach((r) => (e = must(checkIn(e, r.id, T))));
    e = must(setStatus(must(buildHeats(e, { order: "bib" }, T)), "live", T));
    const id = e.heats[1]!.id; // 3 riders, 2 runs
    e = must(startHeat(e, id, T));
    for (let i = 0; i < 5; i++) e = must(advance(e, id, T));
    expect(e.heats[1]!.status).toBe("running");
    e = must(advance(e, id, T));
    expect(e.heats[1]!.status).toBe("done");
  });
  it("posts a schedule from the start time", () => {
    const e = seedDemo("before").event;
    expect(schedule({ ...e, heats: [], startTime: "13:00" })).toEqual([]);
    const live = seedDemo("live").event;
    const s = schedule(live);
    expect(s[0]!.time).toBe("13:00");
    expect(s[1]!.time).toBe("13:12");
  });
  it("won't go live without judges and heats", () => {
    const e = must(
      createFromTemplate({
        id: "e2",
        resortId: "silverstar",
        title: "Empty",
        date: "2027-03-01",
        template: TEMPLATES[1]!,
        now: T,
      }),
    );
    expect(setStatus(e, "live", T).ok).toBe(false);
  });
});

describe("judging", () => {
  it("weights criteria", () => {
    const c = TEMPLATES[0]!.criteria;
    expect(
      weightedTotal(c, {
        difficulty: 9,
        execution: 9,
        style: 9,
        progression: 9,
      }),
    ).toBe(9);
    expect(
      weightedTotal(c, {
        difficulty: 10,
        execution: 0,
        style: 0,
        progression: 0,
      }),
    ).toBe(3.3);
  });
  it("refuses incomplete, out-of-range and unreasoned corrections", () => {
    const e = seedDemo("live").event;
    const h = e.heats[0]!;
    const base = {
      opId: "x",
      heatId: h.id,
      riderId: h.riderIds[0]!,
      run: 1,
      judgeId: h.judgeIds[0]!,
      at: T,
      deviceId: "d",
    };
    expect(makeEntry(e, { ...base, marks: { difficulty: 8 } }).ok).toBe(false);
    expect(
      makeEntry(e, {
        ...base,
        marks: { difficulty: 11, execution: 8, style: 8, progression: 8 },
      }).ok,
    ).toBe(false);
    expect(
      makeEntry(e, {
        ...base,
        marks: { difficulty: 8.25, execution: 8, style: 8, progression: 8 },
      }).ok,
    ).toBe(false);
    expect(
      makeEntry(e, {
        ...base,
        marks: { difficulty: 8, execution: 8, style: 8, progression: 8 },
        supersedes: "y",
      }).ok,
    ).toBe(false);
    expect(
      makeEntry(e, {
        ...base,
        judgeId: "nobody",
        marks: { difficulty: 8, execution: 8, style: 8, progression: 8 },
      }).ok,
    ).toBe(false);
  });
  it("a correction supersedes without erasing, in any arrival order", () => {
    const e = seedDemo("live").event;
    const h = e.heats[0]!;
    const k = {
      heatId: h.id,
      riderId: h.riderIds[0]!,
      judgeId: h.judgeIds[0]!,
      run: 1,
    };
    const a = entry(e, {
      ...k,
      opId: "a",
      at: "2027-02-13T20:01:00.000Z",
      marks: { difficulty: 5, execution: 5, style: 5, progression: 5 },
    });
    const b = entry(e, {
      ...k,
      opId: "b",
      at: "2027-02-13T20:05:00.000Z",
      supersedes: "a",
      reason: "Misread the feature",
      marks: { difficulty: 7, execution: 7, style: 7, progression: 7 },
    });
    for (const log of [
      [a, b],
      [b, a],
    ]) {
      expect(currentScores(log)).toHaveLength(1);
      expect(currentScores(log)[0]!.total).toBe(7);
      expect(historyOf(log, k).map((s) => s.opId)).toEqual(["a", "b"]);
      expect(corrections(log)[0]!.reason).toBe("Misread the feature");
    }
  });
  it("drops high and low with five or more judges", () => {
    expect(roundScore([7, 9], "best-run")).toBe(9);
    expect(roundScore([7, 9, 8], "best-two")).toBe(17);
  });
  it("criteria lock once scoring starts", () => {
    const live = seedDemo("live").event;
    expect(setCriteria(live, live.criteria.slice(0, 2), T).ok).toBe(false);
    const before = seedDemo("before").event;
    expect(setCriteria(before, before.criteria.slice(0, 2), T).ok).toBe(true);
    expect(setCriteria(before, [], T).ok).toBe(false);
  });
  it("panels can be set per heat before it starts", () => {
    const e = seedDemo("live").event;
    const sched = e.heats.find((h) => h.status === "scheduled")!;
    const ok = must(assignJudges(e, sched.id, ["j1", "j2"], T));
    expect(ok.heats.find((h) => h.id === sched.id)!.judgeIds).toEqual([
      "j1",
      "j2",
    ]);
    expect(assignJudges(e, e.heats[0]!.id, ["j1"], T).ok).toBe(false);
    expect(assignJudges(e, sched.id, [], T).ok).toBe(false);
  });
});

describe("offline sync", () => {
  const e = seedDemo("live").event;
  const h = e.heats.find((x) => x.status === "scheduled")!;
  const mk = (i: number) =>
    entry(e, {
      opId: `n${i}`,
      heatId: h.id,
      riderId: h.riderIds[i % h.riderIds.length]!,
      judgeId: h.judgeIds[0]!,
      run: 1 + Math.floor(i / h.riderIds.length),
    });
  const ok: Transport = {
    push: async (es) => es.map((x) => ({ opId: x.opId, ok: true as const })),
  };
  const down: Transport = {
    push: async () => {
      throw new Error("offline");
    },
  };

  it("keeps everything while unreachable, then delivers once", async () => {
    const queue = [mk(0), mk(1), mk(2)];
    const r1 = await flush(queue, down);
    expect(r1.remaining).toHaveLength(3);
    expect(r1.error).toBe("offline");
    const r2 = await flush(r1.remaining, ok);
    expect(r2.remaining).toHaveLength(0);
    expect(r2.delivered).toBe(3);
  });
  it("is idempotent when the same entries arrive twice", () => {
    const q = [mk(0), mk(1)];
    const once = mergeLog([], q);
    expect(mergeLog(once, q)).toHaveLength(2);
    expect(mergeLog(mergeLog([], q), [...q].reverse())).toHaveLength(2);
  });
  it("a refused entry leaves the queue; the rest still go", async () => {
    const picky: Transport = {
      push: async (es) =>
        es.map((x) =>
          x.opId === "n1"
            ? { opId: x.opId, ok: false as const, reason: "no" }
            : { opId: x.opId, ok: true as const },
        ),
    };
    const r = await flush([mk(0), mk(1), mk(2)], picky);
    expect(r.remaining).toHaveLength(0);
    expect(r.rejected.map((x) => x.entry.opId)).toEqual(["n1"]);
    expect(r.delivered).toBe(2);
  });
  it("an entry with no verdict is retried", async () => {
    const silent: Transport = { push: async () => [] };
    expect((await flush([mk(0)], silent)).remaining).toHaveLength(1);
  });
  it("same table whichever device syncs first", () => {
    const a = [mk(0), mk(1)];
    const b = [mk(2), mk(3)];
    const t1 = runScores(e, mergeLog(mergeLog([], a), b));
    const t2 = runScores(e, mergeLog(mergeLog([], b), a));
    expect(
      t1.sort((x, y) => (x.riderId + x.run).localeCompare(y.riderId + y.run)),
    ).toEqual(
      t2.sort((x, y) => (x.riderId + x.run).localeCompare(y.riderId + y.run)),
    );
  });
  it("the server's check matches the phone's", () => {
    expect(checkEntry(e, { ...mk(0), heatId: "gone" })).toMatch(/no longer/);
  });
  it("backs off then caps", () => {
    expect(retryDelayMs(0)).toBe(1500);
    expect(retryDelayMs(2)).toBe(6000);
    expect(retryDelayMs(20)).toBe(30000);
  });
});

describe("the demonstration", () => {
  it("every stage builds from real operations", () => {
    for (const s of ["before", "live", "finished"] as const) {
      const b = seedDemo(s);
      expect(b.event.demo).toBe(true);
      expect(b.event.riders.every((r) => r.demo)).toBe(true);
      expect(b.event.sponsors.every((x) => !x.confirmed)).toBe(true);
    }
  });
  it("is mid-event: some heats done, one running, rest to come, results provisional", () => {
    const { event, log } = seedDemo("live");
    const st = event.heats.map((h) => h.status);
    expect(st).toContain("done");
    expect(st.filter((x) => x === "running")).toHaveLength(1);
    expect(st).toContain("scheduled");
    expect(event.resultsPublished).toBe(false);
    expect(boards(event, log).some((b) => b.rows.length > 0)).toBe(true);
    expect(
      boards(event, log).every((b) => b.rows.every((r) => r.provisional)),
    ).toBe(true);
    // two riders arrive late and are not checked in
    expect(event.riders.filter((r) => r.status === "registered").length).toBe(
      2,
    );
  });
  it("finished: finals ride, results are official, finalists outrank the rest", () => {
    const { event, log } = seedDemo("finished");
    expect(event.resultsPublished).toBe(true);
    expect(event.heats.some((h) => h.round === "final")).toBe(true);
    for (const b of boards(event, log)) {
      const fin = b.rows.filter((r) => r.round === "final");
      if (!fin.length) continue;
      expect(
        b.rows.slice(0, fin.length).every((r) => r.round === "final"),
      ).toBe(true);
      expect(b.rows.every((r) => !r.provisional)).toBe(true);
      expect(b.rows[0]!.rank).toBe(1);
    }
    expect(makeFinals(event, log, T).ok).toBe(false);
  });
  it("won't publish while a heat is running, unless forced", () => {
    const { event, log } = seedDemo("live");
    expect(publish(event, log, "X", T).ok).toBe(false);
    expect(publish(event, log, "", T, true).ok).toBe(false);
    expect(publish(event, log, "X", T, true).ok).toBe(true);
  });
  it("achievements: winner, finalist, and only after publication", () => {
    const { event, log } = seedDemo("finished");
    const win = boards(event, log).find((b) => b.rows.length)!.rows[0]!;
    const a = achievementsFor(event, log, win.rider.id).map((x) => x.id);
    expect(a).toContain("champion");
    expect(a).toContain("finalist");
    const un = achievementsFor(
      { ...event, resultsPublished: false },
      log,
      win.rider.id,
    ).map((x) => x.id);
    expect(un).not.toContain("champion");
  });
  it("season table adds published events, best counting", () => {
    const m = seedDemo("finished");
    const p = seedPrevious();
    const open = seasonTable([m, p], "Open");
    expect(open.length).toBeGreaterThan(5);
    expect(open[0]!.points).toBeGreaterThanOrEqual(open[1]!.points);
    const unpublished = seasonTable(
      [{ event: { ...m.event, resultsPublished: false }, log: m.log }, p],
      "Open",
    );
    expect(unpublished.length).toBeLessThanOrEqual(open.length);
    expect(pointsFor(1)).toBe(100);
    expect(pointsFor(30)).toBe(10);
  });
  it("labels everything fictional", () => {
    const { event } = seedDemo("live");
    expect(event.riders.every((r) => r.bio?.startsWith("Fictional"))).toBe(
      true,
    );
    expect(event.title).toMatch(/Demonstration/);
  });
});
