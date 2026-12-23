import { describe, expect, it } from "vitest";
import {
  ORIGINS,
  closeStops,
  guidesNear,
  kmBetween,
  kmLabel,
  originBySlug,
  stopsByDistance,
} from "./near";

const pm = originBySlug("denver", "park-meadows")!;

describe("near Park Meadows", () => {
  it("is a known origin in the Denver market only", () => {
    expect(ORIGINS.length).toBeGreaterThan(0);
    expect(originBySlug("utah", "park-meadows")).toBeUndefined();
  });
  it("measures straight-line distance", () => {
    expect(kmBetween(pm, pm)).toBe(0);
    // Park Meadows to downtown Denver is about 22 km (14 miles) as the crow flies.
    const d = kmBetween(pm, { lat: 39.7392, lng: -104.9903 });
    expect(d).toBeGreaterThan(20);
    expect(d).toBeLessThan(25);
  });
  it("sorts nearest first, and the mall itself is first", () => {
    const all = stopsByDistance(pm);
    expect(all[0]!.stop.id).toBe("park-meadows");
    for (let i = 1; i < all.length; i++)
      expect(all[i]!.km).toBeGreaterThanOrEqual(all[i - 1]!.km);
  });
  it("holds the south-metro places within the close radius", () => {
    const ids = closeStops(pm).map((n) => n.stop.id);
    for (const id of ["park-meadows", "lone-tree", "highlands-ranch"])
      expect(ids).toContain(id);
    expect(ids).not.toContain("boulder-co");
  });
  it("offers guides that touch the area, business first", () => {
    const g = guidesNear(pm);
    expect(g.length).toBeGreaterThan(2);
    expect(g[0]!.theme).toBe("business");
  });
  it("labels distances", () => {
    expect(kmLabel(3.14)).toBe("3.1 km");
    expect(kmLabel(24.6)).toBe("25 km");
  });
});
