import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **Christmas holds its Data Cache writes open until they land** (M2069,
 * October's M2039). The page streams its answer behind `Suspense`, so the
 * index and pieces a fill writes are queued after the shell went out, where
 * Next 16 hands nothing to `waitUntil`. A frozen instance lost them, and the
 * next cold instance read Atlas again. Every read behind the answer, and the
 * answer's own fill, now waits for the request's queued writes.
 */
vi.hoisted(() => {
  process.env.CHRISTMAS_SLICE_PIECE = "2";
});
vi.mock("server-only", () => ({}));
const behind: Array<() => Promise<unknown>> = [];
vi.mock("next/server", () => ({
  after: (fn: () => Promise<unknown>) => void behind.push(fn),
}));
let workStore:
  { pendingRevalidates?: Record<string, Promise<void>> } | undefined;
vi.mock("next/dist/server/app-render/work-async-storage.external", () => ({
  workAsyncStorage: { getStore: () => workStore },
}));
// A Data Cache whose writes land only when the test says so.
const data = new Map<string, unknown>();
let land: Array<() => void> = [];
vi.mock("next/cache", () => ({
  unstable_cache:
    (fn: (...a: unknown[]) => Promise<unknown>, key: string[]) =>
    async (...a: unknown[]) => {
      const id = `${key.join("/")}:${JSON.stringify(a)}`;
      if (data.has(id)) return data.get(id);
      const value = await fn(...a);
      const write = new Promise<void>((resolve) =>
        land.push(() => {
          data.set(id, value);
          resolve();
        }),
      );
      if (workStore) {
        workStore.pendingRevalidates ??= {};
        workStore.pendingRevalidates[id] = write;
      }
      return value;
    },
}));
vi.mock("@/lib/data/atlas-repo", () => ({
  listDiscoveryDistances: async () => null,
}));
vi.mock("@/lib/discovery/corpus", () => ({
  discoveryPageCandidates: async () => ({ candidates: [], via: "memory" }),
}));
vi.mock("@/domain/christmas/slice", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/domain/christmas/slice")>();
  return {
    ...actual,
    christmasSlice: () => ["a", "b", "c"].map((id) => ({ id })),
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

const plain = { at: "vernon", km: 30, ages: [] as number[] };

beforeEach(() => {
  data.clear();
  land = [];
  behind.length = 0;
  workStore = { pendingRevalidates: {} };
  vi.stubEnv("VERCEL", "1");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the Christmas slice's cache writes", () => {
  it("are held open behind the answer until every one has landed", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const answer = await christmasPageFinds(plain, "2026-12-18");
    expect(answer.read).toMatch(/2 pieces filled/);
    // The index and two pieces queued, none landed: the answer did not wait.
    expect(Object.keys(workStore!.pendingRevalidates!)).toHaveLength(3);
    expect(data.size).toBe(0);
    expect(behind.length).toBeGreaterThan(0);
    const held = Promise.all(behind.map((run) => run()));
    let done = false;
    void held.then(() => (done = true));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(done).toBe(false);
    for (const write of land) write();
    await held;
    expect(done).toBe(true);
    expect(data.size).toBeGreaterThanOrEqual(3);
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\[christmas\] held \d+ cache writes open behind the answer, \d+\.\d s$/,
      ),
    );
    log.mockRestore();
  });

  it("let go at once outside a request's store", async () => {
    workStore = undefined;
    await christmasPageFinds(plain, "2026-12-18");
    for (const write of land) write();
    await Promise.all(behind.map((run) => run()));
    expect(behind.length).toBeGreaterThan(0);
  });
});
