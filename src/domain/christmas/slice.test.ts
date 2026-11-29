import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { townById } from "@/domain/discovery/towns";
import { findsIn } from "./discover";
import { diningNear } from "./nearby";
import { christmasSlice } from "./slice";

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
      // Small enough to share between server instances (2 MB a cache item).
      expect(JSON.stringify(slice).length).toBeLessThan(1_800_000);
    });
  }
});
