import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import type { CandidateGeography } from "@/lib/data/types";
import {
  composeTownPage,
  isInTown,
  MIN_TOWN_SUBJECTS,
  nearbyTowns,
  opening,
  townForPage,
  townHref,
  townIsIndexable,
} from "./townPage";
import { TOWN_EDITORIAL } from "./editorial";
import { townById } from "@/domain/discovery/towns";

let made = 0;
const LONG =
  "A real description of a real place, long enough to say something a map cannot, " +
  "with what is there, when to go and who it suits. It goes on a little further.";

const make = (
  over: Partial<Experience> & { locality?: string; state?: string } = {},
): Experience => {
  const { locality = "Vernon", state = "observed", ...rest } = over;
  return {
    id: `x${(made += 1)}`,
    kind: "Place",
    slug: "s",
    title: `Thing ${made}`,
    shortDescription: "",
    description: LONG,
    subtype: "park",
    detailReady: true,
    moods: [],
    activities: [],
    seasons: [],
    timeOfDay: [],
    weather: [],
    companions: [],
    energyLevel: 1,
    priceLevel: 0,
    duration: { minMinutes: 0, maxMinutes: 0 },
    regionIds: [],
    familyFriendly: false,
    petFriendly: false,
    requiresReservation: false,
    geography: { state, locality } as CandidateGeography,
    ...rest,
  } as Experience;
};

const VERNON = townForPage("vernon")!;
const editorial = TOWN_EDITORIAL.vernon!;

/** A Vernon with `n` things spread over four kinds of day. */
const vernon = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    make({ subtype: ["park", "farm", "museum", "restaurant"][i % 4]! }),
  );

describe("which town a thing is in is Atlas's answer", () => {
  it("reads Atlas's locality, observed or derived, not a radius", () => {
    expect(isInTown(make(), VERNON)).toBe(true);
    expect(isInTown(make({ state: "derived" }), VERNON)).toBe(true);
    expect(isInTown(make({ locality: "VERNON" }), VERNON)).toBe(true);
    expect(isInTown(make({ locality: "Coldstream" }), VERNON)).toBe(false);
  });

  it("places nothing Atlas is unsure of", () => {
    expect(isInTown(make({ state: "conflicting" }), VERNON)).toBe(false);
    expect(isInTown(make({ state: "unknown" }), VERNON)).toBe(false);
  });

  it("matches the village by Atlas's own name for it", () => {
    const silver = townById("silverstar")!;
    expect(isInTown(make({ locality: "Silver Star Mountain" }), silver)).toBe(
      true,
    );
  });
});

describe("a town page lists only what has something to say", () => {
  it("leaves out thin, dated and bed-shaped things", () => {
    const page = composeTownPage(VERNON, [
      make({ title: "Kept" }),
      make({ title: "Thin", description: "Short." }),
      make({ title: "Event", kind: "Event" }),
      make({ title: "Motel", subtype: "motel" }),
      make({ title: "Elsewhere", locality: "Kelowna" }),
    ]);
    const names = page.shelves.flatMap((s) => s.subjects.map((x) => x.name));
    expect(names).toEqual(["Kept"]);
  });

  it("shows one thing once, and pictured things first on a shelf", () => {
    const plain = make({ title: "Plain" });
    const pictured = make({
      title: "Pictured",
      heroMedia: { type: "image", src: "https://x/p.jpg" },
    });
    const page = composeTownPage(VERNON, [plain, pictured, plain]);
    expect(page.shelves[0]!.subjects.map((s) => s.name)).toEqual([
      "Pictured",
      "Plain",
    ]);
    expect(page.count).toBe(2);
  });

  it("shows a record Atlas holds twice under one name once, pictured first", () => {
    const page = composeTownPage(VERNON, [
      make({ title: "Big Chief Park" }),
      make({
        title: "The Big Chief Park",
        heroMedia: { type: "image", src: "https://x/b.jpg" },
      }),
    ]);
    expect(page.count).toBe(1);
    expect(page.shelves[0]!.subjects[0]!.name).toBe("The Big Chief Park");
  });

  it("leaves out an RV park, which is a bed", () => {
    const rv = [
      make({ subtype: "RV park" }),
      make({ title: "The Big Chief RV Park", subtype: "park" }),
    ];
    expect(composeTownPage(VERNON, rv).count).toBe(0);
  });

  it("links each thing to its own page", () => {
    const page = composeTownPage(VERNON, [
      make({ id: "p1" }),
      make({ id: "o1", kind: "Organization" }),
    ]);
    const hrefs = page.shelves.flatMap((s) => s.subjects.map((x) => x.href));
    expect(hrefs).toEqual(["/places/p1", "/passport/o1"]);
  });
});

describe("a town page earns a search index entry", () => {
  it("needs enough things, enough kinds of day, and a sourced lead", () => {
    expect(composeTownPage(VERNON, vernon(MIN_TOWN_SUBJECTS)).indexable).toBe(
      true,
    );
    expect(
      composeTownPage(VERNON, vernon(MIN_TOWN_SUBJECTS - 1)).indexable,
    ).toBe(false);
  });

  it("is never indexed on a list alone: no written lead, no index", () => {
    const page = composeTownPage(VERNON, vernon(40), null);
    expect(page.count).toBe(40);
    expect(page.indexable).toBe(false);
  });

  it("is not indexed when everything is one kind of thing", () => {
    const parks = Array.from({ length: 30 }, () => make({ subtype: "park" }));
    expect(composeTownPage(VERNON, parks).indexable).toBe(false);
  });

  it("does not count a lead without sources", () => {
    expect(
      townIsIndexable({
        editorial: { lead: editorial.lead, sources: [] },
        shelves: composeTownPage(VERNON, vernon(20)).shelves,
        count: 20,
      }),
    ).toBe(false);
  });
});

describe("towns", () => {
  it("has no page where a richer one already exists", () => {
    expect(townForPage("silverstar")).toBeUndefined();
    expect(townHref(townById("silverstar")!)).toBe("/snow/silverstar/explore");
    expect(townForPage("gastown")).toBeUndefined();
    expect(townForPage("nowhere")).toBeUndefined();
  });

  it("offers the North Okanagan around Vernon, nearest first", () => {
    const ids = nearbyTowns(VERNON).map((t) => t.id);
    expect(ids[0]).toBe("coldstream");
    expect(ids).toEqual(
      expect.arrayContaining(["armstrong", "lumby", "silverstar"]),
    );
    expect(ids).not.toContain("vancouver");
  });

  it("every editorial entry is a real town with a dated, linked source", () => {
    for (const [id, entry] of Object.entries(TOWN_EDITORIAL)) {
      expect(townForPage(id)).toBeDefined();
      expect(entry.sources.length).toBeGreaterThan(0);
      for (const source of entry.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(source.read).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});

describe("opening", () => {
  it("keeps whole sentences under the limit", () => {
    const text = "One sentence here. Two sentence here. Three is longer still.";
    expect(opening(text, 40)).toBe("One sentence here. Two sentence here.");
    expect(opening("short")).toBe("short");
  });
});
