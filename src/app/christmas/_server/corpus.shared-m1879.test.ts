import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **A cold instance does not ask Atlas for the whole corpus to change How far**
 * (QA-413064d86bf806d3, M1879). On production (2026-12-15, five minutes after
 * a deploy) a Coldstream customer chose "Within 10 km": the page stayed
 * dimmed past the journey robot's 15 s, the address never changed, and the
 * 30 km answer was read as the 10 km one (seven "24 km away on the main
 * list" findings). How far is not part of the shared slice's key, but a
 * request that lands on an instance where the slice's pieces are not yet
 * visible recomputes them, and that recompute read the 11 MB corpus from
 * Atlas through the instance's own memory: 10.5 s for two of six parallel
 * How far requests straight after a cold Cherryville arrival, measured.
 * Now the plain corpus (no age, no day) comes from Discovery's shared store
 * (M1878), which a cold instance stitches from the Data Cache; an age or a
 * day is still Atlas's own read.
 */
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));
// Whether a call runs inside `unstable_cache`, per async context as Next's
// work store tracks it: Next bypasses the Data Cache for one called inside
// another (`isNestedUnstableCache`).
const nest = vi.hoisted(async () => {
  const { AsyncLocalStorage } = await import("node:async_hooks");
  return new AsyncLocalStorage<boolean>();
});
vi.mock("next/cache", async () => {
  const inside = await nest;
  return {
    unstable_cache:
      (fn: (...a: unknown[]) => Promise<unknown>) =>
      (...a: unknown[]) =>
        inside.run(true, () => fn(...a)),
  };
});
const atlas = vi.fn(async (..._ask: [number?, string?]) => [] as unknown[]);
vi.mock("@/lib/data/atlas-repo", () => ({
  listDiscoveryCandidates: (age?: number, on?: string) => atlas(age, on),
  listDiscoveryDistances: async () => null,
}));
/** For each plain store read: whether it was made inside a cache. */
const nested: boolean[] = [];
const store = vi.fn(async (age?: number, on?: string) => {
  if (age === undefined && on === undefined) {
    nested.push((await nest).getStore() === true);
  }
  return age === undefined && on === undefined
    ? { candidates: [] as unknown[], via: "shared in 0.4 s" }
    : { candidates: await atlas(age, on) };
});
vi.mock("@/lib/discovery/corpus", () => ({
  discoveryPageCandidates: (age?: number, on?: string) => store(age, on),
}));

import { christmasPageFinds, christmasPool } from "./corpus";

const today = "2026-12-14";

beforeEach(() => {
  atlas.mockClear();
  store.mockClear();
  nested.length = 0;
  vi.stubEnv("VERCEL", "1");
});
afterEach(() => vi.unstubAllEnvs());

describe("the plain Christmas read on Vercel", () => {
  it("comes from the shared store, not from Atlas, for every How far", async () => {
    for (const km of [30, 10, 5]) {
      await christmasPool({ at: "coldstream", km, ages: [] });
    }
    expect(store).toHaveBeenCalledTimes(3);
    expect(store).toHaveBeenCalledWith(undefined, undefined);
    expect(atlas).not.toHaveBeenCalled();
  });

  it("still asks Atlas itself for an age or a day", async () => {
    await christmasPool({
      at: "coldstream",
      km: 10,
      ages: [4],
      from: "2026-12-20",
      to: "2026-12-20",
    });
    expect(atlas).toHaveBeenCalledWith(4, "2026-12-20");
  });

  it("says on the page how the answer was come by", async () => {
    const answer = await christmasPageFinds(
      { at: "coldstream", km: 10, ages: [] },
      today,
    );
    // Pieces filled here may include Tonight's, warmed behind the answer.
    expect(answer.read).toMatch(
      /^shared in \d+\.\d s, \d+ pieces? filled; corpus shared in 0\.4 s; slice computed \d+× in \d+\.\d s$/,
    );
    expect(atlas).not.toHaveBeenCalledWith(undefined, undefined);
  });

  it("is first asked outside the slice's own cache, where the Data Cache is read", async () => {
    await christmasPageFinds({ at: "cherryville", km: 10, ages: [] }, today);
    // Nested inside `sharedPiece`, the store's index would be bypassed and
    // a cold instance would read the corpus from Atlas (21 s locally).
    expect(nested).toContain(false);
  });
});
