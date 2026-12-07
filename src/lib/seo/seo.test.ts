import { describe, expect, it } from "vitest";
import { attributedPath, readAttribution } from "./attribution";
import { MIN_DESCRIPTION_CHARS, placeIsIndexable } from "./indexable";
import { siteUrl } from "./site";

const long = "x".repeat(MIN_DESCRIPTION_CHARS);

describe("placeIsIndexable", () => {
  it("refuses a name and a pin", () => {
    expect(placeIsIndexable({ name: "Spot", description: "" })).toBe(false);
  });
  it("refuses a long description with nothing else to act on", () => {
    expect(placeIsIndexable({ name: "Spot", description: long })).toBe(false);
  });
  it("refuses a fact with a thin description", () => {
    expect(
      placeIsIndexable({ name: "Spot", description: "Nice.", hours: "9-5" }),
    ).toBe(false);
  });
  it("accepts a real description plus one real fact", () => {
    expect(
      placeIsIndexable({ name: "Spot", description: long, address: "1 Main" }),
    ).toBe(true);
  });
  it("does not count a single key fact", () => {
    expect(
      placeIsIndexable({
        name: "Spot",
        description: long,
        keyFacts: [{ label: "a", value: "b" }],
      }),
    ).toBe(false);
  });
});

describe("readAttribution", () => {
  it("reads a partner slug and a channel", () => {
    expect(readAttribution("?src=Acme-Tours&via=QR&age=5")).toEqual({
      src: "acme-tours",
      via: "qr",
    });
  });
  it("defaults an unknown channel to link", () => {
    expect(readAttribution("src=acme&via=carrier-pigeon")?.via).toBe("link");
  });
  it("drops anything that is not a slug", () => {
    expect(readAttribution("src=jo@example.com")).toBeNull();
    expect(readAttribution("src=a")).toBeNull();
    expect(readAttribution("src=has space")).toBeNull();
    expect(readAttribution("")).toBeNull();
  });
});

describe("attributedPath", () => {
  it("adds the labels and keeps the rest of the query", () => {
    expect(attributedPath("/christmas?at=vernon", "acme", "qr")).toBe(
      "/christmas?at=vernon&src=acme&via=qr",
    );
  });
  it("refuses a bad slug rather than printing it on a card", () => {
    expect(() => attributedPath("/", "Jo Smith")).toThrow();
  });
});

describe("siteUrl", () => {
  it("is absolute and never carries a query or fragment", () => {
    expect(siteUrl("/places/1?back=/x#y")).toMatch(
      /^https?:\/\/[^/]+\/places\/1$/,
    );
  });
});

import { placeJsonLd } from "./jsonLd";

describe("placeJsonLd", () => {
  it("states only what Atlas holds, with lat/lng the right way round", () => {
    const ld = placeJsonLd({
      kind: "Place",
      id: "p1",
      name: "Lake",
      aliases: [],
      placeType: "park",
      description: "A lake.",
      geometry: { type: "Point", coordinates: [-119.3, 50.2] },
    });
    expect(ld.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: 50.2,
      longitude: -119.3,
    });
    expect(ld).not.toHaveProperty("image");
    expect(ld).not.toHaveProperty("address");
  });
});
