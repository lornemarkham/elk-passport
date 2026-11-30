import { describe, expect, it } from "vitest";
import { candidateToExperience } from "./atlasMapper";
import type { DiscoveryCandidate } from "@/lib/data/types";

const candidate = (extra: Partial<DiscoveryCandidate>): DiscoveryCandidate =>
  ({
    id: "x",
    kind: "Organization",
    name: "Some Brewery",
    description: "A description long enough to be real.",
    mediaCount: 0,
    containsCount: 0,
    regionIds: [],
    ...extra,
  }) as DiscoveryCandidate;

describe("Atlas's presentationImage (ADR 106)", () => {
  it("is carried through with its relationship and credit, URL unescaped", () => {
    const e = candidateToExperience(
      candidate({
        presentationImage: {
          url: "https://x.test/a.jpg?a=1&amp;b=2",
          relationship: "category",
          depictsEntity: false,
          confidence: "low",
          source: { host: "x.test", evidence: "licensed:CC0" },
          attribution:
            "Illustrative brewery photo. Not a photo of Some Brewery.",
          license: { name: "CC0", author: "A" },
        },
      }),
    );
    expect(e.presentationImage?.url).toBe("https://x.test/a.jpg?a=1&b=2");
    expect(e.presentationImage?.relationship).toBe("category");
    expect(e.presentationImage?.license?.author).toBe("A");
  });

  it("never becomes heroMedia: the strict lead stays the strict lead", () => {
    const e = candidateToExperience(
      candidate({
        presentationImage: {
          url: "https://x.test/a.jpg",
          relationship: "venue",
          depictsEntity: false,
          confidence: "high",
          source: { host: "x.test", evidence: "curator" },
          attribution: "x",
        },
      }),
    );
    expect(e.heroMedia).toBeUndefined();
  });
});

describe("a picture's address is asked for over HTTPS", () => {
  it("upgrades an http hero and presentation image, and leaves https alone", () => {
    const e = candidateToExperience(
      candidate({
        heroUrl: "http://res.cloudinary.com/simpleview/image/upload/v1/a.jpg",
        presentationImage: {
          url: "http://x.test/b.jpg?a=1&amp;b=2",
          relationship: "subject",
          depictsEntity: true,
          confidence: "high",
          source: { host: "x.test", evidence: "licensed:CC0" },
          attribution: "Some Brewery.",
          license: { name: "CC0", author: "A" },
        },
      }),
    );
    expect(e.heroMedia?.src).toBe(
      "https://res.cloudinary.com/simpleview/image/upload/v1/a.jpg",
    );
    expect(e.presentationImage?.url).toBe("https://x.test/b.jpg?a=1&b=2");
    const already = candidateToExperience(
      candidate({ heroUrl: "https://x.test/c.jpg" }),
    );
    expect(already.heroMedia?.src).toBe("https://x.test/c.jpg");
  });
});
