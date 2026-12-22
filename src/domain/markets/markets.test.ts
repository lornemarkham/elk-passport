import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import {
  MIN_MARKET_EVENTS,
  composeMarket,
  dayIn,
  marketById,
  marketIsLive,
  marketNear,
  weekendDays,
} from "./markets";

const denver = marketById("denver")!;
const utah = marketById("utah")!;

/** Wednesday 2026-12-23, 10:00 in Denver. */
const NOW = new Date("2026-12-23T17:00:00Z");

let n = 0;
function event(
  start: string,
  over: Partial<Experience> & { area?: string; end?: string } = {},
): Experience {
  const { area = "Denver", end, ...rest } = over;
  n += 1;
  return {
    id: `e${n}`,
    kind: "Event",
    title: `Event ${n}`,
    shortDescription: "",
    startTime: `${start}T00:00:00.000Z`,
    endTime: `${end ?? start}T00:00:00.000Z`,
    timePrecision: "day",
    venue: { name: `Venue ${n % 4}`, basis: "stated-venue" },
    geography: {
      state: "observed",
      area: { id: area.toLowerCase(), name: area },
    },
    ...rest,
  } as unknown as Experience;
}

function place(subtype: string, area = "Denver"): Experience {
  n += 1;
  return {
    id: `p${n}`,
    kind: "Place",
    title: `Place ${n}`,
    subtype,
    shortDescription: "",
    description: "x".repeat(200),
    geography: {
      state: "observed",
      area: { id: area.toLowerCase(), name: area },
    },
  } as unknown as Experience;
}

const many = (days: string[]): Experience[] => days.map((d) => event(d));

describe("a market's own days", () => {
  it("counts the day in the market's zone, not UTC", () => {
    // 02:00Z on the 24th is still the 23rd in Denver.
    expect(dayIn("America/Denver", new Date("2026-12-24T02:00:00Z"))).toBe(
      "2026-12-23",
    );
  });

  it("makes the weekend Saturday and Sunday, or what is left of them", () => {
    expect(weekendDays("2026-12-23")).toEqual(["2026-12-26", "2026-12-27"]);
    expect(weekendDays("2026-12-26")).toEqual(["2026-12-26", "2026-12-27"]);
    expect(weekendDays("2026-12-27")).toEqual(["2026-12-27"]);
  });
});

describe("what a market offers is what Atlas holds", () => {
  const pool = [
    ...many([
      "2026-12-22",
      "2026-12-23",
      "2026-12-23",
      "2026-12-26",
      "2026-12-27",
    ]),
    ...many(["2026-12-30", "2027-01-05", "2027-03-01"]),
    event("2026-12-01", { end: "2027-01-31" }),
    ...many(["2026-12-24", "2026-12-25", "2026-12-28", "2026-12-29"]),
  ];

  it("puts today, the weekend and the next 30 days where they belong", () => {
    const page = composeMarket(pool, denver, NOW);
    expect(page.today).toBe("2026-12-23");
    expect(page.tonight).toHaveLength(2);
    expect(page.weekend.map((e) => e.start).sort()).toEqual([
      "2026-12-26",
      "2026-12-27",
    ]);
    // 24, 25, 28, 29, 30 Dec and 5 Jan are inside 30 days; 1 Mar is not.
    expect(page.soon.map((e) => e.start)).toEqual([
      "2026-12-24",
      "2026-12-25",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2027-01-05",
    ]);
  });

  it("never offers what is over, and never calls a run 'tonight'", () => {
    const page = composeMarket(pool, denver, NOW);
    expect(page.tonight.some((e) => e.start === "2026-12-22")).toBe(false);
    expect(page.ongoing).toHaveLength(1);
    expect(page.tonight.every((e) => !e.runs)).toBe(true);
  });

  it("says no clock for a stated date", () => {
    const page = composeMarket(pool, denver, NOW);
    for (const e of [...page.tonight, ...page.weekend]) {
      expect(e.when).not.toMatch(/\d:\d\d|[ap]\.m\./i);
    }
  });

  it("keeps a market to its own Atlas areas", () => {
    const mixed = [
      ...pool,
      ...Array.from({ length: 14 }, () =>
        event("2026-12-24", { area: "Park City" }),
      ),
    ];
    expect(composeMarket(mixed, denver, NOW).coverage.byArea).toEqual({
      Denver: pool.length,
    });
    expect(composeMarket(mixed, utah, NOW).coverage.byArea).toEqual({
      "Park City": 14,
    });
  });

  it("does not place a record Atlas has not placed", () => {
    const unplaced = {
      ...event("2026-12-24"),
      geography: undefined,
    } as Experience;
    expect(composeMarket([unplaced], denver, NOW).coverage.events).toBe(0);
  });

  it("shows a duplicated listing once", () => {
    const a = event("2026-12-24", { title: "Nutcracker" });
    const b = { ...a, id: "dup" } as Experience;
    expect(composeMarket([a, b], denver, NOW).coverage.events).toBe(1);
  });
});

