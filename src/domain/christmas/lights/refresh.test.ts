import { describe, expect, it } from "vitest";
import { timeTour, leg, type Stop } from "./tour";
import {
  bestInsertion,
  dedupe,
  metresToRoute,
  openingOn,
  suggestAlong,
  type Refresh,
} from "./refresh";

const vernon = { lat: 50.267, lng: -119.272 };
const stop = (id: string, lat: number, lng: number): Stop => ({
  id,
  name: id,
  at: { lat, lng },
  kind: "public-display",
});

describe("tour time arithmetic (M1179)", () => {
  it("two displays in different towns: highway speed between towns, parts add up", () => {
    // Vernon → Armstrong → Lumby. (The 87-minute drive card was two festive
    // stops 1.8 km apart at 40 min each: viewing time, now itemised.)
    const t = timeTour(vernon, "drive", [
      stop("a", 50.446, -119.196),
      stop("b", 50.25, -118.96),
    ]);
    expect(t.minutes).toBe(t.travel + t.viewing);
    expect(t.viewing).toBe(30);
    // The old flat 35 km/h would have timed the same road at km/35.
    const flat = Math.round((t.km / 35) * 60) + 2 * 2;
    expect(t.travel).toBeLessThan(flat * 0.75);
  });
  it("a town hop is still timed at town speed", () => {
    expect(leg(vernon, { lat: 50.277, lng: -119.272 }, "drive").minutes).toBe(
      5,
    );
  });
});

const cafe = (
  id: string,
  lat: number,
  lng: number,
  text?: string,
): Refresh => ({
  id,
  name: id,
  at: { lat, lng },
  kind: "coffee",
  href: "/x",
  ...(text ? { statements: [{ text, scope: "subject" }] } : {}),
});

describe("refreshment stops", () => {
  const route = [vernon, { lat: 50.267, lng: -119.2 }];
  it("measures distance to the route's legs, not just its stops", () => {
    // Midway along the leg and 0.009° (~1 km) north of it.
    const m = metresToRoute(route, { lat: 50.276, lng: -119.236 });
    expect(m).toBeGreaterThan(900);
    expect(m).toBeLessThan(1100);
  });
  it("only suggests stops near the route, never the far ones", () => {
    const near = cafe("near", 50.27, -119.236);
    const far = cafe("far", 50.4, -119.236);
    const out = suggestAlong(vernon, [route[1]!], [near, far], "2026-12-05");
    expect(out.map((s) => s.refresh.id)).toEqual(["near"]);
  });
  it("drops a stop its own hours say is shut, keeps one with no hours as unknown", () => {
    // 2026-12-05 is a Saturday.
    const shut = cafe("shut", 50.27, -119.236, "Sat: Closed");
    const early = cafe("early", 50.27, -119.236, "Sat: 8:00 AM – 3:00 PM");
    const late = cafe("late", 50.27, -119.236, "Sat: 8:00 AM – 9:00 PM");
    const none = cafe("none", 50.27, -119.236);
    const out = suggestAlong(
      vernon,
      [route[1]!],
      [shut, early, late, none],
      "2026-12-05",
    );
    expect(out.map((s) => s.refresh.id)).toEqual(["late", "none"]);
    expect(out[0]!.opening.state).toBe("open");
    expect(out[1]!.opening.text).toMatch(/hours not listed/i);
  });
  it("does not offer a stop already on the tour", () => {
    const a = cafe("a", 50.27, -119.236);
    expect(
      suggestAlong(vernon, [route[1]!], [a], "2026-12-05", {
        have: new Set(["a"]),
      }),
    ).toEqual([]);
  });
  it("inserts where it adds least distance", () => {
    const path = [
      { lat: 50.267, lng: -119.2 },
      { lat: 50.267, lng: -119.1 },
    ];
    expect(bestInsertion(vernon, path, { lat: 50.268, lng: -119.15 })).toBe(1);
    expect(bestInsertion(vernon, path, { lat: 50.268, lng: -119.24 })).toBe(0);
  });
  it("folds one place listed twice into one", () => {
    const a = cafe("Cafe One", 50.27, -119.236);
    const b = { ...cafe("Café One!", 50.2701, -119.2361), name: "Cafe One" };
    expect(dedupe([a, b])).toHaveLength(1);
  });
  it("says closed on a closed weekday", () => {
    expect(
      openingOn(
        { statements: [{ text: "Sat: Closed", scope: "subject" }] },
        "2026-12-05",
      ).state,
    ).toBe("closed");
  });
});
