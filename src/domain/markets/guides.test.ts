import { describe, expect, it } from "vitest";
import {
  ALL_GUIDES,
  STOPS,
  STOP_BY_ID,
  factProblems,
  guideIsIndexable,
  guidesFor,
  textProblems,
} from "./guides";

describe("market stops: every fact has its page", () => {
  it("has unique ids", () => {
    expect(new Set(STOPS.map((s) => s.id)).size).toBe(STOPS.length);
  });
  it.each(STOPS.map((s) => [s.id, s] as const))("%s", (_id, stop) => {
    expect(factProblems(stop)).toEqual([]);
  });
});

describe("market guides", () => {
  it("every step names a stop we hold, in the guide's own market", () => {
    for (const g of ALL_GUIDES)
      for (const step of g.steps) {
        const stop = STOP_BY_ID.get(step.stop);
        expect(stop, `${g.slug} → ${step.stop}`).toBeDefined();
        expect(stop!.market, `${g.slug} → ${step.stop}`).toBe(g.market);
      }
  });
  it("slugs are unique inside a market", () => {
    const keys = ALL_GUIDES.map((g) => `${g.market}/${g.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("no guide text states a price, an hour or a superlative", () => {
    for (const g of ALL_GUIDES) {
      const texts = [g.title, g.lead, ...g.steps.map((s) => s.note ?? "")];
      for (const t of texts)
        expect(textProblems(t), `${g.slug}: ${t}`).toEqual([]);
    }
  });
  it("a stop appears once per guide, and itineraries carry a part for each step", () => {
    for (const g of ALL_GUIDES) {
      const ids = g.steps.map((s) => s.stop);
      expect(new Set(ids).size, g.slug).toBe(ids.length);
      if (g.type === "itinerary")
        for (const s of g.steps) expect(s.part, g.slug).toBeDefined();
    }
  });
  it("covers both markets and the kinds the brief names", () => {
    for (const market of ["denver", "utah"]) {
      const themes = new Set(guidesFor(market).map((g) => g.theme));
      for (const t of ["date-night", "family", "ski", "road-trip", "sports"])
        expect(themes.has(t as never), `${market} ${t}`).toBe(true);
    }
  });
  it("indexable means three or more resolvable stops", () => {
    expect(ALL_GUIDES.filter(guideIsIndexable).length).toBeGreaterThan(20);
  });
  it("the price/hour guard actually bites", () => {
    expect(textProblems("Tickets from $25")).not.toEqual([]);
    expect(textProblems("Open daily until 9 pm")).not.toEqual([]);
    expect(textProblems("The best view in town")).not.toEqual([]);
    expect(textProblems("A museum in Denver")).toEqual([]);
  });
});
