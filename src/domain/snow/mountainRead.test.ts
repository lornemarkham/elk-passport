import { describe, expect, it } from "vitest";
import {
  openText,
  readDirectory,
  readMountain,
  readingLine,
  readVillage,
} from "./mountainRead";
import overview from "./fixtures/silverstar/overview.json";
import webcams from "./fixtures/silverstar/webcams.json";
import village from "./fixtures/silverstar/village.json";
import activities from "./fixtures/silverstar/activities.json";
import services from "./fixtures/silverstar/services.json";

// The fixtures are real `mountain/1` responses from Atlas (M1197's contract
// samples, 2026-11-28; activities and services are Atlas's own data file).
describe("readMountain", () => {
  const m = readMountain(overview, webcams)!;
  it("reads the live reading with its own state and time", () => {
    expect(m.live.state).toBe("fresh");
    expect(m.live.readAt).toBe("2026-11-29T05:48:44.543Z");
    expect(m.live.report?.baseCm).toBe(40);
    expect(m.live.report?.last24hCm).toBe(2);
    expect(openText(m.live.lifts, "lifts")).toBe("0 of 10 lifts open");
    expect(openText(m.live.trails, "trails")).toBe("0 of 133 trails open");
    expect(m.live.forecast).toHaveLength(5);
  });
  it("carries the resort's own difficulty split", () => {
    expect(m.terrain).toEqual({
      green: 15,
      blue: 55,
      black: 48,
      doubleBlack: 16,
      total: 134,
    });
  });
  it("links maps and cameras and never hosts a picture", () => {
    expect(m.maps).toHaveLength(5);
    expect(m.webcams).toHaveLength(10);
    expect(m.webcams.every((w) => w.url.startsWith("https://"))).toBe(true);
    expect(JSON.stringify(m.webcams)).not.toContain("amazonaws");
    expect(m.webcams.some((w) => w.alive)).toBe(true);
  });
  it("refuses an answer that is not mountain/1", () => {
    expect(readMountain({ version: "mountain/2" })).toBeNull();
    expect(readMountain(null)).toBeNull();
  });
  it("treats a missing live block as unavailable, not as zero", () => {
    const m2 = readMountain({ version: "mountain/1", name: "X" })!;
    expect(m2.live.state).toBe("unavailable");
    expect(m2.live.lifts).toBeUndefined();
    expect(openText(m2.live.lifts, "lifts")).toBe("lifts status not read");
  });
});

describe("readingLine", () => {
  it("says fresh, stale and missing differently", () => {
    const at = "2026-11-29T05:48:44.543Z";
    expect(readingLine({ state: "fresh", readAt: at }).kind).toBe("live");
    const stale = readingLine({ state: "stale", readAt: at });
    expect(stale.text).toMatch(/^As of /);
    expect(stale.text).not.toMatch(/now/i);
    expect(readingLine({ state: "unavailable" }).kind).toBe("missing");
    expect(readingLine({ state: "fresh" }).kind).toBe("missing");
  });
});

describe("readVillage", () => {
  const v = readVillage(village)!;
  it("keeps Atlas's own counts", () => {
    expect(v.counts.food).toBe(3);
    expect(v.counts.apres).toBe(4);
    expect(v.counts.activities).toBe(0);
  });
  it("lists the meal places Atlas returned", () => {
    const meals = v.entries.filter((e) => ["food", "apres"].includes(e.group));
    expect(meals.map((e) => e.name)).toEqual(
      expect.arrayContaining(["Long Johns Pub", "Pizza Gratta"]),
    );
  });
});

describe("readDirectory", () => {
  const d = readDirectory(activities, services);
  it("lists the resort's 15 activities with its own pages", () => {
    expect(d.activities).toHaveLength(15);
    expect(d.activities.every((a) => a.url.startsWith("https://"))).toBe(true);
  });
  it("lists rentals, lessons and services", () => {
    expect(d.services.map((s) => s.title)).toEqual(
      expect.arrayContaining(["Rentals", "Lessons", "Repairs & tunes"]),
    );
  });
  it("copies no more than one sentence of the resort's words", () => {
    for (const a of d.activities)
      expect((a.note ?? "").length).toBeLessThan(260);
  });
});
