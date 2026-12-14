import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { townById } from "@/domain/discovery/towns";
import { DISTANCES, findsIn } from "./discover";
import { diningNear } from "./nearby";
import {
  answerWithin,
  christmasSlice,
  READING_KM,
  SLICE_KM,
  SLICE_PIECE,
  sliceKey,
  rangeKey,
  tonightKey,
} from "./slice";

/**
 * **The slice the Christmas page shares changes nothing it shows** (M1225):
 * against a real Atlas corpus, the finds and the restaurants read from the
 * slice are the ones read from the whole pool, and the slice is a small part
 * of it.
 */
const raw = readFileSync(
  "docs/product/christmas/verification/atlas-candidates-2026-11-14.json.gz",
);
const parsed = JSON.parse(gunzipSync(raw).toString("utf8"));
const candidates: DiscoveryCandidate[] = Array.isArray(parsed)
  ? parsed
  : parsed.candidates;
const pool = candidates.map(candidateToExperience);
const vernon = townById("vernon")!;
const origin = { latitude: vernon.latitude, longitude: vernon.longitude };
const ids = (xs: readonly { experience: { id: string } }[]) =>
  xs.map((x) => x.experience.id);

describe("christmasSlice", () => {
  for (const km of [25, 50, 100]) {
    it(`keeps every find and every restaurant within ${km} km`, () => {
      const slice = christmasSlice(pool, origin, km);
      const today = "2026-11-29";
      const now = new Date("2026-11-29T18:00:00Z");
      expect(ids(findsIn(slice, today, now))).toEqual(
        ids(findsIn(pool, today, now)),
      );
      for (const day of [undefined, "2026-11-29", "2026-12-24"]) {
        expect(ids(diningNear(slice, origin, km, day))).toEqual(
          ids(diningNear(pool, origin, km, day)),
        );
      }
      expect(slice.length).toBeLessThan(pool.length / 2);
      // Shared between server instances in pieces of SLICE_PIECE subjects,
      // and one Data Cache item holds 2 MB: a piece must fit, the whole
      // slice need not (3 MB on the 2026-12-08 production corpus, M1518).
      const pieces = Array.from(
        { length: Math.ceil(slice.length / SLICE_PIECE) },
        (_, i) =>
          JSON.stringify(slice.slice(i * SLICE_PIECE, (i + 1) * SLICE_PIECE))
            .length,
      );
      expect(Math.max(...pieces)).toBeLessThan(1_800_000);
    });
  }
});

/**
 * **One slice serves every How far** (QA-461f05c7daf72c2e,
 * QA-01511970097ceab3): the slice filled at the widest radius, cut to the
 * asked one, is exactly the slice that radius used to fill on its own — so
 * a change of radius, of the older child's age or of a range's days reads
 * what is already filled instead of a cold Atlas answer.
 */
describe("sliceKey", () => {
  for (const km of DISTANCES) {
    it(`the widest slice cut to ${km} km is ${km} km's own slice`, () => {
      const wide = christmasSlice(pool, origin, SLICE_KM);
      expect(christmasSlice(wide, origin, km).map((e) => e.id)).toEqual(
        christmasSlice(pool, origin, km).map((e) => e.id),
      );
    });
  }

  it("is one key for every How far", () => {
    const keys = DISTANCES.map((km) =>
      JSON.stringify(sliceKey({ at: "vernon", km, ages: [] })),
    );
    expect(new Set(keys).size).toBe(1);
    expect(sliceKey({ at: "vernon", km: 100, ages: [] }).km).toBe(100);
  });

  it("keys only what Atlas is asked: the youngest age and a single day", () => {
    const family = sliceKey({ at: "vernon", km: 10, ages: [7, 4] });
    expect(family).toEqual(sliceKey({ at: "vernon", km: 30, ages: [4, 9] }));
    expect(family.ages).toEqual([4]);
    // A weekend asks Atlas no day, so it shares the undated slice…
    expect(
      sliceKey({
        at: "vernon",
        km: 30,
        ages: [4],
        from: "2026-12-05",
        to: "2026-12-06",
      }),
    ).toEqual(family);
    // …and a single day is its own (Atlas answers `on=` per day).
    expect(
      sliceKey({
        at: "vernon",
        km: 30,
        ages: [],
        from: "2026-12-02",
        to: "2026-12-02",
      }).from,
    ).toBe("2026-12-02");
  });

  it("reads Atlas's distances once per town, at the smallest radius", () => {
    expect(READING_KM).toBe(Math.min(...DISTANCES));
  });
});

