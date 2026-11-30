import { describe, expect, it } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";
import { townById } from "@/domain/discovery/towns";
import { findsIn } from "./discover";
import { diningNear } from "./nearby";
import { christmasSlice } from "./slice";

/**
 * **SilverStar Food & Drink (M1263)**: Atlas held ten places to eat and
 * drink within 2 km of the village (production, 2026-11-29) and Christmas
 * offered two — the matcher knew "restaurant" and not "pub", "café" or "pizza".
 */
const t = townById("silverstar")!;
const origin = { latitude: t.latitude, longitude: t.longitude };

describe("SilverStar places to eat and drink", () => {
  const venues = diningNear(pool, origin, 2, undefined);
  const names = venues.map((v) => v.experience.title);

  it("offers every restaurant, pub and café Atlas holds within 2 km", () => {
    expect(venues.length).toBe(10);
    for (const n of [
      "Black Pine Social",
      "La Stella",
      "Long Johns Pub",
      "The Red Antler",
      "Out of Bounds Bistro",
      "Tube Town Café & Bar",
      "Bulldog Grand Cafe",
      "Bugaboos Bakery Café",
      "Pizza Gratta",
    ])
      expect(names).toContain(n);
  });

  it("leaves out hotels, lodges, spas and dated events", () => {
    for (const n of ["Vance Creek Hotel", "Firelight Lodge", "Elevate Spa"])
      expect(names).not.toContain(n);
    expect(venues.every((v) => v.experience.kind !== "Event")).toBe(true);
  });

  it("keeps them in the page's slice beside the festive finds", () => {
    const kept = christmasSlice(pool, origin, 2);
    const finds = findsIn(kept, "2026-11-30");
    expect(kept.filter((e) => names.includes(e.title)).length).toBe(10);
    expect(finds.filter((f) => f.reading.themes.includes("food")).length).toBe(
      2,
    );
  });
});