describe("it does not pretend", () => {
  it("is not live below the evidence bar, so the page is a 404", () => {
    const thin = composeMarket(many(["2026-12-24", "2026-12-25"]), denver, NOW);
    expect(thin.coverage.events).toBeLessThan(MIN_MARKET_EVENTS);
    expect(marketIsLive(thin)).toBe(false);
    expect(thin.indexable).toBe(false);
  });

  it("offers only events when Atlas holds only events", () => {
    const days = Array.from(
      { length: 15 },
      (_, i) => `2026-12-${24 + (i % 6)}`,
    );
    const page = composeMarket(many(days), denver, NOW);
    const live = page.capabilities.filter((c) => c.live).map((c) => c.id);
    expect(live).toEqual(["happening", "weekend"]);
    const dateNight = page.capabilities.find((c) => c.id === "date-night")!;
    expect(dateNight.live).toBe(false);
    expect(dateNight.evidence).toMatch(/holds 0 records/);
  });

  it("turns Eat & drink on by itself once Atlas holds the places", () => {
    const days = Array.from(
      { length: 15 },
      (_, i) => `2026-12-${24 + (i % 6)}`,
    );
    const restaurants = Array.from({ length: 12 }, () => place("restaurant"));
    const page = composeMarket([...many(days), ...restaurants], denver, NOW);
    expect(page.capabilities.find((c) => c.id === "eat-drink")!.live).toBe(
      true,
    );
    expect(page.capabilities.find((c) => c.id === "ski")!.live).toBe(false);
  });

  it("is indexable only with a sourced lead, events and venues", () => {
    const days = Array.from(
      { length: 15 },
      (_, i) => `2026-12-${24 + (i % 6)}`,
    );
    expect(composeMarket(many(days), denver, NOW).indexable).toBe(true);
    expect(
      composeMarket(
        many(days).map((e) => ({ ...e, venue: undefined }) as Experience),
        denver,
        NOW,
      ).indexable,
    ).toBe(false);
  });
});

describe("a visitor near a market", () => {
  const km = (
    a: { latitude: number; longitude: number },
    b: { latitude: number; longitude: number },
  ): number => {
    const r = (d: number): number => (d * Math.PI) / 180;
    const h =
      Math.sin(r(b.latitude - a.latitude) / 2) ** 2 +
      Math.cos(r(a.latitude)) *
        Math.cos(r(b.latitude)) *
        Math.sin(r(b.longitude - a.longitude) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };

  it("finds Denver from Boulder and Utah from Sugar House", () => {
    expect(marketNear({ latitude: 40.015, longitude: -105.27 }, km)?.id).toBe(
      "denver",
    );
    expect(marketNear({ latitude: 40.72, longitude: -111.86 }, km)?.id).toBe(
      "utah",
    );
  });

  it("finds nothing in Vernon or Calgary", () => {
    expect(
      marketNear({ latitude: 50.267, longitude: -119.272 }, km),
    ).toBeUndefined();
    expect(
      marketNear({ latitude: 51.05, longitude: -114.07 }, km),
    ).toBeUndefined();
  });
});
