import { describe, expect, it } from "vitest";
import {
  featuredAt,
  featuredFor,
  isOnNow,
  matchesFeatured,
  NONA_LIGHTS,
} from "./featured";

const ids = (l: readonly { id: string }[]) => l.map((e) => e.id);

describe("featuredAt", () => {
  it("at 10 AM on Nov 27 both evening events are Tonight, soonest first", () => {
    const f = featuredAt(new Date("2026-11-27T10:00:00-08:00"));
    expect(ids(f.tonight)).toEqual(["frostival-2026", "nohs-light-up-2026"]);
    expect(ids(f.soon)).toEqual(["silverstar-light-up-2026"]);
    expect(f.star?.id).toBe("bethlehem-star-2026");
  });

  it("drops each event from Tonight once it has ended", () => {
    const after6 = featuredAt(new Date("2026-11-27T18:30:00-08:00"));
    expect(ids(after6.tonight)).toEqual(["frostival-2026"]);
    const after8 = featuredAt(new Date("2026-11-27T20:01:00-08:00"));
    expect(after8.tonight).toEqual([]);
  });

  it("uses the Pacific day, not UTC", () => {
    // 6 PM Pacific on Nov 27 is already Nov 28 in UTC.
    const f = featuredAt(new Date("2026-11-28T02:30:00Z"));
    expect(ids(f.tonight)).toEqual(["frostival-2026"]);
  });

  it("the next day shows neither evening event anywhere", () => {
    const f = featuredAt(new Date("2026-11-28T09:00:00-08:00"));
    const all = [...f.tonight, ...f.soon, ...(f.star ? [f.star] : [])];
    expect(ids(all)).not.toContain("frostival-2026");
    expect(ids(all)).not.toContain("nohs-light-up-2026");
  });

  it("SilverStar is Tonight on its day, and gone after", () => {
    const day = featuredAt(new Date("2026-12-05T12:00:00-08:00"));
    expect(ids(day.tonight)).toContain("silverstar-light-up-2026");
    const late = featuredAt(new Date("2026-12-06T09:00:00-08:00"));
    expect(ids(late.soon)).toEqual([]);
  });

  it("the retired NONA light tour is not a showcase, but its record remains", () => {
    const all = (f: ReturnType<typeof featuredAt>) => [
      ...f.tonight,
      ...f.soon,
      ...(f.star ? [f.star] : []),
    ];
    for (const day of ["2026-11-27", "2026-12-01", "2026-12-06"]) {
      const f = featuredAt(new Date(`${day}T10:00:00-08:00`));
      expect(ids(all(f))).not.toContain(NONA_LIGHTS.id);
    }
    expect(NONA_LIGHTS.source.href).toMatch(/^https:\/\//);
    expect(isOnNow(NONA_LIGHTS, new Date("2026-12-06T09:00:00-08:00"))).toBe(
      true,
    );
  });

  it("the Bethlehem Star showcase ends with its last evening", () => {
    expect(
      featuredAt(new Date("2026-12-06T18:00:00-08:00")).star,
    ).toBeDefined();
    expect(
      featuredAt(new Date("2026-12-06T19:01:00-08:00")).star,
    ).toBeUndefined();
  });

  it("everything is gone after the season's run", () => {
    const f = featuredAt(new Date("2027-01-02T09:00:00-08:00"));
    expect([...f.tonight, ...f.soon]).toEqual([]);
  });
});

describe("matchesFeatured", () => {
  it("recognises the same events in the feed", () => {
    expect(matchesFeatured("Frostival 2026 Downtown Vernon")).toBe(true);
    expect(
      matchesFeatured("NOHS Holiday Light-Up and Lanterns of Legacy"),
    ).toBe(true);
    expect(matchesFeatured("Armstrong Santa Claus Parade")).toBe(false);
  });
});

describe("featuredFor — featured events obey the filters (M1184)", () => {
  const base = { km: 30, themes: [], budget: "any" as const };
  const before = new Date("2026-12-01T10:00:00-08:00");

  it("Bethlehem Star is not shown for SilverStar outside a 10 km radius", () => {
    const f = featuredFor(before, { ...base, at: "silverstar", km: 10 });
    expect(f.star).toBeUndefined();
    expect(
      featuredFor(before, { ...base, at: "silverstar", km: 30 }).star,
    ).toBeDefined();
  });

  it("shows it in Vernon, and hides every band when nothing qualifies", () => {
    expect(featuredFor(before, { ...base, at: "vernon" }).star?.id).toBe(
      "bethlehem-star-2026",
    );
    const none = featuredFor(before, {
      ...base,
      at: "vernon",
      from: "2026-12-20",
      to: "2026-12-21",
    });
    expect([...none.tonight, ...none.soon, none.star]).toEqual([undefined]);
  });

  it("respects dates and categories", () => {
    const sat = featuredFor(before, {
      ...base,
      at: "vernon",
      from: "2026-12-05",
      to: "2026-12-05",
    });
    expect(sat.soon.map((e) => e.id)).toEqual(["silverstar-light-up-2026"]);
    const food = featuredFor(before, {
      ...base,
      at: "vernon",
      themes: ["food"],
    });
    expect([...food.soon, food.star]).toEqual([undefined]);
  });
});
