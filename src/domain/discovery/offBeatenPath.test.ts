import { describe, expect, it } from "vitest";
import {
  atlasCards,
  chooseOffBeaten,
  featuredCards,
  insiderCards,
  type OffBeatenCardModel,
} from "./offBeatenPath";
import { AVAWARE } from "@/domain/featured/offbeaten/avaware";
import { SEED } from "@/domain/insiders/seed";
import { publicView, type Listing } from "@/domain/insiders/model";
import type { Experience } from "@/domain/experience/types";

const TODAY = "2026-12-16";
const NOW = new Date("2026-12-16T20:00:00Z");
const photo = {
  url: "https://x.test/p.jpg",
  alt: "A rink",
  credit: "Photo: X",
};
const seed = (id: string): Listing => SEED.find((l) => l.id === id)!;
const view = (l: Listing) => publicView(l, NOW);

const event = (over: Partial<Experience> = {}): Experience =>
  ({
    id: "e1",
    kind: "Event",
    slug: "e1",
    title: "Winter Market",
    shortDescription: "Stalls.",
    startTime: "2026-12-20T18:00:00Z",
    timePrecision: "minute",
    heroMedia: { type: "image", src: "https://x.test/e.jpg", alt: "stalls" },
    venue: { name: "Hall", locality: "Vernon", basis: "stated-venue" },
    geography: {
      state: "observed",
      locality: "Vernon",
      area: { name: "Okanagan" },
    },
    availability: undefined,
    ...over,
  }) as unknown as Experience;

describe("expired content never reaches the section", () => {
  it("drops The Night Pig: last held 2026-10-10, no new date", () => {
    const night = seed("night-pig");
    expect(view(night).when.state).toBe("past");
    expect(insiderCards([view({ ...night, photo })], [])).toEqual([]);
  });

  it("brings it back once a new date is confirmed", () => {
    const night = {
      ...seed("night-pig"),
      photo,
      dates: {
        starts: "2027-10-09",
        source: "https://www.moto-tally.com/BCORCS/Results.aspx",
        verifiedAt: "2026-12-20",
      },
    };
    const cards = insiderCards([publicView(night, NOW)], []);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.when).toContain("2027");
  });

  it("keeps a recurring club while its season runs, drops it after", () => {
    const club = { ...seed("vernon-badminton-club"), photo };
    expect(insiderCards([publicView(club, NOW)], [])).toHaveLength(1);
    expect(
      insiderCards([publicView(club, new Date("2027-05-01T20:00:00Z"))], []),
    ).toEqual([]);
  });

  it("does not repeat an event a shelf on the page already shows", () => {
    expect(
      atlasCards([event()], {
        today: TODAY,
        home: "Okanagan",
        exclude: new Set(["e1"]),
      }),
    ).toEqual([]);
  });

  it("drops a past Atlas event and one with no date", () => {
    const past = event({ id: "p", startTime: "2026-10-10T18:00:00Z" });
    const undated = event({ id: "u", startTime: undefined });
    expect(
      atlasCards([past, undated], { today: TODAY, home: "Okanagan" }),
    ).toEqual([]);
  });

  it("drops an Avaware course already run", () => {
    expect(featuredCards([AVAWARE], "2028-01-01")).toEqual([]);
  });
});

describe("photography", () => {
  it("never features a listing without a photograph", () => {
    expect(insiderCards([view(seed("vernon-badminton-club"))], [])).toEqual([]);
  });
  it("refuses stand-in, venue and organizer pictures on an event", () => {
    for (const relationship of ["representative", "category", "venue"]) {
      const e = event({
        heroMedia: undefined,
        presentationImage: {
          url: "https://x.test/s.jpg",
          relationship,
          depictsEntity: false,
          confidence: "high",
        } as never,
      });
      expect(atlasCards([e], { today: TODAY, home: "Okanagan" })).toEqual([]);
    }
  });
  it("accepts the thing's own picture", () => {
    const cards = atlasCards([event()], { today: TODAY, home: "Okanagan" });
    expect(cards).toHaveLength(1);
    expect(cards[0]!.where).toContain("Vernon");
    expect(cards[0]!.image.src).toBe("https://x.test/e.jpg");
  });
  it("keeps Avaware, which has approved photographs and a coming course", () => {
    const cards = featuredCards([AVAWARE], TODAY);
    expect(cards).toHaveLength(1);
    expect(cards[0]!.image.src).toContain("/off-the-beaten-path/avaware/");
    expect(cards[0]!.where).toBeTruthy();
  });
});

describe("rotation and dominance", () => {
  const card = (key: string, group = key): OffBeatenCardModel => ({
    key,
    href: `/${key}`,
    title: key,
    label: "Event",
    image: { src: "/x.jpg", alt: "" },
    when: "Sat",
    where: "Vernon",
    group,
  });
  const pool = ["a", "b", "c", "d", "e", "f", "g", "h"].map((k) => card(k));

  it("is stable within a day and changes across days", () => {
    const one = chooseOffBeaten(pool, "2026-12-16", 3).map((c) => c.key);
    expect(chooseOffBeaten(pool, "2026-12-16", 3).map((c) => c.key)).toEqual(
      one,
    );
    const seen = new Set<string>();
    for (let d = 1; d <= 14; d++)
      seen.add(
        chooseOffBeaten(pool, `2026-12-${String(d).padStart(2, "0")}`, 3)
          .map((c) => c.key)
          .join(),
      );
    expect(seen.size).toBeGreaterThan(4);
  });

  it("no business holds a slot for good: a featured card is rotated out some days", () => {
    const withFeatured = [card("featured:avaware"), ...pool];
    let shown = 0;
    for (let d = 1; d <= 28; d++) {
      const day = `2026-12-${String(d).padStart(2, "0")}`;
      if (
        chooseOffBeaten(withFeatured, day, 3).some(
          (c) => c.key === "featured:avaware",
        )
      )
        shown++;
    }
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(28);
  });

  it("one card per business", () => {
    const same = [card("a", "g"), card("b", "g"), card("c", "g")];
    expect(chooseOffBeaten(same, TODAY, 3)).toHaveLength(1);
  });
});
