import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **Discovery reads the shared corpus on Vercel** (M1878): the whole plain
 * corpus, in order, out of stamp-keyed pieces; `?age=` and `?on=` and every
 * read off Vercel exactly as before; an outage asked again of the direct
 * read, so the page fails or serves stale exactly as it did; and a stamp
 * that follows the content, not only the ids.
 */
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));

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
const list = vi.fn();
const holds = vi.fn(() => true);
vi.mock("@/lib/data/atlas-repo", () => ({
  discoveryCandidates: () => atlas(),
  holdsDiscoveryCandidates: () => holds(),
  listDiscoveryCandidates: (...args: unknown[]) => list(...args),
}));

const subject = (id: string, description = "") => ({
  id,
  kind: "Place",
  name: id,
  aliases: [],
  description,
  mediaCount: 0,
  containsCount: 0,
  regionIds: [],
});
const corpus = ["a", "b", "c", "d", "e"].map((id) => subject(id));
const ids = (read: { candidates: { id: string }[] }) =>
  read.candidates.map((c) => c.id);

async function load() {
  vi.resetModules();
  return import("./corpus");
}

/**
 * Only `Date`, held still at the middle of the current ten-minute bucket, so
 * two reads in one test cannot land in different buckets when the suite runs
 * at :00, :10, :20 ... (M1982, after M1980's October failure). Timers stay
 * real; a test that wants fake timers replaces this.
 */
function pinDateMidBucket() {
  const bucket = 10 * 60_000;
  vi.useFakeTimers({
    now: Math.floor(Date.now() / bucket) * bucket + bucket / 2,
    toFake: ["Date"],
  });
}

beforeEach(() => {
  store.clear();
  cacheReads.mockReset();
  atlas.mockReset();
  atlas.mockResolvedValue({ candidates: corpus });
  list.mockReset();
  list.mockResolvedValue(corpus);
  holds.mockReset();
  holds.mockReturnValue(true);
  vi.stubEnv("DISCOVERY_SLICE_PIECE", "2");
  pinDateMidBucket();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("discoveryPageCandidates off Vercel", () => {
  it("is listDiscoveryCandidates, untouched", async () => {
    vi.stubEnv("VERCEL", "");
    const { discoveryPageCandidates } = await load();
    const read = await discoveryPageCandidates(5, "2026-12-20");
    expect(list).toHaveBeenCalledWith(5, "2026-12-20");
    expect(ids(read)).toEqual(corpus.map((c) => c.id));
    expect(read.via).toBeUndefined();
    expect(cacheReads).not.toHaveBeenCalled();
  });
});

describe("discoveryPageCandidates on Vercel", () => {
  beforeEach(() => vi.stubEnv("VERCEL", "1"));

  it("reads ?age= and ?on= directly, as before", async () => {
    const { discoveryPageCandidates } = await load();
    await discoveryPageCandidates(7, undefined);
    await discoveryPageCandidates(undefined, "2026-12-20");
    expect(list.mock.calls).toEqual([
      [7, undefined],
      [undefined, "2026-12-20"],
    ]);
    expect(cacheReads).not.toHaveBeenCalled();
  });

  it("serves the whole corpus, in order, from the shared pieces", async () => {
    const { discoveryPageCandidates } = await load();
    const read = await discoveryPageCandidates();
    expect(ids(read)).toEqual(["a", "b", "c", "d", "e"]);
    expect(list).not.toHaveBeenCalled();
    // One index and three pieces of two.
    expect(store.size).toBe(4);
    expect(read.via).toMatch(
      /^shared in \d+\.\d s, filled from Atlas, 3 pieces written$/,
    );
  });

  it("lets a cold instance stitch what a warm one wrote without asking Atlas", async () => {
    const { discoveryPageCandidates } = await load();
    await discoveryPageCandidates();
    holds.mockReturnValue(false);
    atlas.mockClear();
    const { discoveryPageCandidates: cold } = await load();
    const read = await cold();
    expect(ids(read)).toEqual(["a", "b", "c", "d", "e"]);
    expect(read.via).toMatch(/^shared in \d+\.\d s$/);
    expect(atlas).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });

  it("asks the direct read again when Atlas did not answer, so the page fails as it did", async () => {
    atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
    list.mockRejectedValue(new Error("Atlas unreachable"));
    const { discoveryPageCandidates } = await load();
    await expect(discoveryPageCandidates()).rejects.toThrow(
      "Atlas unreachable",
    );
    expect(store.size).toBe(0);
  });

  it("serves a stale copy the direct read still holds when Atlas did not answer", async () => {
    atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
    const { discoveryPageCandidates } = await load();
    const read = await discoveryPageCandidates();
    expect(ids(read)).toEqual(["a", "b", "c", "d", "e"]);
    expect(read.via).toMatch(/^outage in \d+\.\d s; read again$/);
  });

  it("cuts new pieces when the content changes under the same ids", async () => {
    vi.useFakeTimers();
    const { discoveryPageCandidates } = await load();
    await discoveryPageCandidates();
    const { BUCKET_MS } = await import("@/lib/data/sharedSlice");
    vi.advanceTimersByTime(BUCKET_MS);
    const edited = corpus.map((c) =>
      c.id === "c" ? subject("c", "now with hours") : c,
    );
    atlas.mockResolvedValue({ candidates: edited });
    const { discoveryPageCandidates: later } = await load();
    const read = await later();
    expect(read.candidates.find((c) => c.id === "c")?.description).toBe(
      "now with hours",
    );
    expect(read.via).toMatch(/3 pieces written$/);
  });
});

describe("discoveryPool (M1899: a surface that says an outage)", () => {
  it("is discoveryCandidates off Vercel", async () => {
    vi.stubEnv("VERCEL", "");
    const { discoveryPool } = await load();
    const read = await discoveryPool();
    expect(ids(read)).toEqual(corpus.map((c) => c.id));
    expect(read.via).toBeUndefined();
    expect(cacheReads).not.toHaveBeenCalled();
  });

  it("lets a cold instance stitch Discovery's own pieces without asking Atlas", async () => {
    vi.stubEnv("VERCEL", "1");
    const { discoveryPageCandidates } = await load();
    await discoveryPageCandidates();
    holds.mockReturnValue(false);
    atlas.mockClear();
    const { discoveryPool } = await load();
    const read = await discoveryPool();
    expect(ids(read)).toEqual(["a", "b", "c", "d", "e"]);
    expect(read.outage).toBeUndefined();
    expect(read.via).toMatch(/^shared in \d+\.\d s$/);
    expect(atlas).not.toHaveBeenCalled();
  });

  it("says the outage instead of throwing it", async () => {
    vi.stubEnv("VERCEL", "1");
    atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
    const { discoveryPool } = await load();
    const read = await discoveryPool();
    expect(read.candidates).toEqual([]);
    expect(read.outage).toBe("unreachable");
    expect(read.via).toMatch(/^outage in \d+\.\d s; read again$/);
    expect(store.size).toBe(0);
  });
});
