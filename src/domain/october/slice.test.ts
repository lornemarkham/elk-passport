import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import type { Experience } from "@/domain/experience/types";
import {
  happeningThisWeekend,
  happeningTonight,
  happeningWithin,
  upcoming,
} from "@/domain/october/calendar";
import { asDiscoveryUnits } from "@/domain/discovery/discoveryUnits";
import {
  EDITORIAL_COLLECTIONS,
  resolveCollection,
} from "@/domain/collections/editorial";
import { octoberSlice, OCTOBER_SLICE_PIECE } from "./slice";

/**
 * **The slice answers exactly as the whole corpus did** — for every window
 * October's front door reads, on the committed 2026-10-11 corpus.
 */
const raw = JSON.parse(
  gunzipSync(
    readFileSync(
      resolve(
        __dirname,
        "../../../docs/product/critic/evidence/atlas-candidates-2026-10-11.json.gz",
      ),
    ),
  ).toString("utf8"),
) as { candidates?: DiscoveryCandidate[] } | DiscoveryCandidate[];
const whole = Array.isArray(raw) ? raw : (raw.candidates ?? []);
const slice = octoberSlice(whole);
const wholeExperiences = whole.map(candidateToExperience);
const sliceExperiences = slice.map(candidateToExperience);
const ids = (xs: readonly Experience[]) => xs.map((x) => x.id);
const unitIds = (units: ReturnType<typeof asDiscoveryUnits>) =>
  units.map((u) => [u.head.id, ...u.options.map((o) => o.id)]);

describe("octoberSlice", () => {
  it("keeps the month window the pool reads, in the same order", () => {
    expect(
      ids(happeningWithin(sliceExperiences, "2026-10-01", "2026-10-31")),
    ).toEqual(
      ids(happeningWithin(wholeExperiences, "2026-10-01", "2026-10-31")),
    );
    expect(slice.length).toBeGreaterThan(100);
  });

  it("keeps every editorial collection member Atlas holds", () => {
    for (const collection of EDITORIAL_COLLECTIONS) {
      expect(
        ids(resolveCollection(collection, sliceExperiences).members),
      ).toEqual(ids(resolveCollection(collection, wholeExperiences).members));
    }
  });

  for (const at of [
    "2026-10-10T19:00:00Z",
    "2026-10-24T02:00:00Z",
    "2026-10-31T19:00:00Z",
  ]) {
    it(`keeps Tonight, This weekend and Coming up, grouped the same, at ${at}`, () => {
      const now = new Date(at);
      for (const lane of [happeningTonight, happeningThisWeekend, upcoming]) {
        const fromSlice = lane(sliceExperiences, now);
        const fromWhole = lane(wholeExperiences, now);
        expect(ids(fromSlice)).toEqual(ids(fromWhole));
        expect(unitIds(asDiscoveryUnits(fromSlice, sliceExperiences))).toEqual(
          unitIds(asDiscoveryUnits(fromWhole, wholeExperiences)),
        );
      }
    });
  }

  it("keeps the venue and the whole every kept subject refers to", () => {
    const kept = new Set(slice.map((c) => c.id));
    const known = new Set(whole.map((c) => c.id));
    for (const e of sliceExperiences) {
      for (const id of [e.venue?.placeId, e.partOf?.id]) {
        if (id && known.has(id)) expect(kept.has(id)).toBe(true);
      }
    }
  });

  it("is a fraction of the corpus and every piece fits one Data Cache item", () => {
    expect(slice.length).toBeLessThan(whole.length / 2);
    expect(slice.map((c) => c.id)).toEqual(
      whole.filter((c) => slice.includes(c)).map((c) => c.id),
    );
    const pieces = Array.from(
      { length: Math.ceil(slice.length / OCTOBER_SLICE_PIECE) },
      (_, i) =>
        JSON.stringify(
          slice.slice(i * OCTOBER_SLICE_PIECE, (i + 1) * OCTOBER_SLICE_PIECE),
        ).length,
    );
    expect(Math.max(...pieces)).toBeLessThan(1_800_000);
  });
});
