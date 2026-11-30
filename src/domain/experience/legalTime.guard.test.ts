import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * **No Okanagan clock is read through the runtime's tz database.**
 *
 * `Intl.DateTimeFormat(…, { timeZone: "America/Vancouver" })` and the
 * `toLocale*String` family answer with whatever tz database the runtime
 * carries; after 1 November 2026 a server (tzdata 2026c, UTC−7) and an older
 * browser (UTC−8) disagree by an hour, and so on the day, and React throws the
 * page away (hydration error #418, M1245). Every such reading goes through
 * `legalTime.ts`. This test keeps it that way: a zone other than `"UTC"` in
 * one of those calls fails here unless the file is on the list below.
 *
 * The list is the server-only code left as it was (M1259): it never runs in a
 * browser, and the server's own database is current. Move a file off the list
 * when you convert it; add one only for code that cannot reach a browser.
 *
 * A call that only asks Intl whether a zone *exists* (no instant is read) may
 * carry `// legal-time-ok` on its line and is skipped.
 */
const SERVER_ONLY = new Set([
  "src/app/api/adventures/[id]/change/route.ts",
  "src/app/api/labs/converse/route.ts",
  "src/app/check/_ui/Evidence.tsx",
  "src/app/conferences/[id]/page.tsx",
  "src/app/date-night/[slug]/answers/page.tsx",
  "src/app/go/page.tsx",
  "src/app/hockey/_server/game.ts",
  "src/app/hockey/_server/night.ts",
  "src/app/october/discovery/a/page.tsx",
  "src/app/october/page.tsx",
  "src/app/quick/draconids/page.tsx",
  "src/app/snow/silverstar/page.tsx",
  "src/components/christmas/movies/Where.tsx",
  "src/components/design-lab/DayDetail.tsx",
  "src/components/design-lab/WhiteDetail.tsx",
  "src/components/october/environment/RightNow.tsx",
  "src/domain/snow/mountainRead.ts",
  "src/lib/data/boards-gatherings.ts",
  "src/lib/environment/scenario.ts",
  "src/lib/pulse/service.ts",
]);

/** `LocalTime` deliberately shows the *reader's* clock, after mount, with no zone. */
const READER_LOCAL = new Set(["src/components/hockey/site/LocalTime.tsx"]);

const ROOT = join(__dirname, "..", "..", "..");

function* sources(dir: string): Generator<string> {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) yield* sources(p);
    else if (/\.(ts|tsx)$/.test(p) && !/\.test\.tsx?$/.test(p)) yield p;
  }
}

const CALL =
  /new Intl\.DateTimeFormat\s*\(|\.toLocale(?:Date|Time)?String\s*\(/g;

/** The text inside the call's parentheses, balanced. */
function argumentsOf(src: string, from: number): string {
  let depth = 0;
  for (let i = from; i < src.length; i++) {
    const c = src[i];
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return src.slice(from, i + 1);
  }
  return src.slice(from);
}

/** A `timeZone` that is not literally UTC, in one call's arguments. */
const zoned = (args: string) =>
  /\btimeZone\b(?!\s*:\s*["']UTC["'])(?!Name)/.test(args) ||
  /\btimeZoneName\b/.test(args);

describe("legal time guard", () => {
  it("reads every zoned clock through legalTime.ts, outside the server-only list", () => {
    const offenders: string[] = [];
    for (const file of sources(join(ROOT, "src"))) {
      const rel = relative(ROOT, file);
      if (rel === "src/domain/experience/legalTime.ts") continue;
      if (SERVER_ONLY.has(rel) || READER_LOCAL.has(rel)) continue;
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(CALL)) {
        const args = argumentsOf(src, m.index + m[0].length - 1);
        if (zoned(args)) {
          const line = src.slice(0, m.index).split("\n").length;
          if (/legal-time-ok/.test(src.split("\n")[line - 1] ?? "")) continue;
          offenders.push(`${rel}:${line}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps the server-only list honest: every entry still reads a zone", () => {
    const stale: string[] = [];
    for (const rel of SERVER_ONLY) {
      const src = readFileSync(join(ROOT, rel), "utf8");
      const hit = [...src.matchAll(CALL)].some((m) =>
        zoned(argumentsOf(src, m.index + m[0].length - 1)),
      );
      if (!hit) stale.push(rel);
    }
    expect(stale).toEqual([]);
  });
});
