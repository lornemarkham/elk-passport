import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **The Christmas slice is one fill behind a ten-minute index** (M1834's
 * pattern, from October's production read note: `direct in 35.4 s, pieces
 * from two fills`; `memory, 644 s old, refreshing` at 11–13 s). Pieces are
 * keyed by their stamp and never change, so a reader cannot stitch two
 * fills; an age's or a day's long cut is not paid in the request when an
 * earlier index of the hour stands.
 */
vi.hoisted(() => {
  process.env.CHRISTMAS_SLICE_PIECE = "2";
});
vi.mock("server-only", () => ({}));
const behind: Array<() => unknown> = [];
vi.mock("next/server", () => ({
  after: (fn: () => unknown) => void behind.push(fn),
}));
// A Data Cache that keeps what it is given, keyed by function and arguments.
const store = new Map<string, unknown>();
vi.mock("next/cache", () => ({
  unstable_cache:
    (fn: (...a: unknown[]) => Promise<unknown>, key: string[]) =>
    async (...a: unknown[]) => {
      const id = `${key.join("/")}:${JSON.stringify(a)}`;
      if (store.has(id)) return store.get(id);
      const value = await fn(...a);
      store.set(id, value);
      return value;
    },
}));
vi.mock("@/lib/data/atlas-repo", () => ({
  listDiscoveryDistances: async () => null,
}));
vi.mock("@/lib/discovery/corpus", () => ({
  discoveryPageCandidates: async () => {
    if (down) throw new Error("atlas down");
    return { candidates: [], via: "memory" };
  },
}));
let down = false;
let ids = ["a", "b", "c", "d", "e"];
const cuts = vi.fn();
vi.mock("@/domain/christmas/slice", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/domain/christmas/slice")>();
  return {
    ...actual,
    christmasSlice: () => {
      cuts();
      return ids.map((id) => ({ id }));
    },
  };
});
vi.mock("@/domain/christmas/discover", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/domain/christmas/discover")>();
  return { ...actual, findsIn: () => [] };
});
vi.mock("@/domain/experience/atlasMapper", () => ({
  candidateToExperience: (c: unknown) => c,
}));

import { christmasPageFinds } from "./corpus";

const today = "2026-12-15";
const plain = { at: "vernon", km: 30, ages: [] as number[] };
const aged = { at: "vernon", km: 30, ages: [4] };

beforeEach(() => {
  store.clear();
  behind.length = 0;
  cuts.mockClear();
  ids = ["a", "b", "c", "d", "e"];
  down = false;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
  vi.stubEnv("VERCEL", "1");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("the Christmas slice behind an index", () => {
  it("cuts once, then serves the same fill from the cache", async () => {
    const first = await christmasPageFinds(plain, today);
    expect(first.read).toMatch(/3 pieces filled/);
    const second = await christmasPageFinds(plain, today);
    expect(second.read).not.toMatch(/filled/);
    expect(second.read).not.toMatch(/slice computed/);
  });

  it("never stitches two fills: the next bucket's stamp moved, so its pieces are new", async () => {
    await christmasPageFinds(plain, today);
    ids = ["a", "b", "c", "d", "z"];
    vi.setSystemTime(new Date("2026-12-15T12:10:00Z"));
    const next = await christmasPageFinds(plain, today);
    expect(next.read).toMatch(/3 pieces filled/);
    expect(next.experiences.map((e) => e.id)).toEqual(ids);
  });

  it("an aged ask on a cold bucket takes an earlier index, and cuts this one behind the answer", async () => {
    // Tonight's and the range's warm-ups also run behind; start from a clean slate.
    await christmasPageFinds(aged, today);
    store.clear();
    behind.length = 0;
    cuts.mockClear();
    // Seed an index from five minutes ago by cutting it, then move on.
    vi.setSystemTime(new Date("2026-12-15T11:55:00Z"));
    await christmasPageFinds(aged, today);
    vi.setSystemTime(new Date("2026-12-15T12:05:00Z"));
    cuts.mockClear();
    behind.length = 0;
    const late = await christmasPageFinds(aged, today);
    expect(late.read).toMatch(/index 1 bucket back/);
    expect(late.read).not.toMatch(/slice computed/);
    expect(late.experiences.map((e) => e.id)).toEqual(ids);
    // Behind the answer, this bucket's own cut runs once.
    const runs = behind.splice(0);
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) await run();
    const again = await christmasPageFinds(aged, today);
    expect(again.read).toMatch(/^shared in [\d.]+ s$/);
  });

  it("an aged ask with no index in the hour cuts one, and says so", async () => {
    const answer = await christmasPageFinds(aged, today);
    expect(answer.read).toMatch(/filled by a cold instance/);
  });

  it("says an outage and stores nothing, then recovers when Atlas does", async () => {
    // Past the minute a settled pool is held (slicedPoolOnce).
    vi.setSystemTime(new Date("2026-12-15T13:00:00Z"));
    down = true;
    const out = await christmasPageFinds(plain, today);
    expect(out.outage).toBeDefined();
    expect(store.size).toBe(0);
    down = false;
    vi.setSystemTime(new Date("2026-12-15T13:00:10Z"));
    const back = await christmasPageFinds(plain, today);
    expect(back.outage).toBeUndefined();
    expect(back.experiences).toHaveLength(5);
  });
});
