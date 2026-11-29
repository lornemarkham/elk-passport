import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTIVE_SEASON, SEASONS } from "./seasons";

describe("seasons", () => {
  it("names every season Passport plans for", () => {
    expect(Object.keys(SEASONS).sort()).toEqual(
      [
        "christmas",
        "halloween",
        "spring",
        "summer",
        "valentines",
        "winter",
      ].sort(),
    );
  });

  it("only activates a season that has doors", () => {
    expect(SEASONS[ACTIVE_SEASON].doors.length).toBeGreaterThan(0);
  });

  it("links the in-season experiences", () => {
    const hrefs = SEASONS[ACTIVE_SEASON].doors.map((d) => d.href);
    expect(hrefs).toEqual(
      expect.arrayContaining(["/christmas", "/snow", "/snow/sesh-wars"]),
    );
    expect(hrefs.some((h) => h.startsWith("/discovery?ask="))).toBe(true);
  });

  it("points every door at a route that exists", () => {
    for (const season of Object.values(SEASONS)) {
      for (const door of season.doors) {
        const path = door.href.split("?")[0]!;
        expect(
          existsSync(join(__dirname, "../app", path, "page.tsx")) ||
            existsSync(join(__dirname, "../app", path, "[[...path]]/page.tsx")),
          door.href,
        ).toBe(true);
      }
    }
  });
});
