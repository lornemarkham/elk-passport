import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **A cold fill computes the slice once, not once per piece**
 * (QA-3f3372fb4d4ec023 and seven more, M1946). On production (2026-12-16) a
 * Lake Country customer chose "Within 20 km": the page stayed dimmed past
 * the journey robot's 15 s, the address never changed, and the 30 km answer
 * was read as the 20 km one (eight "23 km away on the main list" findings).
 * Every stored piece of the shared slice is its own cache entry, and filling
 * them recomputed the whole pool for each: a Lake Country arrival filled 10
 * pieces in 32 s, an overlapping How far on another instance waited 57–81 s.
 */
vi.hoisted(() => {
  // Five subjects, one per piece: five pieces to fill.
  process.env.CHRISTMAS_SLICE_PIECE = "1";
});
vi.mock("server-only", () => ({}));
// Behind the response, as on Vercel: not part of this answer.
vi.mock("next/server", () => ({ after: () => undefined }));
// Nothing stored: every piece is a miss and runs its callback.
vi.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
}));
vi.mock("@/lib/data/atlas-repo", () => ({
  listDiscoveryCandidates: async () => [],
  listDiscoveryDistances: async () => null,
}));
type Read = { candidates: unknown[]; via: string };
const store = vi.fn<(age?: number, on?: string) => Promise<Read>>(async () => ({
  candidates: [],
  via: "memory",
}));
vi.mock("@/lib/discovery/corpus", () => ({
  discoveryPageCandidates: (age?: number, on?: string) => store(age, on),
}));
vi.mock("@/domain/christmas/slice", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/domain/christmas/slice")>();
  return {
    ...actual,
    christmasSlice: () =>
      Array.from({ length: 5 }, (_, i) => ({ id: `subject-${i}` })),
  };
});
vi.mock("@/domain/christmas/discover", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/domain/christmas/discover")>();
  return { ...actual, findsIn: () => [] };
});

import type { Experience } from "@/domain/experience/types";
import { christmasPageFinds, slicedPoolOnce } from "./corpus";

const today = "2026-12-15";

beforeEach(() => {
  store.mockClear();
  vi.stubEnv("VERCEL", "1");
});
afterEach(() => vi.unstubAllEnvs());

describe("filling the shared slice for a town nothing has read", () => {
  it("computes the pool once for all five pieces", async () => {
    const answer = await christmasPageFinds(
      { at: "lake-country", km: 20, ages: [] },
      today,
    );
    // One plain read started outside the cache (M1879), one for the slice:
    // before, one more for every piece. (Tonight's warm-up reads its day.)
    const plain = store.mock.calls.filter(([age, on]) => !age && !on);
    expect(plain).toHaveLength(2);
    expect(answer.read).toMatch(/5 pieces filled/);
    expect(answer.read).toMatch(/slice computed 1×/);
  });
});

describe("a family's Apply on a cold instance (QA-01511970097ceab3, M1960)", () => {
  // On production (2026-12-16 02:38Z, three minutes after a deploy) the
  // family-budget customer's Apply (ages 4, 7, free, 2 h, this weekend) did not
  // reach the address within the robot's 15 s: the aged read and the age-less
  // read it falls back on each filled every piece, and each piece recomputed
  // the pool. Free, 2 h and ages went unapplied; the robot then scored the
  // unfiltered weekend ($79 show, 49-52 km drives).
  it("computes each of its two slices once, not once per piece", async () => {
    const answer = await christmasPageFinds(
      {
        at: "vernon",
        km: 30,
        ages: [4, 7],
        from: "2026-12-19",
        to: "2026-12-20",
      },
      today,
      { boundAge: true },
    );
    const aged = store.mock.calls.filter(([age]) => age === 4);
    const ageless = store.mock.calls.filter(([age, on]) => !age && !on);
    // Before: five of each, one per piece.
    expect(aged).toHaveLength(1);
    // The slice's one, plus the plain read started outside the cache (M1879)
    // and the weekend warm-up's (rangeKey), which share the age-less pool.
    expect(ageless.length).toBeLessThanOrEqual(3);
    // Two slices (aged and age-less), five pieces each: computed once each.
    expect(answer.read).toMatch(/10 pieces filled/);
    expect(answer.read).toMatch(/slice computed 2×/);
  });
});

describe("slicedPoolOnce", () => {
  const ask = { at: "peachland", km: 30, ages: [] as number[] };
  const slice = [] as Experience[];

  it("shares one computation between the pieces of a fill", async () => {
    const compute = vi.fn(async () => slice);
    const key = { ...ask, at: "summerland" };
    await Promise.all([1, 2, 3].map(() => slicedPoolOnce(key, compute)));
    await slicedPoolOnce(key, compute);
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it("keeps different towns, ages and days apart", async () => {
    const compute = vi.fn(async () => slice);
    await slicedPoolOnce({ ...ask, at: "oyama" }, compute);
    await slicedPoolOnce({ ...ask, at: "winfield" }, compute);
    await slicedPoolOnce({ ...ask, at: "oyama", ages: [4] }, compute);
    await slicedPoolOnce({ ...ask, at: "oyama", from: "2026-12-20" }, compute);
    expect(compute).toHaveBeenCalledTimes(4);
  });

  it("never holds a failure", async () => {
    const key = { ...ask, at: "naramata" };
    const failing = vi.fn(async () => {
      throw new Error("Atlas did not answer");
    });
    await expect(slicedPoolOnce(key, failing)).rejects.toThrow();
    const compute = vi.fn(async () => slice);
    await expect(slicedPoolOnce(key, compute)).resolves.toBe(slice);
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it("computes again once the hold is over", async () => {
    vi.useFakeTimers();
    try {
      const key = { ...ask, at: "okanagan-falls" };
      const compute = vi.fn(async () => slice);
      await slicedPoolOnce(key, compute);
      vi.setSystemTime(Date.now() + 61_000);
      await slicedPoolOnce(key, compute);
      expect(compute).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
