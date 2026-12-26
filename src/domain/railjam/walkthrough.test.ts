import { describe, expect, it } from "vitest";
import {
  buildHeats,
  checkIn,
  editRider,
  makeFinals,
  moveRiderToHeat,
  publish,
  setStatus,
  startHeat,
  withdraw,
  type Out,
} from "./operations";
import { registrationWindow, register } from "./manage";
import { boards, tieBreakWords } from "./scoring";
import {
  addSampleRiders,
  DEMO_TITLE,
  finishHeatWithSamples,
  seedDemo,
} from "./seed";
import type { RailEvent, ScoreEntry } from "./types";

/** The coordinator walk-through (M2283), on the domain alone. */

const must = (o: Out): RailEvent => {
  if (!o.ok) throw new Error(o.error);
  return o.event;
};
const NOW = Date.UTC(2027, 1, 13, 20, 0, 0);
const at = (m: number) => new Date(NOW + m * 60_000).toISOString();

describe("the sample event from scratch", () => {
  it("is set up, closed, empty and says it is a demo", () => {
    const { event, log } = seedDemo("start", NOW);
    expect(event.title).toBe(DEMO_TITLE);
    expect(event.title).toMatch(/demo/);
    expect(event.demo).toBe(true);
    expect(event.status).toBe("setup");
    expect(event.riders).toHaveLength(0);
    expect(event.judges.length).toBeGreaterThan(0);
    expect(log).toHaveLength(0);
    expect(registrationWindow(event, "2027-01-10")).toBe("not-yet");
  });

  it("turns riders away until registration opens", () => {
    const { event } = seedDemo("start", NOW);
    const r = register(
      event,
      {
        name: "Walk Rider",
        sport: "ski",
        divisionId: "open",
        birthDate: "1995-01-01",
        signedName: "Walk Rider",
      },
      "w1",
      at(0),
      { today: "2027-01-10" },
    );
    expect(r.ok).toBe(false);
    expect(addSampleRiders(event, NOW).ok).toBe(false);
  });

  it("walks the whole day: open, register, check in, heats, judge, final, publish", () => {
    let e = seedDemo("start", NOW).event;
    let log: ScoreEntry[] = [];
    e = must(setStatus(e, "registration", at(0)));
    e = must(
      register(
        e,
        {
          name: "Walk Rider",
          sport: "ski",
          divisionId: "open",
          birthDate: "1995-01-01",
          signedName: "Walk Rider",
          demo: true,
        },
        "w1",
        at(1),
        { today: "2027-01-10" },
      ),
    );
    e = must(addSampleRiders(e, NOW + 120_000));
    expect(e.riders).toHaveLength(9);
    expect(e.riders.every((r) => r.demo)).toBe(true);
    // again is refused, not doubled
    expect(addSampleRiders(e, NOW).ok).toBe(false);
    for (const r of e.riders) e = must(checkIn(e, r.id, at(3)));
    e = must(buildHeats(e, { order: "bib" }, at(4)));
    expect(e.heats.length).toBeGreaterThanOrEqual(2);
    e = must(setStatus(e, "live", at(5)));
    for (const h of e.heats) {
      e = must(startHeat(e, h.id, at(6)));
      const f = finishHeatWithSamples({ event: e, log }, NOW + 600_000, "t");
      if (!f.ok) throw new Error(f.error);
      ({ event: e, log } = f.built);
      expect(e.heats.find((x) => x.id === h.id)!.status).toBe("done");
    }
    e = must(makeFinals(e, log, at(30)));
    const fin = e.heats.find((h) => h.round === "final")!;
    e = must(startHeat(e, fin.id, at(31)));
    const f = finishHeatWithSamples({ event: e, log }, NOW + 900_000, "t");
    if (!f.ok) throw new Error(f.error);
    ({ event: e, log } = f.built);
    e = must(publish(e, log, "Demo organizer", at(40)));
    const open = boards(e, log).find((b) => b.divisionId === "open")!;
    expect(open.rows).toHaveLength(9);
    expect(open.rows[0]!.round).toBe("final");
    expect(open.rows.every((r) => !r.provisional)).toBe(true);
  });

  it("finishing a heat needs one running", () => {
    const { event } = seedDemo("start", NOW);
    expect(finishHeatWithSamples({ event, log: [] }, NOW, "t").ok).toBe(false);
  });
});

describe("organizer controls", () => {
  const ready = () => {
    let e = seedDemo("start", NOW).event;
    e = must(setStatus(e, "registration", at(0)));
    e = must(addSampleRiders(e, NOW));
    for (const r of e.riders) e = must(checkIn(e, r.id, at(1)));
    return must(buildHeats(e, { order: "bib" }, at(2)));
  };

  it("edits a rider and writes it to the audit", () => {
    const e0 = ready();
    const r = e0.riders[0]!;
    const e = must(
      editRider(e0, r.id, { name: "Aspen Lowrie", sport: "ski" }, at(3)),
    );
    const after = e.riders.find((x) => x.id === r.id)!;
    expect(after.name).toBe("Aspen Lowrie");
    expect(after.bib).toBe(r.bib);
    expect(e.audit.at(-1)!.what).toContain("name Aspen Lowry → Aspen Lowrie");
    expect(editRider(e0, r.id, { name: "  " }, at(3)).ok).toBe(false);
  });

  it("a division change takes them out of unstarted heats, and is refused once riding", () => {
    const e0 = ready();
    const r = e0.heats[0]!.riderIds[0]!;
    const moved = must(editRider(e0, r, { divisionId: "pro" }, at(3)));
    expect(moved.heats.some((h) => h.riderIds.includes(r))).toBe(false);
    const live = must(
      startHeat(must(setStatus(e0, "live", at(3))), e0.heats[0]!.id, at(4)),
    );
    expect(editRider(live, r, { divisionId: "pro" }, at(5)).ok).toBe(false);
    // details other than the division can still be fixed
    expect(editRider(live, r, { hometown: "Lumby" }, at(5)).ok).toBe(true);
  });

  it("withdraws a checked-in rider before their heat, and moves a rider between heats", () => {
    const e0 = ready();
    const [h1, h2] = e0.heats;
    const r = h1!.riderIds[0]!;
    const w = must(withdraw(e0, r, at(3)));
    expect(w.riders.find((x) => x.id === r)!.status).toBe("withdrawn");
    expect(w.heats.some((h) => h.riderIds.includes(r))).toBe(false);
    const m = must(moveRiderToHeat(e0, r, h2!.id, at(3)));
    expect(m.heats.find((h) => h.id === h2!.id)!.riderIds).toContain(r);
  });

  it("states the tie-break the board applies", () => {
    const { event } = seedDemo("start", NOW);
    const w = tieBreakWords(event);
    expect(w).toMatch(/second run/);
    expect(w).toMatch(/share the place/);
  });
});
