import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { Experience } from "@/domain/experience/types";

/**
 * **Atlas around SilverStar on production, read 2026-11-29**: every Experience
 * the live Discovery payload held inside 3 km of the village (147: 109 events,
 * 23 organisations, 15 places). Already in Passport's own shape.
 */
export const pool: Experience[] = JSON.parse(
  gunzipSync(
    readFileSync(path.resolve(__dirname, "fixtures/pool-2026-11-29.json.gz")),
  ).toString("utf8"),
);
