import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/data/atlasAuth", () => ({
  ATLAS_BASE_URL: "http://atlas.test",
  atlasAuthHeaders: () => ({}),
}));

import { atlasMountain, withDeadline } from "./mountain";

afterEach(() => vi.unstubAllGlobals());

describe("a hanging Atlas read", () => {
  it("does not hold the page past the deadline, and reads as a fault", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const t0 = Date.now();
    const m = await atlasMountain("silverstar", 150);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(m).toMatchObject({
      route: "fault",
      today: null,
      village: null,
      directory: null,
    });
  });

  it("withDeadline returns the fallback for work that never settles", async () => {
    await expect(
      withDeadline(new Promise<string>(() => {}), 50, () => "late"),
    ).resolves.toBe("late");
    await expect(
      withDeadline(Promise.resolve("ok"), 50, () => "late"),
    ).resolves.toBe("ok");
  });
});
