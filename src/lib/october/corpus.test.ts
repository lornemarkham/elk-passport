import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **October's front door reads the shared slice on Vercel** (M1830, kept as
 * M1834 keeps it): one index per ten-minute bucket naming a stamp, pieces
 * keyed by that stamp so a reader can only ever stitch one fill, the index
 * cut only by an instance that holds the corpus, an older bucket for one
 * that does not, the corpus itself only when no bucket of the hour has an
 * index, an outage never stored, a second request answered from this
 * instance's memory, and every other failure of the shared slice falling
 * back to the direct read the door made before.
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
const holds = vi.fn(() => true);
vi.mock("@/lib/data/atlas-repo", () => ({
  discoveryCandidates: () => atlas(),
  holdsDiscoveryCandidates: () => holds(),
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

const indexKey = (bucket: number) =>
  JSON.stringify([["october-slice-index-m1878"], [bucket]]);
const claimKey = (bucket: number) =>
  JSON.stringify([["october-slice-index-m1878-renewal"], [bucket]]);
const pieceKey = (stamp: string, piece: number) =>
  JSON.stringify([["october-slice-piece-m1878"], [stamp, piece]]);
const ids = (read: { candidates: { id: string }[] }) =>
  read.candidates.map((c) => c.id);

async function load() {
  vi.resetModules();
  return import("./corpus");
}

/** The bucket a fresh load reads first. */
async function bucketNow() {
  const { BUCKET_MS } = await load();
  return Math.floor(Date.now() / BUCKET_MS);
}

/**
 * Fake timers started at the middle of the current ten-minute bucket, so a
 * test that advances the clock by tens of seconds cannot cross a bucket
 * boundary (it did when the suite ran within 30 s of :00, :10, :20 ...).
 */
function fakeClockMidBucket() {
  const bucket = 10 * 60_000;
  vi.useFakeTimers({
    now: Math.floor(Date.now() / bucket) * bucket + bucket / 2,
  });
}

/**
 * Only `Date`, held still at the middle of the current bucket: a test on the
 * real clock reads a bucket key around a fill, and a fill that straddles a
 * ten-minute boundary would key the index one bucket on (M1982). Timers stay
 * real, so a deadline still fires; a test that wants fake timers replaces this.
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
  after.mockClear();
  atlas.mockReset();
  atlas.mockResolvedValue({ candidates: corpus });
  holds.mockReset();
  holds.mockReturnValue(true);
  vi.stubEnv("OCTOBER_SLICE_PIECE", "2");
  pinDateMidBucket();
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
    expect(ids(read)).toEqual(corpus.map((c) => c.id));
    expect(cacheReads).not.toHaveBeenCalled();
    expect(read.via).toBeUndefined();
  });
});

describe("octoberCandidates on Vercel", () => {
  beforeEach(() => vi.stubEnv("VERCEL", "1"));

  it("cuts this bucket's index and its pieces when it holds the corpus, in corpus order", async () => {
    const { octoberCandidates } = await load();
    const read = await octoberCandidates();
    expect(ids(read)).toEqual(sliceIds);
    expect(read.outage).toBeUndefined();
    // One index and two pieces of two, all written by this request, and said.
    expect(store.size).toBe(3);
    const index = store.get(indexKey(await bucketNow())) as {
      stamp: string;
      pieces: number;
    };
    expect(index.pieces).toBe(2);
    expect(store.has(pieceKey(index.stamp, 1))).toBe(true);
    expect(read.via).toMatch(
      /^shared in \d+\.\d s, filled from Atlas, 2 pieces written$/,
    );
  });

  it("stitches what another instance wrote, and says it paid for nothing", async () => {
    const { octoberCandidates } = await load();
    await octoberCandidates();
    holds.mockReturnValue(false);
    atlas.mockClear();
    const { octoberCandidates: second } = await load();
    const read = await second();
    expect(ids(read)).toEqual(sliceIds);
    expect(read.via).toMatch(/^shared in \d+\.\d s$/);
    expect(atlas).not.toHaveBeenCalled();
  });

  it("writes no new pieces for a bucket whose slice has the stamp of the last", async () => {
    fakeClockMidBucket();
    const { octoberCandidates, BUCKET_MS } = await load();
    await octoberCandidates();
    vi.advanceTimersByTime(BUCKET_MS);
    const { octoberCandidates: later } = await load();
    const read = await later();
    expect(ids(read)).toEqual(sliceIds);
    // A second index, the same two pieces.
    expect(store.size).toBe(4);
    expect(read.via).toMatch(/^shared in \d+\.\d s, filled from Atlas$/);
  });

  it("answers the next request from memory while fresh, and refreshes behind it once stale", async () => {
    fakeClockMidBucket();
    const { octoberCandidates, FRESH_MS } = await load();
    await octoberCandidates();
    // The fill itself is held open behind its answer (M1979).
    expect(after).toHaveBeenCalledTimes(1);
    after.mockClear();
    cacheReads.mockClear();
    const again = await octoberCandidates();
    expect(ids(again)).toEqual(sliceIds);
    expect(again.via).toBe("memory, 0 s old");
    expect(cacheReads).not.toHaveBeenCalled();
    expect(after).not.toHaveBeenCalled();
    vi.advanceTimersByTime(FRESH_MS);
    const stale = await octoberCandidates();
    expect(ids(stale)).toEqual(sliceIds);
    expect(stale.via).toBe("memory, 600 s old, refreshing");
    expect(after).toHaveBeenCalledTimes(1);
    expect(cacheReads).toHaveBeenCalled();
  });

  describe("an instance that does not hold the corpus", () => {
    beforeEach(() => holds.mockReturnValue(false));

    it("takes the newest earlier bucket's index rather than read Atlas", async () => {
      fakeClockMidBucket();
      holds.mockReturnValue(true);
      const { octoberCandidates, BUCKET_MS } = await load();
      await octoberCandidates();
      holds.mockReturnValue(false);
      atlas.mockClear();
      vi.advanceTimersByTime(2 * BUCKET_MS);
      const { octoberCandidates: cold } = await load();
      const read = await cold();
      expect(ids(read)).toEqual(sliceIds);
      expect(atlas).not.toHaveBeenCalled();
      expect(read.via).toMatch(
        /^shared in \d+\.\d s, index 2 buckets back, missing: b0–b1 no index$/,
      );
      // Nothing was written for the bucket it could not cut.
      expect(store.has(indexKey(await bucketNow()))).toBe(false);
    });

    describe("that had to look half the hour back (M1979)", () => {
      /** A fill three buckets ago, then a cold instance with nothing newer. */
      async function threeBack() {
        fakeClockMidBucket();
        vi.spyOn(Math, "random").mockReturnValue(0.5);
        holds.mockReturnValue(true);
        const { octoberCandidates, BUCKET_MS, RENEW_BACK, CLAIM_SPREAD_MS } =
          await load();
        expect(RENEW_BACK).toBe(3);
        await octoberCandidates();
        holds.mockReturnValue(false);
        atlas.mockClear();
        after.mockClear();
        vi.advanceTimersByTime(RENEW_BACK * BUCKET_MS);
        const { octoberCandidates: cold } = await load();
        return { cold, CLAIM_SPREAD_MS };
      }
      /** Reading Atlas is what makes an instance hold the corpus. */
      const atlasAnswers = (candidates: unknown[]) =>
        atlas.mockImplementation(async () => {
          holds.mockReturnValue(true);
          return { candidates };
        });
      afterEach(() => vi.restoreAllMocks());

      it("answers from what it stitched, then cuts this bucket's index from Atlas behind the answer", async () => {
        const { cold, CLAIM_SPREAD_MS } = await threeBack();
        const fresher = [...corpus, event("d")];
        atlasAnswers(fresher);
        const read = await cold();
        // The visitor got the older slice and did not wait for Atlas.
        expect(ids(read)).toEqual(sliceIds);
        expect(atlas).not.toHaveBeenCalled();
        expect(read.via).toMatch(
          /^shared in \d+\.\d s, index 3 buckets back, renewing behind, missing: b0–b2 no index$/,
        );
        const now = await bucketNow();
        expect(store.has(indexKey(now))).toBe(false);
        // Held open behind the answer, and done once the spread has passed.
        expect(after).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(CLAIM_SPREAD_MS);
        expect(atlas).toHaveBeenCalled();
        expect(store.has(indexKey(now))).toBe(true);
        // This instance now answers with the fresher slice...
        expect(ids(await cold())).toEqual([...sliceIds, "d"]);
        // ...and so does the next cold one, without Atlas and without looking back.
        holds.mockReturnValue(false);
        atlas.mockClear();
        const { octoberCandidates: next } = await load();
        const after2 = await next();
        expect(ids(after2)).toEqual([...sliceIds, "d"]);
        expect(after2.via).toMatch(/^shared in \d+\.\d s$/);
        expect(atlas).not.toHaveBeenCalled();
      });

      it("leaves the renewal to the instance that claimed the bucket", async () => {
        const { cold, CLAIM_SPREAD_MS } = await threeBack();
        const now = await bucketNow();
        store.set(claimKey(now), { bucket: now, by: "another instance" });
        const read = await cold();
        expect(ids(read)).toEqual(sliceIds);
        await vi.advanceTimersByTimeAsync(CLAIM_SPREAD_MS);
        expect(atlas).not.toHaveBeenCalled();
        expect(store.has(indexKey(now))).toBe(false);
      });

      it("keeps its answer when Atlas will not answer the renewal, and stores nothing", async () => {
        const { cold, CLAIM_SPREAD_MS } = await threeBack();
        atlas.mockResolvedValue({ candidates: [], outage: "unreachable" });
        const read = await cold();
        expect(ids(read)).toEqual(sliceIds);
        expect(read.outage).toBeUndefined();
        await vi.advanceTimersByTimeAsync(CLAIM_SPREAD_MS);
        expect(atlas).toHaveBeenCalledTimes(1);
        const now = await bucketNow();
        expect(store.has(indexKey(now))).toBe(false);
        expect(ids(await cold())).toEqual(sliceIds);
      });

      it("does not renew for an index two buckets back", async () => {
        fakeClockMidBucket();
        holds.mockReturnValue(true);
        const { octoberCandidates, BUCKET_MS, CLAIM_SPREAD_MS } = await load();
        await octoberCandidates();
        holds.mockReturnValue(false);
        atlas.mockClear();
        vi.advanceTimersByTime(2 * BUCKET_MS);
        const { octoberCandidates: cold } = await load();
        await cold();
        await vi.advanceTimersByTimeAsync(CLAIM_SPREAD_MS);
        expect(atlas).not.toHaveBeenCalled();
      });
    });

    it("finishes the last-resort fill for a page that stopped waiting", async () => {
      // Atlas takes 30 s; the page gives up at 9 s (SilverStar's village).
      fakeClockMidBucket();
      atlas.mockImplementationOnce(
        () =>
          new Promise((resolve) =>
            setTimeout(() => {
              holds.mockReturnValue(true);
              resolve({ candidates: corpus });
            }, 30_000),
          ),
      );
      const kept: Promise<unknown>[] = [];
      after.mockImplementation((fn: () => unknown) => {
        kept.push(Promise.resolve(fn()));
      });
      const { octoberCandidates } = await load();
      const page = Promise.race([
        octoberCandidates(),
        new Promise((resolve) => setTimeout(() => resolve("gave up"), 9_000)),
      ]);
      await vi.advanceTimersByTimeAsync(9_000);
      expect(await page).toBe("gave up");
      // What the platform was asked to hold open is the fill and its writes.
      expect(kept).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(21_000);
      await kept[0];
      expect(store.has(indexKey(await bucketNow()))).toBe(true);
      expect(store.size).toBe(3);
      after.mockImplementation((fn: () => unknown) => void fn());
    });

    it("reads the corpus itself only when no bucket of the hour has an index", async () => {
      const { octoberCandidates } = await load();
      const read = await octoberCandidates();
      expect(ids(read)).toEqual(sliceIds);
      expect(atlas).toHaveBeenCalled();
      expect(store.size).toBe(3);
      expect(read.via).toMatch(
        /^shared in \d+\.\d s, filled from Atlas by a cold instance, 2 pieces written, missing: b0–b6 no index$/,
      );
    });

    it("passes over a bucket whose pieces are not the slice it would cut", async () => {
      vi.useFakeTimers();
      const { octoberCandidates, BUCKET_MS } = await load();
      const now = await bucketNow();
      // Last bucket: a whole fill. This bucket: an index whose pieces nobody wrote.
      holds.mockReturnValue(true);
      vi.setSystemTime((now - 1) * BUCKET_MS);
      await octoberCandidates();
      vi.setSystemTime(now * BUCKET_MS + 1);
      store.set(indexKey(now), { stamp: "moved", pieces: 1 });
      holds.mockReturnValue(false);
      atlas.mockClear();
      const { octoberCandidates: cold } = await load();
      const read = await cold();
      expect(ids(read)).toEqual(sliceIds);
      expect(atlas).not.toHaveBeenCalled();
      expect(read.via).toMatch(
        /^shared in \d+\.\d s, index 1 bucket back, missing: b0 1\/1 pieces \(0\) of moved$/,
      );
    });

    it("names the pieces it could not find when an index stands without them (M2039)", async () => {
      vi.useFakeTimers();
      const { octoberCandidates, BUCKET_MS } = await load();
      const now = await bucketNow();
      // One fill this bucket: four subjects, two pieces of two.
      holds.mockReturnValue(true);
      vi.setSystemTime(now * BUCKET_MS + 1);
      await octoberCandidates();
      const index = store.get(indexKey(now)) as {
        stamp: string;
        pieces: number;
      };
      expect(index.pieces).toBe(2);
      // The Data Cache lost the second piece; the index stands.
      const lostKey = [...store.keys()].find(
        (key) => key.includes("piece") && key.endsWith(",1]]"),
      );
      expect(lostKey).toBeDefined();
      store.delete(lostKey!);
      holds.mockReturnValue(false);
      const { octoberCandidates: cold } = await load();
      const read = await cold();
      expect(ids(read)).toEqual(sliceIds);
      expect(read.via).toMatch(
        new RegExp(
          `^shared in \\d+\\.\\d s, filled from Atlas by a cold instance, 1 pieces written, ` +
            `missing: b0 1/2 pieces \\(1\\) of ${index.stamp.slice(0, 7)}; b1–b6 no index$`,
        ),
      );
    });

    it("reads directly when even the last resort cuts a slice the index does not name", async () => {
      const now = await bucketNow();
      store.set(indexKey(now), { stamp: "moved", pieces: 1 });
      const { octoberCandidates } = await load();
      const warn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);
      const read = await octoberCandidates();
      expect(ids(read)).toEqual(corpus.map((c) => c.id));
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining("shared slice unavailable"),
        "stamp moved",
      );
      expect(read.via).toMatch(/^direct in \d+\.\d s, stamp moved$/);
      warn.mockRestore();
    });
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
    expect(ids(next)).toEqual(sliceIds);
  });

  it("reads directly when the Data Cache itself fails", async () => {
    const { octoberCandidates } = await load();
    const key = indexKey(await bucketNow());
    // An index that cannot be read: the stand-in throws from the store.
    cacheReads.mockImplementation((k: string) => {
      if (k === key) throw new Error("data cache down");
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const read = await octoberCandidates();
    expect(ids(read)).toEqual(corpus.map((c) => c.id));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("shared slice unavailable"),
      "data cache down",
    );
    expect(read.via).toMatch(/^direct in \d+\.\d s, data cache down$/);
    warn.mockRestore();
  });
});

describe("withKept", () => {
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
        /^shared in \d+\.\d s, filled from Atlas, 2 pieces written; kept top-up in \d+\.\d s$/,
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
