import { describe, expect, it } from "vitest";
import { AIMED_AT_CHILDREN, answer, findsIn, readAsk } from "./discover";
import type { Experience } from "@/domain/experience/types";
import { townById } from "@/domain/discovery/towns";
import { featuredFor } from "./featured";

/** QA-0e0a879c60d56011 / QA-5481866185328e7a. */
const t = townById("vernon")!;
const base = {
  kind: "Event",
  slug: "x",
  shortDescription: "Christmas lights and market",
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
  startTime: "2026-12-05T18:00:00-08:00",
  endTime: "2026-12-05T21:00:00-08:00",
  timePrecision: "minute",
  occurrence: { reading: "occurrence", actionable: true },
  geography: {
    state: "observed",
    coordinates: [t.longitude, t.latitude],
    coordinatesBasis: "observed",
    area: { id: t.area.toLowerCase(), name: t.area },
  },
} as unknown as Experience;
const ev = (title: string) => ({ ...base, id: title, title }) as Experience;

describe("a couple is not offered children's events", () => {
  it("matches titles aimed at children, not ordinary ones", () => {
    expect(AIMED_AT_CHILDREN.test("Light Up: Santa Photos")).toBe(true);
    expect(AIMED_AT_CHILDREN.test("Christmas Story Time")).toBe(true);
    expect(AIMED_AT_CHILDREN.test("Light Up Christmas Artisan Market")).toBe(
      false,
    );
  });
  const finds = findsIn(
    [ev("Light Up: Santa Photos"), ev("Light Up Christmas Artisan Market")],
    "2026-11-30",
  );
  const titles = (q: string) =>
    answer(finds, readAsk(Object.fromEntries(new URLSearchParams(q))), {
      today: "2026-11-30",
    })
      .shelves.flatMap((s) => s.finds)
      .map((f) => f.experience.title);
  it("sets Santa Photos aside for a couple and says so", () => {
    expect(titles("at=vernon&who=couple")).not.toContain(
      "Light Up: Santa Photos",
    );
    const a = answer(
      finds,
      readAsk(Object.fromEntries(new URLSearchParams("at=vernon&who=couple"))),
      { today: "2026-11-30" },
    );
    expect(a.removed.children).toBe(1);
  });
  it("keeps it for a family", () => {
    expect(titles("at=vernon&who=family")).toContain("Light Up: Santa Photos");
  });
});

describe("featured events answering a free weekend ask", () => {
  it("includes the free Bethlehem Star for a family's free weekend", () => {
    const ask = readAsk(
      Object.fromEntries(
        new URLSearchParams(
          "at=vernon&who=family&budget=free&when=weekend&ages=4,7",
        ),
      ),
    );
    const f = featuredFor(new Date("2026-11-30T20:00:00Z"), {
      ...ask,
      from: "2026-12-05",
      to: "2026-12-06",
      themes: [],
    });
    expect(f.star?.title).toBe("Bethlehem Star");
  });
});

describe("featured events told to a couple (QA-ca6553f73d9e1e7d)", () => {
  const now = new Date("2026-12-05T18:00:00-08:00");
  const ask = { at: "vernon", km: 60, themes: [] as never[] };
  const blurb = (extra: object) =>
    featuredFor(now, { ...ask, ...extra }).tonight.find((e) =>
      e.title.includes("Light Up"),
    )?.blurb;
  it("keeps SilverStar Light Up for a couple, without the Santa photos", () => {
    const b = blurb({ party: "couple", ages: [] });
    expect(b).toBeDefined();
    expect(b).not.toMatch(/santa/i);
    expect(b).toMatch(/fireworks/i);
  });
  it("still tells a family about the Santa photos", () => {
    expect(blurb({ party: "family", ages: [5] })).toMatch(/santa photos/i);
    expect(blurb({ party: "couple", ages: [5] })).toMatch(/santa photos/i);
  });
});
