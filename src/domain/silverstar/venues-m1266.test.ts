import { describe, expect, it } from "vitest";
import { pool } from "./pool.test-helper";
import { NO_FILTERS, applyFilters } from "./filters";
import { otherStops, villageStops } from "./stops";

/**
 * M1266: the owner found Food & Drink at SilverStar offering gingerbread
 * events and no restaurants. The guide had the same family of faults: a
 * 2.5 km edge that dropped the snowcat-dinner lodges, `\b` that cannot see
 * "café", and every lift, hut and massage therapist filed under "other".
 */
describe("SilverStar village guide: every valid Atlas record", () => {
  const stops = villageStops(pool);
  const byTitle = (t: string) => stops.find((s) => s.title === t);

  it("counts what the saved production read holds (before 130, after 143)", () => {
    expect(stops.length).toBe(143);
  });

  it("keeps the accented cafés and the lodges 2.9 km out", () => {
    for (const t of ["Bulldog Grand Cafe", "Bugaboos Bakery Café"])
      expect(byTitle(t)?.type).toBe("dining");
    for (const t of ["Paradise Lodge", "Paradise Camp"])
      expect(byTitle(t)).toBeDefined();
  });

  it("files lifts, huts and tickets, the campground and the massage", () => {
    expect(byTitle("Des Schumann Summit Express Gondola")?.type).toBe(
      "mountain",
    );
    expect(byTitle("SilverStar Ticket Office")?.type).toBe("mountain");
    expect(byTitle("Village Campground")?.type).toBe("stay");
    expect(byTitle("Silver Star Massage")?.type).toBe("spa");
  });

  it("tells a permanent venue from an event, and the filter keeps them apart", () => {
    const venues = applyFilters(stops, { ...NO_FILTERS, nature: "venue" });
    const events = applyFilters(stops, { ...NO_FILTERS, nature: "event" });
    const n = (r: typeof venues) => r.matches.length + r.unconfirmed.length;
    expect(n(venues) + n(events)).toBe(stops.length);
    expect(
      [...venues.matches, ...venues.unconfirmed].every(
        (c) => c.stop.nature === "venue" && c.stop.kind !== "Event",
      ),
    ).toBe(true);
    // the dinner events are not somewhere to eat
    expect(
      [...venues.matches, ...venues.unconfirmed].some((c) =>
        /dinner/i.test(c.stop.title),
      ),
    ).toBe(false);
  });

  it("names what it cannot group instead of dropping it", () => {
    const names = otherStops(pool).map((s) => s.title);
    expect(names).toContain("BX Creek");
    expect(stops.some((s) => s.type === "other")).toBe(false);
  });
});
