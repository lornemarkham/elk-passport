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
/** Undated, at a venue the slice does not hold either: what a person kept. */
const organization = (id: string, venue: string) => ({
  ...place(id),
  kind: "Organization",
  location: { placeId: venue, basis: "located-at" },
});
/** Three dated, one venue, three the door never reads. */
const corpus = [
  place("shop"),
  event("a", "hall"),
  place("hall"),
  event("b"),
  place("park"),
  event("c"),
  organization("cafe", "park"),
];
const sliceIds = ["a", "hall", "b", "c"];

async function load() {
  vi.resetModules();
  return import("./corpus");
}

beforeEach(() => {
  store.clear();
  cacheReads.mockReset();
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
    expect(read.via).toBeUndefined();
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
    // Both pieces were computed while this request waited: a miss, said.
    expect(read.via).toMatch(
      /^shared in \d+\.\d s, 2 pieces filled from Atlas$/,
    );
  });

  it("says when the pieces were already there", async () => {
    const { octoberCandidates } = await load();
    await octoberCandidates();
    const { octoberCandidates: second } = await load();
    const read = await second();
    expect(read.candidates.map((c) => c.id)).toEqual(sliceIds);
    expect(read.via).toMatch(/^shared in \d+\.\d s$/);
  });

  it("answers the next request from memory while fresh, and refreshes behind it once stale", async () => {
    vi.useFakeTimers();
    const { octoberCandidates, FRESH_MS } = await load();
    await octoberCandidates();
    cacheReads.mockClear();
    const again = await octoberCandidates();
    expect(again.candidates.map((c) => c.id)).toEqual(sliceIds);
    expect(again.via).toBe("memory, 0 s old");
    expect(cacheReads).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    vi.advanceTimersByTime(FRESH_MS);
    const stale = await octoberCandidates();
    expect(stale.candidates.map((c) => c.id)).toEqual(sliceIds);
    expect(stale.via).toBe("memory, 600 s old, refreshing");
    expect(after).toHaveBeenCalledTimes(1);
    expect(cacheReads).toHaveBeenCalled();
  });

  it("says an outage and stores nothing", async () => {
    atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
    const { octoberCandidates } = await load();
    const read = await octoberCandidates();
    expect(read).toMatchObject({ candidates: [], outage: "unreachable" });
    expect(read.via).toMatch(/^outage in \d+\.\d s$/);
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
    expect(read.via).toMatch(/^direct in \d+\.\d s, pieces from two fills$/);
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
    expect(read.via).toMatch(/^direct in \d+\.\d s, data cache down$/);
    warn.mockRestore();
  });
});

describe("withKept", () => {
  const ids = (read: { candidates: { id: string }[] }) =>
    read.candidates.map((c) => c.id);

  it("is the read itself off Vercel", async () => {
    vi.stubEnv("VERCEL", "");
    const { octoberCandidates, withKept } = await load();
    const read = await octoberCandidates();
    expect(await withKept(read, ["shop", "nowhere"])).toBe(read);
    expect(atlas).toHaveBeenCalledTimes(1);
  });

  describe("on Vercel", () => {
    beforeEach(() => vi.stubEnv("VERCEL", "1"));

    it("is the read itself when every kept thing is in it", async () => {
      const { octoberCandidates, withKept } = await load();
      const read = await octoberCandidates();
      const filled = atlas.mock.calls.length;
      expect(await withKept(read, ["a", "c", "a"])).toBe(read);
      expect(await withKept(read, [])).toBe(read);
      expect(atlas).toHaveBeenCalledTimes(filled);
    });

    it("adds a kept thing the slice left behind, with what it refers to, from one direct read", async () => {
      const { octoberCandidates, withKept } = await load();
      const read = await octoberCandidates();
      const filled = atlas.mock.calls.length;
      const topped = await withKept(read, ["cafe", "a", "nowhere"]);
      expect(ids(topped)).toEqual([...sliceIds, "park", "cafe"]);
      expect(topped.outage).toBeUndefined();
      expect(topped.via).toMatch(
        /^shared in \d+\.\d s, 2 pieces filled from Atlas; kept top-up in \d+\.\d s$/,
      );
      expect(atlas).toHaveBeenCalledTimes(filled + 1);
      // The read it was given is untouched: it is the slice other requests share.
      expect(ids(read)).toEqual(sliceIds);
    });

    it("leaves an unknown id unknown", async () => {
      const { octoberCandidates, withKept } = await load();
      const read = await octoberCandidates();
      const topped = await withKept(read, ["nowhere"]);
      expect(ids(topped)).toEqual(sliceIds);
      expect(topped.via).toMatch(/; kept top-up in \d+\.\d s$/);
    });

    it("keeps what the slice said when Atlas will not answer the direct read", async () => {
      const { octoberCandidates, withKept } = await load();
      const read = await octoberCandidates();
      atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
      const topped = await withKept(read, ["cafe"]);
      expect(ids(topped)).toEqual(sliceIds);
      expect(topped.outage).toBeUndefined();
      expect(topped.via).toMatch(
        /; kept top-up in \d+\.\d s, Atlas did not answer$/,
      );
    });

    it("passes an outage through untouched", async () => {
      atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
      const { octoberCandidates, withKept } = await load();
      const read = await octoberCandidates();
      expect(await withKept(read, ["cafe"])).toBe(read);
      expect(atlas).toHaveBeenCalledTimes(1);
    });
  });
});
