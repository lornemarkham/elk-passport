import { describe, expect, it } from "vitest";
import {
  legalFormat,
  legalInstant,
  legalOffset,
  runtimeOffset,
  wallMinutes,
} from "./legalTime";

const ZONE = "America/Vancouver";
const ymd = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});

describe("legal time for the Okanagan", () => {
  it("stays on UTC−7 after 1 November 2026, whatever the runtime's tz database says", () => {
    const stale = () => -8 * 60; // a browser whose database still falls back
    const at = new Date("2026-12-01T07:00:00.000Z");
    expect(legalOffset(at, ZONE, stale)).toBe(-7 * 60);
    expect(legalOffset(at, ZONE)).toBe(-7 * 60);
    // The same instant reads as the same calendar day in both.
    expect(legalFormat(ymd, at, ZONE)).toBe("2026-12-01");
    expect(ymd.format(new Date(at.getTime() + stale() * 60_000))).toBe(
      "2026-11-30",
    ); // what the stale runtime would have said on its own
  });

  it("trusts the runtime before the rule begins", () => {
    const at = new Date("2026-10-11T02:00:00.000Z"); // PDT, 19:00 on the 10th
    expect(legalOffset(at, ZONE)).toBe(runtimeOffset(at, ZONE));
    expect(legalOffset(at, ZONE)).toBe(-7 * 60);
    expect(legalFormat(ymd, at, ZONE)).toBe("2026-10-10");
  });

  it("reads the wall clock from the shifted instant", () => {
    const at = new Date("2026-12-01T07:00:00.000Z"); // 00:00 legal time
    expect(legalInstant(at, ZONE).toISOString()).toBe(
      "2026-12-01T00:00:00.000Z",
    );
    expect(wallMinutes(at, ZONE)).toBe(0);
    expect(wallMinutes(new Date("2026-12-01T20:30:00.000Z"), ZONE)).toBe(
      13 * 60 + 30,
    );
  });

  it("leaves a zone without a rule to the runtime", () => {
    const at = new Date("2026-12-01T07:00:00.000Z");
    expect(legalOffset(at, "Pacific/Auckland")).toBe(
      runtimeOffset(at, "Pacific/Auckland"),
    );
  });
});
