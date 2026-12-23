import { describe, expect, it } from "vitest";
import { DESTINATIONS, destinationById } from "./destinations";
import { depth } from "./units";
import { daySheet } from "./plan";
import { liftHoursOn, resortFacts } from "@/domain/snow/resorts";
import { mountainById } from "@/domain/snow/mountains";
import { localDay, statedDay } from "@/domain/experience/eventTime";
import { scopeFor } from "@/lib/converse/plan/scopes";
import { PHOTOS } from "@/components/silverstar/photos";

const wp = destinationById("winter-park")!;

describe("Winter Park on the shared mountain template", () => {
  it("is one configuration entry, beside the Canadian mountains", () => {
    expect(DESTINATIONS.map((d) => d.id)).toEqual(
      expect.arrayContaining(["silverstar", "big-white", "winter-park"]),
    );
    expect(wp.path).toBe("/snow/winter-park");
    expect(mountainById("winter-park")?.name).toBe("Winter Park");
    expect(resortFacts("winter-park")?.official).toBe(
      "https://www.winterparkresort.com",
    );
  });

  it("keeps Mountain time and inches", () => {
    expect(wp.timeZone).toBe("America/Denver");
    expect(wp.units).toBe("imperial");
    expect(scopeFor("winter-park")?.zone).toBe("America/Denver");
    expect(scopeFor("silverstar")?.zone).toBeUndefined();
    expect(depth(25.4, wp.units)).toBe("10 in");
    expect(depth(25, destinationById("silverstar")?.units)).toBe("25 cm");
  });

  it("reads an instant's day and clock in the resort's zone", () => {
    // 2026-12-24 06:30 UTC is 23:30 Dec 23 in Denver (MST) and 22:30 in Vancouver.
    const at = "2026-12-24T06:30:00Z";
    expect(localDay(at, "America/Denver")).toBe("2026-12-23");
    expect(statedDay(at, "minute", "America/Denver")).toBe("2026-12-23");
    // 07:30 UTC: past midnight in Denver, still the 23rd in Vancouver (UTC-7).
    expect(localDay("2026-12-24T07:30:00Z", "America/Denver")).toBe(
      "2026-12-24",
    );
    expect(localDay("2026-12-24T07:30:00Z")).toBe("2026-12-24");
    expect(localDay("2026-12-24T06:30:00Z")).toBe("2026-12-23");
  });

  it("publishes weekend lift hours an hour earlier, from the resort's own page", () => {
    const f = resortFacts("winter-park");
    // Sat 2026-12-19 is before the Dec 5 schedule? No: after. Saturday opens at 8.
    expect(liftHoursOn(f, "2026-12-19")?.value.from).toBe("08:00");
    expect(liftHoursOn(f, "2026-12-22")?.value.from).toBe("09:00");
    expect(liftHoursOn(f, "2026-12-22")?.value.to).toBe("16:00");
    // Not published before Dec 5 or after Apr 4: unknown, never guessed.
    expect(liftHoursOn(f, "2026-12-01")).toBeUndefined();
    expect(liftHoursOn(f, "2027-04-10")).toBeUndefined();
    const sheet = daySheet([], f, "2026-12-26");
    expect(sheet.season.state).toBe("open");
    expect(sheet.liftHours?.from).toBe("08:00");
  });

  it("states no price, no conditions and no availability", () => {
    const all = JSON.stringify([wp.highlights, wp.transit]);
    expect(all).not.toMatch(/\$\s?\d/);
    expect(all).not.toMatch(
      /\b(sold out|available now|open now|\d+ ?(in|cm) base)\b/i,
    );
  });

  it("names every highlight's source and a vibe", () => {
    for (const h of wp.highlights ?? []) {
      expect(h.source).toMatch(/^https:\/\/www\.winterparkresort\.com/);
      expect(h.vibes.length).toBeGreaterThan(0);
      expect(h.quote.length).toBeGreaterThan(10);
    }
    expect(PHOTOS[wp.hero].license).toMatch(/CC BY/);
  });
});
