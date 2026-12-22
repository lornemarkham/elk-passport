import { describe, expect, it, vi } from "vitest";

// The village guide reads the mountain and the corpus at once, and the page
// streams its shell without waiting for either (QA-0145ea3e2a53af7b).
const order: string[] = [];
let releaseMountain: (v: null) => void = () => {};

vi.mock("../../_server/mountain", () => ({
  PAGE_DEADLINE_MS: 2500,
  withDeadline: <T>(w: Promise<T>) => w,
  atlasMountain: () => {
    order.push("mountain:start");
    return new Promise<null>((r) => (releaseMountain = r));
  },
}));
vi.mock("@/lib/discovery/corpus", () => ({
  discoveryPool: () => {
    order.push("pool:start");
    return Promise.resolve({ candidates: [], outage: false });
  },
}));
vi.mock("../../_server/village", () => ({
  villageData: vi.fn(async () => ({ status: "connected" })),
}));
vi.mock("@/components/snow/kit", () => ({
  SnowPage: () => null,
  SoftLink: () => null,
}));
vi.mock("@/components/silverstar/Explorer", () => ({ Explorer: () => null }));

describe("SilverStar explore page", () => {
  it("returns its shell without reading the village", async () => {
    order.length = 0;
    const { default: Page } = await import("./page");
    const el = await Page({ searchParams: Promise.resolve({}) });
    expect(el).toBeTruthy();
    expect(order).toEqual([]);
  });

  it("starts the corpus read while the mountain read is still pending", async () => {
    order.length = 0;
    const { VillageGuide } = await import("./VillageGuide");
    const done = VillageGuide();
    await new Promise((r) => setTimeout(r, 10));
    expect(order).toEqual(["mountain:start", "pool:start"]);
    releaseMountain(null);
    await done;
  });
});
