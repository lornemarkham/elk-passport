import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { clockIsPlaceholder, PHASE_LABEL, readWhen } from "./when";

/**
 * **Times Passport may say** (M1175 review): a concert read "12:00 a.m. –
 * 11:59 p.m."; an evening concert said "On now" before it began; a touring
 * show's three towns read as one ten-day run.
 */

const TODAY = "2026-11-28";

function event(over: Partial<Experience>): Experience {
  return {
    id: "e",
    kind: "Event",
    slug: "e",
    title: "Songs of Christmas",
    shortDescription: "",
    detailReady: false,
    moods: [],
    activities: [],
    seasons: [],
    timeOfDay: [],
    weather: [],
    companions: [],
    energyLevel: 1,
    priceLevel: 0,
    duration: { minMinutes: 0, maxMinutes: 0 },
    regionIds: [],
    familyFriendly: false,
    petFriendly: false,
    requiresReservation: false,
    isActive: true,
    timePrecision: "minute",
    occurrence: {
      reading: "occurrence",
      actionable: true,
      because: "a single day or night",
    },
    ...over,
  };
}

describe("a whole day stamped on as times is a day with no time", () => {
  // Atlas, verbatim: Songs of Christmas, 2026-12-10T07:00Z – 2026-12-11T06:59:59Z
  // (British Columbia keeps UTC-7 all year).
  const songs = event({
    startTime: "2026-12-10T07:00:00.000Z",
    endTime: "2026-12-11T06:59:59.000Z",
  });

  it("is recognised as a placeholder clock", () => {
    expect(clockIsPlaceholder(songs)).toBe(true);
  });

  it("prints its day and says the time is not listed", () => {
    const w = readWhen(songs, TODAY);
    expect(w.line).toBe("Thu, Dec 10 · Time not listed");
    expect(w.line).not.toMatch(/12:00|11:59/);
    expect(w.from).toBe("2026-12-10");
    expect(w.to).toBe("2026-12-10");
    expect(w.confidence).toBe("dated");
  });

  it("leaves a real evening alone", () => {
    const real = event({
      startTime: "2026-12-11T03:00:00.000Z",
      endTime: "2026-12-11T05:00:00.000Z",
    });
    expect(clockIsPlaceholder(real)).toBe(false);
    expect(readWhen(real, TODAY).line).toMatch(/8:00 p\.m\./);
  });

  it("says a date-only listing has no time", () => {
    const market = event({
      startTime: "2026-11-28T00:00:00.000Z",
      endTime: "2026-11-29T00:00:00.000Z",
      timePrecision: "day",
    });
    expect(readWhen(market, TODAY).line).toBe(
      "Sat, Nov 28 – Sun, Nov 29 · Times not listed",
    );
  });
});

describe('"On now" only once it has started', () => {
  // Atlas, verbatim: The Celtic Tenors, 7:30 p.m. on Nov 28 (2026-11-29T02:30Z).
  const tenors = event({
    title: "The Celtic Tenors: A Celtic Christmas",
    startTime: "2026-11-29T02:30:00.000Z",
    endTime: "2026-11-29T04:30:00.000Z",
  });

  it("is later today in the afternoon", () => {
    const w = readWhen(tenors, TODAY, new Date("2026-11-29T00:30:00Z"));
    expect(w.phase).toBe("later");
    expect(PHASE_LABEL[w.phase!]).toBe("Later today");
  });

  it("is on now once the doors have opened", () => {
    const w = readWhen(tenors, TODAY, new Date("2026-11-29T03:00:00Z"));
    expect(w.phase).toBe("now");
  });

  it("says Today, not On now, for a dated-only listing (M1179)", () => {
    const market = event({
      startTime: "2026-11-28T00:00:00.000Z",
      endTime: "2026-11-28T00:00:00.000Z",
      timePrecision: "day",
    });
    expect(
      readWhen(market, TODAY, new Date("2026-11-28T17:00:00Z")).phase,
    ).toBe("today");
  });

  it("never says On now for a run of days whose daily hours nobody stated (M1179)", () => {
    const run = event({
      title: "Light-up season",
      startTime: "2026-11-20T02:00:00.000Z",
      endTime: "2026-12-24T07:00:00.000Z",
    });
    const w = readWhen(run, TODAY, new Date("2026-11-29T03:00:00Z"));
    expect(w.phase).toBe("running");
    expect(PHASE_LABEL[w.phase!]).toBe("Ongoing");
  });

  it("is not on now once its stated end has passed, or with no end", () => {
    expect(
      readWhen(tenors, TODAY, new Date("2026-11-29T05:00:00Z")).phase,
    ).toBe("finished");
    const noEnd = event({
      title: "Carols",
      startTime: "2026-11-29T02:30:00.000Z",
      endTime: "2026-11-29T02:30:00.000Z",
    });
    expect(readWhen(noEnd, TODAY, new Date("2026-11-29T03:00:00Z")).phase).toBe(
      "today",
    );
  });
});

describe("a span Atlas only inferred is said to be one", () => {
  // Mission Dance's Nutcracker: Vernon Dec 13, Kelowna 17–19, Penticton
  // 21–22, held by Atlas as one event "10 days, no fact says otherwise".
  const nutcracker = event({
    title: "The Nutcracker - Mission Dance Centre & Company",
    startTime: "2026-12-13T21:00:00.000Z",
    endTime: "2026-12-23T02:00:00.000Z",
    occurrence: {
      reading: "occurrence",
      actionable: true,
      because: "10 days, no fact says otherwise",
    },
  });

  it("flags the span and says to check the date for this venue", () => {
    const w = readWhen(nutcracker, TODAY);
    expect(w.span).toBe(true);
    expect(w.confidence).toBe("dated");
    expect(w.because).toMatch(/check the organiser's dates for this venue/);
  });

  it("does not flag a two-day market or a stated run", () => {
    const market = event({
      startTime: "2026-11-28T17:00:00.000Z",
      endTime: "2026-11-29T23:00:00.000Z",
      occurrence: {
        reading: "occurrence",
        actionable: true,
        because: "2 days, no fact says otherwise",
      },
    });
    const run = event({
      startTime: "2026-12-04T17:00:00.000Z",
      endTime: "2026-12-20T23:00:00.000Z",
      occurrence: {
        reading: "run",
        actionable: true,
        because: "a fact states 2026-12-04 to 2026-12-20 as one range",
      },
    });
    expect(readWhen(market, TODAY).span).toBeUndefined();
    expect(readWhen(run, TODAY).span).toBeUndefined();
  });
});
