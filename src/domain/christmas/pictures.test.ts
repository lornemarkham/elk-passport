import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { christmasCardPictures, pictureCredit } from "./pictures";

const base = {
  url: "https://example.org/p.jpg",
  depictsEntity: true,
  confidence: "high",
  attribution: "Photo of X.",
} as const;

const withImage = (image: object): Experience =>
  ({
    id: "x",
    kind: "Event",
    title: "X",
    presentationImage: { ...base, ...image },
  }) as unknown as Experience;

describe("ADR 126 picture credit", () => {
  it("labels a generic illustration, with author and licence", () => {
    const [p] = christmasCardPictures(
      withImage({
        relationship: "category",
        imageClass: "placeholder",
        rights: "licensed",
        license: { name: "CC BY-SA 4.0", author: "Someone" },
      }),
    );
    expect(p?.label).toBe("Illustration · Someone, CC BY-SA 4.0");
  });

  it("still says illustration when Atlas gave no licence", () => {
    expect(
      pictureCredit({
        ...base,
        relationship: "category",
        imageClass: "placeholder",
      } as never).label,
    ).toBe("Illustration");
  });

  it("credits an organizer's poster shown with permission", () => {
    const [p] = christmasCardPictures(
      withImage({
        relationship: "exact",
        imageClass: "verified-photo",
        rights: "licensed",
        license: {
          name: "Organizer's own event image (owner policy 2026-11-28)",
          author: "Okanagan Science Centre",
        },
      }),
    );
    expect(p?.label).toBeUndefined();
    expect(p?.credit).toBe(
      "Official poster · Okanagan Science Centre · shown with permission",
    );
  });

  it("credits a licensed photograph with its author and licence", () => {
    expect(
      pictureCredit({
        ...base,
        relationship: "exact",
        rights: "licensed",
        license: { name: "CC0", author: "Wilfredor" },
      } as never).credit,
    ).toBe("Photo: Wilfredor, CC0");
  });

  it("prints nothing for a picture whose rights are not stated", () => {
    const [p] = christmasCardPictures(
      withImage({ relationship: "exact", rights: "not-stated" }),
    );
    expect(p?.credit).toBeUndefined();
    expect(p?.label).toBeUndefined();
  });

  it("returns no picture for an event with none", () => {
    expect(
      christmasCardPictures({ id: "y", title: "Y" } as unknown as Experience),
    ).toEqual([]);
  });
});