describe("rangeKey", () => {
  const undated = { at: "vernon", km: 30, ages: [4] };

  it("is the slice a weekend asks for, from a page opened on one day", () => {
    const day = { ...undated, from: "2026-12-04", to: "2026-12-04" };
    expect(rangeKey(day)).toEqual(
      sliceKey({
        ...undated,
        from: "2026-12-12",
        to: "2026-12-13",
      }),
    );
    expect(rangeKey(day)).not.toHaveProperty("from");
  });

  it("warms nothing when the page already asks no day", () => {
    expect(rangeKey(undated)).toBeNull();
    expect(
      rangeKey({ ...undated, from: "2026-12-12", to: "2026-12-13" }),
    ).toBeNull();
  });
});

describe("tonightKey", () => {
  const today = "2026-12-04";

  it("is the key the Tonight choice asks for, from the page that has no day", () => {
    // The page as it opens, and the same town after "Tonight" then 10 km.
    const tonight = sliceKey({
      at: "vernon",
      km: 10,
      ages: [],
      from: today,
      to: today,
    });
    expect(tonightKey({ at: "vernon", km: 30, ages: [] }, today)).toEqual(
      tonight,
    );
    // A weekend asks no day, so it warms tonight's too.
    expect(
      tonightKey(
        {
          at: "vernon",
          km: 30,
          ages: [],
          from: "2026-12-05",
          to: "2026-12-06",
        },
        today,
      ),
    ).toEqual(tonight);
  });

  it("keeps the ages the page was asked with", () => {
    expect(tonightKey({ at: "vernon", km: 30, ages: [7, 4] }, today)).toEqual(
      sliceKey({ at: "vernon", km: 30, ages: [4], from: today, to: today }),
    );
  });

  it("warms nothing when the page is already tonight", () => {
    expect(
      tonightKey(
        { at: "vernon", km: 10, ages: [], from: today, to: today },
        today,
      ),
    ).toBeNull();
  });
});

/**
 * **A cold age is not waited on past a bound** (QA-dca7ad3551639201): the
 * family's ages, free and two hours sat unapplied for the 23–29 s a first
 * age read takes on production.
 */
describe("answerWithin", () => {
  it("keeps the first answer when it is back in time", async () => {
    const instead = vi.fn(async () => "instead");
    await expect(
      answerWithin(Promise.resolve("first"), 50, instead),
    ).resolves.toEqual({ value: "first", late: false });
    expect(instead).not.toHaveBeenCalled();
  });

  it("answers with the other read once the wait is over", async () => {
    vi.useFakeTimers();
    try {
      let finish!: (v: string) => void;
      const first = new Promise<string>((r) => (finish = r));
      const result = answerWithin(first, 6_000, async () => "ageless");
      await vi.advanceTimersByTimeAsync(6_000);
      await expect(result).resolves.toEqual({ value: "ageless", late: true });
      // The first read is left to finish (and be kept) by its caller.
      finish("aged");
      await expect(first).resolves.toBe("aged");
    } finally {
      vi.useRealTimers();
    }
  });

  it("never leaves a late failure unhandled", async () => {
    vi.useFakeTimers();
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      let fail!: (e: Error) => void;
      const first = new Promise<string>((_, j) => (fail = j));
      const result = answerWithin(first, 10, async () => "ageless");
      await vi.advanceTimersByTimeAsync(10);
      await expect(result).resolves.toMatchObject({ late: true });
      fail(new Error("atlas down"));
      await vi.advanceTimersByTimeAsync(0);
      vi.useRealTimers();
      await new Promise((r) => setTimeout(r, 10));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
      process.off("unhandledRejection", unhandled);
    }
  });
});
