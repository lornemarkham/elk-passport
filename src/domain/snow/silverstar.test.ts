import { describe, expect, it } from "vitest";
import type { Pick } from "./nearby";
import { SHELF_LIMIT, silverStarShelves } from "./silverstar";

const pick = (
  id: string,
  categories: Pick["categories"],
  extra: Partial<Pick> = {},
): Pick => ({
  id,
  title: id,
  kind: "Place",
  description: "",
  categories,
  km: 5,
  onMountain: false,
  evidence: ["restaurants"],
  ...extra,
});

describe("SilverStar shelves", () => {
  it("puts on-mountain places first, then nearest, then by name", () => {
    const shelves = silverStarShelves([
      pick("b-far", ["lunch"], { km: 9 }),
      pick("a-near", ["lunch"], { km: 2 }),
      pick("c-mountain", ["lunch"], { km: 3, onMountain: true }),
    ]);
    const lunch = shelves.find((s) => s.category === "lunch");
    expect(lunch?.picks.map((p) => p.id)).toEqual([
      "c-mountain",
      "a-near",
      "b-far",
    ]);
    expect(lunch?.total).toBe(3);
  });

  it("caps each shelf and keeps the true total", () => {
    const many = Array.from({ length: SHELF_LIMIT + 3 }, (_, i) =>
      pick(`ap-${i}`, ["apres"], { km: i }),
    );
    const apres = silverStarShelves(many).find((s) => s.category === "apres");
    expect(apres?.picks).toHaveLength(SHELF_LIMIT);
    expect(apres?.total).toBe(SHELF_LIMIT + 3);
  });

  it("shows an empty shelf as empty, never filled from another kind", () => {
    const shelves = silverStarShelves([pick("pub", ["apres"])]);
    const tubing = shelves.find((s) => s.category === "tubing");
    expect(tubing?.picks).toEqual([]);
    expect(tubing?.total).toBe(0);
    // A place in two kinds appears on both shelves, once each.
    const both = silverStarShelves([pick("cafe", ["lunch", "apres"])]);
    expect(both.find((s) => s.category === "lunch")?.total).toBe(1);
    expect(both.find((s) => s.category === "apres")?.total).toBe(1);
  });
});

import { resortFacts } from "./resorts";

describe("SilverStar official mountain pages", () => {
  it("links the lift status and both webcam pages on the resort's own site", () => {
    const f = resortFacts("silverstar");
    expect(f?.links.lifts).toMatch(/^https:\/\/www\.skisilverstar\.com\//);
    expect(f?.links.webcams?.map((w) => w.label)).toEqual([
      "Pow Cam",
      "Village Cam",
    ]);
    for (const w of f?.links.webcams ?? [])
      expect(w.url).toMatch(/^https:\/\/www\.skisilverstar\.com\//);
  });
});
