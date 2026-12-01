import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { townById } from "@/domain/discovery/towns";
import {
  namesTheTown,
  onSiteKm,
  onTheSite,
  withoutSpotRepeats,
} from "./onSite";

const silver = townById("silverstar")!;

// Minimal subjects: only the fields the rules read.
const subject = (
  id: string,
  title: string,
  patch: Partial<Experience> = {},
): Experience =>
  ({
    id,
    kind: "Organization",
    slug: id,
    title,
    shortDescription: "",
    ...patch,
  }) as unknown as Experience;

// Coordinates are [longitude, latitude], as Atlas states them.
const at = (lat: number, lng: number) => ({
  geography: { coordinates: [lng, lat] },
});

describe("onSiteKm", () => {
  it("holds the village to its own radius", () => {
    expect(onSiteKm(silver)).toBe(8);
  });

  it("holds a city to nothing: only towns listed here are held", () => {
    expect(onSiteKm(townById("vancouver")!)).toBeUndefined();
  });
});

describe("onTheSite", () => {
  it("counts a subject Atlas measured within the radius", () => {
    const measured = subject("a", "Trail", {
      distance: { state: "measured", km: 2, within: true },
    } as Partial<Experience>);
    expect(onTheSite(measured, silver, 8)).toBe(true);
  });

  it("drops a subject Atlas measured beyond the radius, however near its stated point", () => {
    const beyond = subject("b", "Silver Star Elementary", {
      ...at(50.267, -119.272),
      distance: { state: "measured", km: 18, within: false },
    } as Partial<Experience>);
    expect(onTheSite(beyond, silver, 8)).toBe(false);
  });

  it("places an unmeasured subject by its stated coordinates", () => {
    const near = subject("c", "Gondola", at(50.36, -119.065));
    const far = subject("d", "Gondola", at(50.267, -119.272));
    expect(onTheSite(near, silver, 8)).toBe(true);
    expect(onTheSite(far, silver, 8)).toBe(false);
  });

  it("keeps an unplaced café whose own description says it is at the village", () => {
    const cafe = subject("e", "Tube Town Café", {
      description:
        "A café at Silver Star offering comfort food and hot drinks.",
    } as Partial<Experience>);
    expect(onTheSite(cafe, silver, 8)).toBe(true);
  });

  it("never puts an unplaced subject on the mountain from silence alone", () => {
    const unknown = subject("f", "Vernon Brewery", {
      description: "A brewery in Vernon.",
    } as Partial<Experience>);
    expect(onTheSite(unknown, silver, 8)).toBe(false);
  });
});

describe("namesTheTown", () => {
  it("reads SilverStar and Silver Star as the same place", () => {
    expect(namesTheTown(subject("g", "d'argento at SilverStar"), silver)).toBe(
      true,
    );
    expect(namesTheTown(subject("h", "Silver Star Resort"), silver)).toBe(true);
  });
});

describe("withoutSpotRepeats", () => {
  it("shows one record for three names of one resort on the same spot", () => {
    const pool = [
      subject("r1", "Silver Star Resort", at(50.3584, -119.0644)),
      subject("r2", "Silver Star Mountain Resort", at(50.3585, -119.0645)),
      subject("r3", "SilverStar Ski Resort", at(50.3583, -119.0643)),
    ];
    expect(withoutSpotRepeats(pool).map((e) => e.id)).toEqual(["r1"]);
  });

  it("keeps a different trail a kilometre away even with a shared name word", () => {
    const pool = [
      subject("t1", "Silver Star Resort", at(50.3584, -119.0644)),
      subject("t2", "Silver Star Foothills", at(50.3684, -119.0644)),
    ];
    expect(withoutSpotRepeats(pool).map((e) => e.id)).toEqual(["t1", "t2"]);
  });

  it("treats an unplaced record with the same name as the same thing", () => {
    const pool = [
      subject("l1", "Silver Star Annual Light Up", at(50.3597, -119.058)),
      subject("l2", "SilverStar Annual Light Up"),
    ];
    expect(withoutSpotRepeats(pool).map((e) => e.id)).toEqual(["l1"]);
  });
});
