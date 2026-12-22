import { describe, expect, it } from "vitest";
import { metadata } from "./page";

/**
 * A crew texts this link, so the preview must name the page and say what it
 * is — an independent guide, not the resort — with no photograph attached.
 */
describe("SilverStar page preview", () => {
  it("gives a text preview a phone can draw from the link", () => {
    const og = metadata.openGraph as {
      title?: string;
      description?: string;
      images?: unknown;
    };
    expect(og.title).toBe(metadata.title);
    expect(og.description).toBe(metadata.description);
    expect(og.description).toMatch(/independent guide/i);
    expect(og.images).toBeUndefined();
  });
});
