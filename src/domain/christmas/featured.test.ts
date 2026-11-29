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

describe("featured events across locations, distances and filters (M1232)", () => {
  const now = new Date("2026-11-29T10:00:00-08:00");
  const STAR = "bethlehem-star-2026";
  const LIGHT_UP = "silverstar-light-up-2026";
  const towns = ["vernon", "silverstar", "kelowna", "coldstream"];
  const kms = [2, 5, 10, 25, 50, 100];
  const themeSets = [[], ["food"], ["markets"], ["lights"], ["shows"]] as const;
  const days = [
    {},
    { from: "2026-12-04", to: "2026-12-04" },
    { from: "2026-12-05", to: "2026-12-05" },
    { from: "2026-12-06", to: "2026-12-06" },
    { from: "2026-12-12", to: "2026-12-13" },
  ];

  it("a featured event is shown only where distance, days and category all allow it", () => {
    for (const at of towns)
      for (const km of kms)
        for (const themes of themeSets)
          for (const d of days) {
            const f = featuredFor(now, { at, km, themes, ...d });
            for (const e of [
              ...f.tonight,
              ...f.soon,
              ...(f.star ? [f.star] : []),
            ]) {
              const why = `${e.id} at ${at} ${km} km ${themes} ${JSON.stringify(d)}`;
              if (themes.length)
                expect(
                  e.themes.some((t) => themes.includes(t)),
                  why,
                ).toBe(true);
              if ("from" in d) {
                expect(e.startsAt.slice(0, 10) <= d.to!, why).toBe(true);
                expect(e.endsAt.slice(0, 10) >= d.from!, why).toBe(true);
              }
            }
          }
  });

  it("SilverStar Light Up: 2 km from the village yes, 2 km from Vernon no, a Food filter never", () => {
    const has = (ask: Parameters<typeof featuredFor>[1]) =>
      featuredFor(now, ask).soon.some((e) => e.id === LIGHT_UP);
    expect(has({ at: "silverstar", km: 2, themes: [] })).toBe(true);
    expect(has({ at: "vernon", km: 2, themes: [] })).toBe(false);
    expect(has({ at: "vernon", km: 25, themes: [] })).toBe(true);
    expect(has({ at: "silverstar", km: 2, themes: ["food"] })).toBe(false);
    expect(has({ at: "vernon", km: 25, themes: ["lights"] })).toBe(true);
    expect(
      has({
        at: "silverstar",
        km: 2,
        themes: [],
        from: "2026-12-12",
        to: "2026-12-12",
      }),
    ).toBe(false);
  });

  it("Bethlehem Star: in Vernon yes, from SilverStar only past its distance, never for Food", () => {
    const star = (ask: Parameters<typeof featuredFor>[1]) =>
      featuredFor(now, ask).star?.id;
    expect(star({ at: "vernon", km: 2, themes: [] })).toBe(STAR);
    expect(star({ at: "silverstar", km: 10, themes: [] })).toBeUndefined();
    expect(star({ at: "silverstar", km: 25, themes: [] })).toBe(STAR);
    expect(star({ at: "kelowna", km: 25, themes: [] })).toBeUndefined();
    expect(star({ at: "vernon", km: 25, themes: ["food"] })).toBeUndefined();
    expect(star({ at: "vernon", km: 25, themes: ["markets"] })).toBe(STAR);
  });
});
