import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data/atlas-repo", () => ({
  discoveryCandidates: () => new Promise(() => {}),
}));

import { atlasSkiAreas } from "./atlas";

describe("a hanging corpus read (M2197)", () => {
  it("stops waiting at the deadline and reads as unavailable", async () => {
    const t0 = Date.now();
    const out = await atlasSkiAreas(100);
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(out).toEqual({ status: "unavailable", areas: [] });
  });
});
