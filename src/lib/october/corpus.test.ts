import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **October's front door reads the shared slice on Vercel** (M1830): pieces
 * stitched from one fill, an outage never stored, a second instance of the
 * same request answered from this instance's memory, and every failure of
 * the shared slice falling back to the direct read the door made before.
 */
vi.mock("server-only", () => ({}));
const after = vi.fn((fn: () => unknown) => void fn());
vi.mock("next/server", () => ({ after: (fn: () => unknown) => after(fn) }));

/** A stand-in Data Cache: one entry per key, computed once, seedable. */
const store = new Map<string, unknown>();
const cacheReads = vi.fn();
vi.mock("next/cache", () => ({
  unstable_cache:
    (fn: (...args: unknown[]) => Promise<unknown>, keyParts: string[]) =>
    async (...args: unknown[]) => {
      const key = JSON.stringify([keyParts, args]);
      cacheReads(key);
      if (!store.has(key)) store.set(key, await fn(...args));
      return store.get(key);
    },
}));

const atlas = vi.fn();
vi.mock("@/lib/data/atlas-repo", () => ({
  discoveryCandidates: () => atlas(),
}));

const event = (id: string, venue?: string) => ({
  id,
  kind: "Event",
  name: id,
  aliases: [],
  description: "",
  mediaCount: 0,
  containsCount: 0,
  regionIds: [],
  startTime: "2026-10-10T19:00:00Z",
  timePrecision: "minute",
  ...(venue ? { location: { placeId: venue, basis: "happens-at" } } : {}),
});
const place = (id: string) => ({
  id,
  kind: "Place",
  name: id,
  aliases: [],
  description: "",
  mediaCount: 0,
  containsCount: 0,
  regionIds: [],
});
/** Three dated, one venue, two the door never reads. */
const corpus = [
  place("shop"),
  event("a", "hall"),
  place("hall"),
  event("b"),
  place("park"),
  event("c"),
];
const sliceIds = ["a", "hall", "b", "c"];

async function load() {
  vi.resetModules();
  return import("./corpus");
}

beforeEach(() => {
  store.clear();
  cacheReads.mockClear();
  after.mockClear();
  atlas.mockReset();
  atlas.mockResolvedValue({ candidates: corpus });
  vi.stubEnv("OCTOBER_SLICE_PIECE", "2");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("octoberCandidates off Vercel", () => {
  it("is the direct read, untouched", async () => {
    vi.stubEnv("VERCEL", "");
    const { octoberCandidates } = await load();
    const read = await octoberCandidates();
    expect(read.candidates.map((c) => c.id)).toEqual(corpus.map((c) => c.id));
    expect(cacheReads).not.toHaveBeenCalled();
  });
});

describe("octoberCandidates on Vercel", () => {
  beforeEach(() => vi.stubEnv("VERCEL", "1"));

  it("stitches the slice from pieces of one fill, in corpus order", async () => {
    const { octoberCandidates } = await load();
    const read = await octoberCandidates();
    expect(read.candidates.map((c) => c.id)).toEqual(sliceIds);
    expect(read.outage).toBeUndefined();
    // Two pieces of two: both read, the first before it knew how many.
    expect(cacheReads).toHaveBeenCalledTimes(2);
    expect(store.size).toBe(2);
  });

  it("answers the next request from memory while fresh, and refreshes behind it once stale", async () => {
    vi.useFakeTimers();
    const { octoberCandidates, FRESH_MS } = await load();
    await octoberCandidates();
    cacheReads.mockClear();
    const again = await octoberCandidates();
    expect(again.candidates.map((c) => c.id)).toEqual(sliceIds);
    expect(cacheReads).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    vi.advanceTimersByTime(FRESH_MS);
    const stale = await octoberCandidates();
    expect(stale.candidates.map((c) => c.id)).toEqual(sliceIds);
    expect(after).toHaveBeenCalledTimes(1);
    expect(cacheReads).toHaveBeenCalled();
  });

  it("says an outage and stores nothing", async () => {
    atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
    const { octoberCandidates } = await load();
    const read = await octoberCandidates();
    expect(read).toEqual({ candidates: [], outage: "unreachable" });
    expect(store.size).toBe(0);
    // Atlas back: the next request fills, nothing remembered from the outage.
    atlas.mockResolvedValue({ candidates: corpus });
    const next = await octoberCandidates();
    expect(next.candidates.map((c) => c.id)).toEqual(sliceIds);
  });

  it("reads directly rather than stitch pieces from two fills", async () => {
    const { octoberCandidates } = await load();
    const key = (piece: number) =>
      JSON.stringify([["october-slice-piece-m1830"], [piece]]);
    store.set(key(0), { stamp: "one", pieces: 2, items: [corpus[1]] });
    store.set(key(1), { stamp: "two", pieces: 2, items: [corpus[3]] });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const read = await octoberCandidates();
    expect(read.candidates.map((c) => c.id)).toEqual(corpus.map((c) => c.id));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("pieces are from two fills"),
    );
    warn.mockRestore();
  });

  it("reads directly when the Data Cache itself fails", async () => {
    const { octoberCandidates } = await load();
    const key = JSON.stringify([["october-slice-piece-m1830"], [0]]);
    // A piece that cannot be read: the stand-in throws from the store.
    store.set(key, undefined);
    cacheReads.mockImplementation((k: string) => {
      if (k === key) throw new Error("data cache down");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const read = await octoberCandidates();
    expect(read.candidates.map((c) => c.id)).toEqual(corpus.map((c) => c.id));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("shared slice unavailable"),
      "data cache down",
    );
    warn.mockRestore();
  });
});
