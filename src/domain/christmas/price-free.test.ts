import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { priceOf } from "./discover";

const withPrice = (value: string, label = "Price"): Experience =>
  ({
    knowledge: { practical: [{ label, value }] },
  }) as unknown as Experience;

describe("priceOf: free means stated free (QA-79f8febcda70d46e)", () => {
  it("a price that says 'Not listed' with a ticket discount is not free", () => {
    const p = priceOf(
      withPrice("Not listed (first 100 early-bird tickets $10 off)"),
    );
    expect(p.free).toBe(false);
    expect(p.price).toContain("early-bird");
  });
  it("a plainly stated free price is free", () => {
    expect(priceOf(withPrice("Free")).free).toBe(true);
  });
});
