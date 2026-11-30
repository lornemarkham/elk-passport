import { describe, expect, it } from "vitest";
import {
  legalDateString,
  legalDateTimeString,
  legalFormat,
  legalFormatter,
  legalInstant,
  legalOffset,
  legalTimeString,
  legalZoneName,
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

describe("legal formatters (M1259: every client path, not only Discovery)", () => {
  // 23:30 on 30 Nov in a runtime that fell back to UTC−8; 00:30 on 1 Dec legally.
  const at = new Date("2026-12-01T07:30:00.000Z");
  const stale = new Date(at.getTime() - 60 * 60_000); // what a −8 runtime would show
  const plain = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-CA", { ...o, timeZone: "UTC" });

  it("legalFormatter reads the zone's legal wall clock, with formatToParts", () => {
    const f = legalFormatter("en-CA", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: ZONE,
    });
    expect(f.format(at)).toBe(
      plain({
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(legalInstant(at, ZONE)),
    );
    expect(f.format(at)).toContain("Dec 1");
    expect(f.format(at)).toContain("12:30");
    expect(f.format(at)).not.toBe(
      plain({
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(stale),
    );
    const parts = f.formatToParts(at);
    expect(parts.find((p) => p.type === "day")?.value).toBe("1");
    expect(parts.find((p) => p.type === "hour")?.value).toBe("12");
  });

  it("honours timeZoneName with the legal label, not 'UTC'", () => {
    const f = legalFormatter("en-CA", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: ZONE,
      timeZoneName: "short",
    });
    expect(f.format(at)).toMatch(/12:30 a\.m\. PDT$/);
    expect(f.formatToParts(at).at(-1)).toEqual({
      type: "timeZoneName",
      value: "PDT",
    });
    expect(legalZoneName(at, ZONE)).toBe("PDT");
    expect(legalZoneName(at, ZONE, "shortOffset")).toBe("GMT-7");
    // Before the rule and in other zones, the runtime's own name.
    expect(legalZoneName(new Date("2026-07-01T19:00:00Z"), ZONE)).toBe("PDT");
    expect(legalZoneName(at, "America/Toronto")).toBe("EST");
  });

  it("drop-ins match toLocale*String's defaults, in legal time", () => {
    expect(legalDateString(at, ZONE, "en-CA")).toBe("2026-12-01");
    expect(legalDateString(at, ZONE, "en-CA", { weekday: "long" })).toBe(
      "Tuesday",
    );
    expect(legalTimeString(at, ZONE, "en-CA")).toBe("12:30:00 a.m.");
    expect(
      legalTimeString(at, ZONE, "en-CA", {
        hour: "numeric",
        minute: "2-digit",
      }),
    ).toBe("12:30 a.m.");
    expect(
      legalDateTimeString(at, ZONE, "en-CA", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    ).toBe("Dec 1, 2026, 12:30 a.m.");
    expect(legalDateTimeString(at, ZONE, "en-CA")).toBe(
      legalInstant(at, ZONE).toLocaleString("en-CA", { timeZone: "UTC" }),
    );
  });

  it("leaves a zone without a rule to the runtime, label included", () => {
    const auckland = "Pacific/Auckland";
    expect(
      legalDateTimeString(at, auckland, "en-CA", {
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      }),
    ).toBe(
      at.toLocaleString("en-CA", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: auckland,
        timeZoneName: "short",
      }),
    );
  });
});
