import { describe, expect, it, vi } from "vitest";

// The Advent page returns its shell without waiting for the Christmas corpus,
// so a cold read cannot leave a visitor who tapped Advent with no response
// (QA-3eafee545839f50d).
let reads = 0;
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("../_server/corpus", () => ({
  christmasPageFinds: () => {
    reads += 1;
    return new Promise(() => {}); // a cold read that never answers
  },
}));
vi.mock("@/components/location/ExperienceLocation", () => ({
  ExperienceLocation: () => null,
}));
vi.mock("@/components/christmas/RememberTown", () => ({
  RememberTown: () => null,
}));

describe("Advent page", () => {
  it("returns its shell while the corpus read is still pending", async () => {
    const { default: Page } = await import("./page");
    const el = await Promise.race([
      Page({ searchParams: Promise.resolve({}) }),
      new Promise((r) => setTimeout(() => r("hung"), 2000)),
    ]);
    expect(el).not.toBe("hung");
    expect(reads).toBe(0);
  });
});
