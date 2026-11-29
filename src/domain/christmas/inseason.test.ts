import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { inSeason, offSeasonPicture, onlySummer } from "./inseason";
import { christmasCardPictures } from "./pictures";

/**
 * **Christmas shows the season it is** (M1175 review): Centennial Outdoor
 * Rink wore a spring park photograph; SilverStar's listing described
 * mountain biking. Words and pictures are removed, never rewritten.
 */

describe("summer-only words stay off a winter card", () => {
  it("drops SilverStar's mountain-biking description (Atlas, 2026-11-25)", () => {
    expect(
      onlySummer(
        "Provides mountain biking with trails, pump and slopestyle courses in SilverStar Bike Park.",
      ),
    ).toBe(true);
  });

  it("keeps words that also speak of winter", () => {
    expect(onlySummer("Hiking in summer, snowshoeing in winter.")).toBe(false);
    expect(
      onlySummer(
        "The Centennial Outdoor Rink operates when weather permits. It provides free public skating.",
      ),
    ).toBe(false);
    expect(onlySummer(undefined)).toBe(false);
  });

  it("removes the description and writes nothing in its place", () => {
    const e = inSeason({
      id: "silverstar",
      title: "SilverStar Mountain Resort",
      shortDescription: "",
      description:
        "Provides mountain biking with trails, pump and slopestyle courses.",
    } as Experience);
    expect(e.description).toBeUndefined();
    expect(e.title).toBe("SilverStar Mountain Resort");
  });
});

describe("a picture its own address calls spring or summer is not shown", () => {
  const rink =
    "https://www.vernon.ca/sites/default/files/styles/banner_image/public/images/banner/hb-spring-kal-park_1920x928.jpg?itok=qyedRnuR";

  it("reads the season off the file name", () => {
    expect(offSeasonPicture(rink)).toBe(true);
    expect(offSeasonPicture("https://x.test/summer_hike.jpg")).toBe(true);
  });

  it("leaves winter pictures and place names alone", () => {
    expect(offSeasonPicture("https://x.test/rink-winter-2025.jpg")).toBe(false);
    expect(offSeasonPicture("https://x.test/hot-springs-resort.jpg")).toBe(
      false,
    );
    expect(offSeasonPicture("https://x.test/springfield-lights.jpg")).toBe(
      false,
    );
  });

  it("gives Centennial Outdoor Rink no picture rather than the spring park", () => {
    const pictures = christmasCardPictures({
      id: "rink",
      kind: "Place",
      title: "Centennial Outdoor Rink",
      shortDescription: "",
      heroMedia: { type: "image", src: rink, alt: "" },
      presentationImage: {
        url: rink,
        relationship: "exact",
        confidence: "high",
        attribution: "Photo of Centennial Outdoor Rink, from www.vernon.ca.",
      },
    } as unknown as Experience);
    expect(pictures.map((p) => p.src)).not.toContain(rink);
  });
});
