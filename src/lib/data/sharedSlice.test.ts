import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **A fill's Data Cache writes are held open until they land** (M2039).
 * Next queues each `unstable_cache` write on the request's work store and
 * awaits the queue at the shell and at the end of `after()`, not in
 * between, so a fill streamed behind `loading.tsx` queued writes nobody
 * held. These tests stand in for that store: the fill's `after()` must not
 * finish before every queued write has settled.
 */
vi.mock("server-only", () => ({}));

const kept: Promise<unknown>[] = [];
vi.mock("next/server", () => ({
  after: (fn: () => unknown) => void kept.push(Promise.resolve(fn())),
}));

/** The request's work store, as `unstable_cache` leaves it. */
let workStore:
  { pendingRevalidates?: Record<string, Promise<unknown>> } | undefined;
vi.mock("next/dist/server/app-render/work-async-storage.external", () => ({
  workAsyncStorage: { getStore: () => workStore },
}));

/** Each write is queued on the store, unawaited, exactly as Next does it. */
const data = new Map<string, unknown>();
let landWrites: () => void = () => undefined;
vi.mock("next/cache", () => ({
  unstable_cache:
    (fn: (...args: unknown[]) => Promise<unknown>, keyParts: string[]) =>
    async (...args: unknown[]) => {
      const key = JSON.stringify([keyParts, args]);
      if (data.has(key)) return data.get(key);
      const value = await fn(...args);
      const write = new Promise<void>((resolve) => {
        const previous = landWrites;
        landWrites = () => {
          previous();
          data.set(key, value);
          resolve();
        };
      });
      if (workStore) {
        workStore.pendingRevalidates ??= {};
        workStore.pendingRevalidates[key] = write;
      }
      return value;
    },
}));

const atlas = vi.fn();
vi.mock("@/lib/data/atlas-repo", () => ({
  discoveryCandidates: () => atlas(),
  holdsDiscoveryCandidates: () => true,
}));

const subject = (id: string) => ({
  id,
  kind: "Place",
  name: id,
  aliases: [],
  description: "",
  mediaCount: 0,
  containsCount: 0,
  regionIds: [],
});

async function load() {
  vi.resetModules();
  const { sharedSlice } = await import("./sharedSlice");
  return sharedSlice({
    keys: { index: "test-index", piece: "test-piece" },
    slice: (c) => c,
    piece: 2,
    label: "test",
  });
}

beforeEach(() => {
  vi.stubEnv("VERCEL", "1");
  kept.length = 0;
  data.clear();
  landWrites = () => undefined;
  workStore = { pendingRevalidates: {} };
  atlas.mockResolvedValue({
    candidates: ["a", "b", "c"].map((id) => subject(id)),
  });
});
afterEach(() => vi.unstubAllEnvs());

describe("sharedSlice holds its writes open (M2039)", () => {
  it("does not let the fill's after() finish before every queued write lands", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const store = await load();
    const read = await store.read();
    expect(read.candidates.map((c) => c.id)).toEqual(["a", "b", "c"]);
    // One index and two pieces queued, none landed yet.
    expect(Object.keys(workStore!.pendingRevalidates!)).toHaveLength(3);
    expect(kept).toHaveLength(1);
    let done = false;
    void kept[0].then(() => (done = true));
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(done).toBe(false);
    expect(data.size).toBe(0);
    landWrites();
    await kept[0];
    expect(done).toBe(true);
    expect(data.size).toBe(3);
    expect(log).toHaveBeenCalledWith(
      expect.stringMatching(
        /^\[test\] held 3 cache writes open behind the answer, \d+\.\d s$/,
      ),
    );
    log.mockRestore();
  });

  it("finishes at once, and says nothing, outside a request's store", async () => {
    workStore = undefined;
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const { writesQueued } = await import("./sharedSlice");
    expect(await writesQueued()).toBe(0);
    const store = await load();
    await store.read();
    await kept[0];
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it("is not held up by a write that failed", async () => {
    workStore = {
      pendingRevalidates: { lost: Promise.reject(new Error("write failed")) },
    };
    const { writesQueued } = await import("./sharedSlice");
    expect(await writesQueued()).toBe(1);
  });
});

describe("missingNote", () => {
  it("says runs of buckets that missed the same way once", async () => {
    const { missingNote } = await import("./sharedSlice");
    expect(
      missingNote([
        { back: 0, what: "5/37 pieces (3 7 9 20 31) of 1a2b3c4" },
        { back: 1, what: "no index" },
        { back: 2, what: "no index" },
        { back: 3, what: "1/37 pieces (4) of 9f9f9f9" },
        { back: 4, what: "no index" },
      ]),
    ).toBe(
      "b0 5/37 pieces (3 7 9 20 31) of 1a2b3c4; b1–b2 no index; b3 1/37 pieces (4) of 9f9f9f9; b4 no index",
    );
  });
});
