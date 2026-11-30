import { describe, expect, it } from "vitest";
import {
  NO_FILTERS,
  applyFilters,
  coverage,
  isoWeekday,
  onDay,
  recurring,
} from "./filters";
import {
  SAMPLE_WANTS,
  clock,
  decodePlan,
  encodePlan,
  layout,
  starter,
} from "./plan";
import { pool } from "./pool.test-helper";
import { villageStops } from "./stops";

/**
 * Against **production Atlas as read on 2026-11-29**: the 147 records inside
 * 3 km of the village. What the destination can offer, and where Atlas is
 * silent, are both asserted: the silence is part of the product.
 */
const stops = villageStops(pool);
const titled = (r: { stop: { title: string } }[]) => r.map((c) => c.stop.title);
const byId = new Map(stops.map((s) => [s.id, s]));

describe("village stops from Atlas", () => {
  it("keeps what is in the village and drops what Passport cannot place", () => {
    expect(stops.length).toBeGreaterThan(100);
    for (const s of stops) {
      expect(s.km).toBeLessThanOrEqual(3.5);
      expect(s.at).toBeDefined();
      expect(s.type).not.toBe("other");
    }
  });

  it("types a stop from Atlas's own words, never from a guess", () => {
    const type = (t: string) => stops.find((s) => s.title === t)?.type;
    expect(type("Tube Town")).toBe("tubing");
    expect(type("Brewer's Pond")).toBe("skating");
    expect(type("Long Johns Pub")).toBe("drinks");
    expect(type("La Stella")).toBe("dining");
    expect(type("Lord Aberdeen Hotel")).toBe("stay");
    expect(type("Elevate Spa")).toBe("spa");
    // A "Rail Jam" is a competition, not a jam session.
    expect(type("Salomon Rail Jam")).not.toBe("music");
    expect(
      stops.find((s) => s.title.startsWith("Light Up: DJ Hi-Status"))?.type,
    ).toBe("music");
  });

  it("states a publisher's clock time only when the publisher stated one", () => {
    const night = stops.find((s) =>
      s.title.startsWith("Night Skiing (Friday, December 11)"),
    )!;
    expect(night.when.day).toBe("2026-12-11");
    expect(night.when.startMin).toBeUndefined();
    const hypnosis = stops.find((s) => s.title === "Comedy Hypnosis Show")!;
    // BC stays on UTC-7 from 1 Nov 2026: 01:30Z is 6:30 p.m. the day before.
    expect(hypnosis.when.day).toBe("2026-12-20");
    expect(hypnosis.when.startMin).toBe(18 * 60 + 30);
  });

  it("lists what Atlas does not say on every stop", () => {
    const tube = stops.find((s) => s.title === "Tube Town")!;
    expect(tube.unknown).toEqual(
      expect.arrayContaining(["price", "hours or dates"]),
    );
    expect(tube.cost).toBe("unknown");
    expect(tube.setting).toBe("outdoor");
    expect(tube.picture?.src).toMatch(/^https:\/\//);
  });

  it("counts how much of the village Atlas can answer for", () => {
    const c = coverage(stops);
    expect(c.total).toBe(stops.length);
    expect(c.withPrice).toBe(0);
    expect(c.withWhen).toBeGreaterThan(80);
  });
});

describe("filters say 'not confirmed' instead of guessing", () => {
  it("a day keeps that day's events and sets other days' events aside", () => {
    const r = applyFilters(stops, { ...NO_FILTERS, date: "2026-12-05" });
    const m = titled(r.matches);
    expect(m).toEqual(
      expect.arrayContaining([
        "Light Up: Santa Photos",
        "Silver Star Annual Light Up",
      ]),
    );
    expect(m).not.toContain("Comedy Hypnosis Show");
    // Places with no stated days are not dropped: they are not confirmed.
    expect(titled(r.unconfirmed)).toContain("Tube Town");
    expect(
      r.unconfirmed.find((c) => c.stop.title === "Tube Town")!.unsure,
    ).toContain("the day");
  });

  it("a weekly pattern matches only its weekdays", () => {
    expect(isoWeekday("2026-12-05")).toBe(6);
    const weekly = { ...stops[0], when: { weekdays: [5, 6] } };
    expect(onDay(weekly, "2026-12-05")).toBe("match");
    expect(onDay(weekly, "2026-12-07")).toBe("fail");
    expect(recurring([weekly])).toHaveLength(1);
  });

  it("'after 7:10 p.m.' keeps the late events and not the market that ends at 7", () => {
    const r = applyFilters(stops, {
      ...NO_FILTERS,
      date: "2026-12-05",
      after: 19 * 60 + 10,
    });
    const m = titled(r.matches);
    expect(m).toContain("Light Up Fireworks");
    expect(m).not.toContain("Light Up Christmas Artisan Market");
  });

  it("budget: nothing is priced in Atlas yet, so nothing is claimed free or cheap", () => {
    const r = applyFilters(stops, { ...NO_FILTERS, budget: "free" });
    expect(r.matches).toHaveLength(0);
    expect(r.unconfirmed.length).toBe(stops.length);
    expect(r.unconfirmed[0].unsure).toContain("the price");
  });

  it("indoor/outdoor uses Atlas's reading and sets unknowns aside", () => {
    const r = applyFilters(stops, { ...NO_FILTERS, where: "outdoor" });
    expect(titled(r.matches)).toEqual(
      expect.arrayContaining(["Tube Town", "Brewer's Pond"]),
    );
    expect(titled(r.matches)).not.toContain("Long Johns Pub");
    expect(r.hidden).toBeGreaterThan(0);
  });

  it("families: tubing is suggested (labelled), a bar is not", () => {
    const f = applyFilters(stops, { ...NO_FILTERS, who: "family" });
    expect(titled(f.matches)).toContain("Tube Town");
    expect(titled(f.matches)).not.toContain("Long Johns Pub");
  });

  it("couples: dinner and drinks suit a date; tubing is not claimed", () => {
    const c = applyFilters(stops, { ...NO_FILTERS, who: "couples" });
    expect(titled(c.matches)).toEqual(
      expect.arrayContaining(["La Stella", "Long Johns Pub"]),
    );
    expect(titled(c.matches)).not.toContain("Tube Town");
  });

  it("activity type narrows the village", () => {
    const r = applyFilters(stops, {
      ...NO_FILTERS,
      types: ["tubing", "skating"],
    });
    expect(titled([...r.matches, ...r.unconfirmed]).sort()).toEqual([
      "Brewer's Pond",
      "Tube Town",
    ]);
  });
});

describe("the itinerary", () => {
  it("builds 'arrive at 3, tubing, dinner, skating, live music' from Atlas, and names what is missing", () => {
    const s = starter(stops, "2026-12-05", 15 * 60, SAMPLE_WANTS);
    const types = s.plan.items.map((i) => byId.get(i.id)!.type);
    expect(types).toEqual(
      expect.arrayContaining(["tubing", "dining", "skating", "music"]),
    );
    expect(s.missing).toEqual([]);
    const placed = layout(s.plan, byId);
    expect(placed[0].startMin).toBeGreaterThanOrEqual(15 * 60);
    // Flexible stops follow one another; a published event keeps its own time.
    for (let i = 1; i < placed.length; i++)
      if (!placed[i].pinned)
        expect(placed[i].startMin).toBeGreaterThanOrEqual(placed[i - 1].endMin);
  });

  it("a stop Atlas has nothing for is reported missing, not invented", () => {
    const s = starter(stops, "2026-12-05", 15 * 60, [
      "tubing",
      "snowshoe",
      "music",
    ]);
    // Dec 5 has a DJ set at the gondola: music found. Snowshoe has no dated entry
    // but Atlas has places, so it is found; both honest.
    expect(
      s.missing.every(
        (t) => !s.plan.items.some((i) => byId.get(i.id)?.type === t),
      ),
    ).toBe(true);
    const none = starter(
      stops.filter((x) => x.type !== "skating"),
      "2026-12-05",
      900,
      ["skating"],
    );
    expect(none.missing).toEqual(["skating"]);
    expect(none.plan.items).toHaveLength(0);
  });

  it("pins a published event to its time and flags what can't fit", () => {
    const fireworks = stops.find((s) => s.title === "Light Up Fireworks")!;
    const tube = stops.find((s) => s.title === "Tube Town")!;
    const placed = layout(
      {
        date: "2026-12-05",
        arriveMin: 15 * 60,
        items: [{ id: tube.id }, { id: fireworks.id }],
      },
      byId,
    );
    expect(placed[1].startMin).toBe(fireworks.when.startMin);
    expect(placed[1].pinned).toBe(true);
    const tight = layout(
      {
        date: "2026-12-05",
        arriveMin: 19 * 60,
        items: [{ id: tube.id }, { id: fireworks.id }],
      },
      byId,
    );
    expect(tight[1].flags.some((f) => f.kind === "overlap")).toBe(true);
    // The event stays at its published time; the plan does not move it.
    expect(tight[1].startMin).toBe(fireworks.when.startMin);
  });

  it("flags an event on another day and one with no stated time", () => {
    const hypnosis = stops.find((s) => s.title === "Comedy Hypnosis Show")!;
    const night = stops.find((s) =>
      s.title.startsWith("Night Skiing (Friday, December 11)"),
    )!;
    const placed = layout(
      {
        date: "2026-12-05",
        arriveMin: 900,
        items: [{ id: hypnosis.id }, { id: night.id }],
      },
      byId,
    );
    expect(placed[0].flags).toContainEqual({
      kind: "wrong-day",
      day: "2026-12-20",
    });
    expect(placed[1].flags).toContainEqual({
      kind: "wrong-day",
      day: "2026-12-11",
    });
    const same = layout(
      { date: "2026-12-11", arriveMin: 900, items: [{ id: night.id }] },
      byId,
    );
    expect(same[0].flags).toContainEqual({ kind: "no-time" });
  });

  it("labels where each length came from", () => {
    const tube = stops.find((s) => s.title === "Tube Town")!;
    const [p] = layout(
      { date: "", arriveMin: 900, items: [{ id: tube.id }] },
      byId,
    );
    expect(p.basis).toBe("estimate");
  });

  it("round-trips through a link and rejects junk", () => {
    const p = {
      date: "2026-12-05",
      arriveMin: 930,
      items: [{ id: stops[0].id }, { id: stops[3].id }],
    };
    expect(decodePlan(encodePlan(p))).toEqual(p);
    expect(decodePlan("<script>.99999.x,y")).toEqual({
      date: "",
      arriveMin: 900,
      items: [],
    });
    expect(clock(15 * 60)).toBe("3:00 p.m.");
    expect(clock(0)).toBe("12:00 a.m.");
  });
});

describe("recurring schedules", () => {
  it("reads Night Skiing as Fridays and Saturdays from Atlas's dated sessions", async () => {
    const { seriesOf, weekdaysText, nextSession, dayLabel } =
      await import("./series");
    const night = seriesOf(stops).find((s) => s.title === "Night Skiing")!;
    expect(night.days.length).toBeGreaterThan(20);
    expect(weekdaysText(night.weekdays)).toContain("Fridays");
    expect(weekdaysText(night.weekdays)).toContain("Saturdays");
    expect(nextSession(night, "2026-12-01")?.when.day).toBe("2026-12-11");
    expect(dayLabel("2026-12-11")).toBe("Fri, Dec 11");
  });

  it("does not make a series of a one-off", async () => {
    const { seriesOf } = await import("./series");
    expect(seriesOf(stops).some((s) => /Comedy Hypnosis/.test(s.title))).toBe(
      false,
    );
  });
});
