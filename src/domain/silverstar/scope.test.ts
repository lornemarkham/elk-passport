import { describe, expect, it } from "vitest";
import {
  NO_FILTERS,
  addDays,
  applyFilters,
  isoWeekday,
  mountainVerdict,
  weekendDays,
} from "./filters";
import { pool } from "./pool.test-helper";
import { villageStops } from "./stops";

/**
 * Tomorrow, this weekend and the mountain-only scope, against the same saved
 * production read as the rest of the village tests (2026-11-29).
 */
describe("day windows", () => {
  it("adds calendar days across a month and year end", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-12-07", 0)).toBe("2026-12-07");
  });

  it("this weekend is the coming Saturday and Sunday from a weekday", () => {
    // 2026-12-07 is a Monday; the weekend is 12 and 13 December.
    expect(isoWeekday("2026-12-07")).toBe(1);
    expect(weekendDays("2026-12-07")).toEqual(["2026-12-12", "2026-12-13"]);
    // Friday: the same Saturday and Sunday, not today.
    expect(weekendDays("2026-12-11")).toEqual(["2026-12-12", "2026-12-13"]);
  });

  it("from a Saturday or Sunday, this weekend is what is left of it", () => {
    expect(weekendDays("2026-12-12")).toEqual(["2026-12-12", "2026-12-13"]);
    expect(weekendDays("2026-12-13")).toEqual(["2026-12-13"]);
  });
});

describe("mountain-only scope", () => {
  const stops = villageStops(pool);

  it("keeps only what Atlas places on Silver Star Mountain, says the rest", () => {
    const all = applyFilters(stops, NO_FILTERS);
    const on = applyFilters(stops, { ...NO_FILTERS, mountain: "on" });
    const everything = [...all.matches, ...all.unconfirmed].length;
    const kept = [...on.matches, ...on.unconfirmed];
    expect(kept.length).toBeLessThan(everything);
    // Nothing kept is stated, by Atlas, to be somewhere other than the mountain.
    for (const c of kept) {
      if (c.stop.locality) expect(c.stop.locality).toMatch(/silver\s*star/i);
    }
    // Stops Atlas names no place for are not confirmed, never confirmed on.
    for (const c of on.matches) expect(c.stop.locality).toBeTruthy();
    expect(
      on.unconfirmed.every((c) => c.unsure.includes("on the mountain")),
    ).toBe(true);
  });

  it("is not a guess: a stop with no place is unsure, a Vernon place fails", () => {
    expect(mountainVerdict({ locality: undefined } as never, "on")).toBe(
      "unsure",
    );
    expect(mountainVerdict({ locality: "Vernon" } as never, "on")).toBe("fail");
    expect(
      mountainVerdict({ locality: "Silver Star Mountain" } as never, "on"),
    ).toBe("match");
    expect(mountainVerdict({ locality: "Vernon" } as never, "any")).toBe(
      "match",
    );
  });
});

describe("a window of days", () => {
  const stops = villageStops(pool);

  it("matches a dated event on any day in the window and no other", () => {
    const days = ["2026-12-12", "2026-12-13"];
    const r = applyFilters(stops, { ...NO_FILTERS, date: "", window: days });
    for (const c of r.matches) {
      if (c.stop.when.day) expect(days).toContain(c.stop.when.day);
    }
    const dated = stops.filter((s) => s.when.day && days.includes(s.when.day));
    for (const s of dated) {
      expect(r.matches.some((c) => c.stop.id === s.id)).toBe(true);
    }
  });
});
