import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { townById } from "@/domain/discovery/towns";
import { statedHoursOn } from "@/domain/occasion/hours";
import { answer, findsIn, readAsk } from "./discover";

/**
 * **Tonight says when it is open** (M1448; customer QA run
 * 20261208T015920Z, "local-tonight" and "mobile-spontaneous").
 *
 * - QA-267edbaef93fec9c: Artsolutely read "Times not listed" while Atlas
 *   held "Mon- Fri: 9 am - 7 pm | Sat: 9 am - 5 pm | …".
 * - QA-09d4b210ae3e75f6: Kal Tire Place read "Seasonal — dates and hours
 *   not listed" while Atlas held "Monday - Thursday: 8:00 am-8:00 pm; …".
 * - QA-e5d0bc6372c5d353, QA-a7eca20238ef2c5e: two Kelowna events with no
 *   hours anywhere were offered for tonight as worth a 50 km drive.
 *
 * The statements below are the production Atlas payloads of 2026-12-08.
 */

const MONDAY = "2026-12-07";
// BC keeps UTC-7 all year from 2026 (`legalTime.ts`).
const SIX_PM = new Date("2026-12-08T01:00:00Z"); // Mon 18:00 in Vancouver

function exp(over: Partial<Experience>): Experience {
  return {
    id: over.id ?? over.title ?? "x",
    kind: "Place",
    slug: "x",
    title: "Somewhere",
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
    ...over,
  };
}

function near(kmEast: number, over: Partial<Experience>): Experience {
  const t = townById("vernon")!;
  const dLng = kmEast / (111.32 * Math.cos((t.latitude * Math.PI) / 180));
  return exp({
    geography: {
      state: "observed",
      coordinates: [t.longitude + dLng, t.latitude],
      coordinatesBasis: "observed",
      area: { id: t.area.toLowerCase(), name: t.area },
    },
    ...over,
  });
}

const EVERY_DAY = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const artsolutely = near(1, {
  id: "artsolutely",
  kind: "Event",
  title: "Artsolutely 21st Annual Holiday Artisan Market & Fundraiser",
  startTime: "2026-11-28T00:00:00.000Z",
  endTime: "2026-12-24T00:00:00.000Z",
  timePrecision: "day",
  occurrence: { reading: "occurrence", actionable: true },
  schedule: {
    stated: "stated",
    statements: [
      {
        text: "Hours: Open Daily Nov 28 to Dec 24. Mon- Fri: 9 am - 7 pm | Sat: 9 am - 5 pm | Sun: 11 am - 4 pm | Dec 24: 9 am - 1 pm",
        scope: "subject",
        weekdays: EVERY_DAY,
        between: { from: "11-28", to: "12-24" },
      },
    ],
  },
});

const kalTire = near(0.5, {
  id: "kal-tire",
  title: "Kal Tire Place",
  description:
    "An NHL sized arena. It provides skating, ringette, and hockey opportunities.",
  knowledge: {
    affordances: [{ name: "Skating", basis: "stated-activity" }],
  },
  schedule: {
    stated: "stated",
    statements: [
      {
        text: "Hours: Sunday: 8:00 am-4:00 pm; Monday - Thursday: 8:00 am-8:00 pm; Friday - Saturday: 8:00 am-4:00 pm",
        scope: "subject",
        weekdays: EVERY_DAY,
      },
    ],
    // Atlas reads the stated hours as covering the day asked about.
    onDate: { date: MONDAY, reading: "on", basis: "hours" },
  },
});

const onSaturday: Experience = {
  ...kalTire,
  schedule: {
    ...kalTire.schedule!,
    onDate: { date: "2026-12-12", reading: "on", basis: "hours" },
  },
};

const kelowna = (id: string, title: string) =>
  near(49, {
    id,
    kind: "Event",
    title,
    startTime: "2026-12-04T00:00:00.000Z",
    endTime: "2026-12-20T00:00:00.000Z",
    timePrecision: "day",
    occurrence: { reading: "occurrence", actionable: true },
  });

describe("statedHoursOn: a publisher's weekday runs and dates", () => {
  it("reads a weekday inside a run (Mon- Fri)", () => {
    expect(statedHoursOn(artsolutely, "2026-12-08")).toMatchObject({
      opens: 9 * 60,
      closes: 19 * 60,
    });
    expect(statedHoursOn(artsolutely, "2026-12-13")).toMatchObject({
      opens: 11 * 60,
      closes: 16 * 60,
    });
  });

  it("lets a named date win over its weekday, and honours the season", () => {
    expect(statedHoursOn(artsolutely, "2026-12-24")).toMatchObject({
      opens: 9 * 60,
      closes: 13 * 60,
    });
    expect(statedHoursOn(artsolutely, "2026-12-28")).toBeUndefined();
  });

  it("reads long weekday runs (Monday - Thursday, Friday - Saturday)", () => {
    expect(statedHoursOn(kalTire, "2026-12-08")?.closes).toBe(20 * 60);
    expect(statedHoursOn(kalTire, "2026-12-12")?.closes).toBe(16 * 60);
    expect(statedHoursOn(kalTire, "2026-12-13")?.closes).toBe(16 * 60);
  });

  it("returns nothing when nothing is stated", () => {
    expect(statedHoursOn(exp({}), MONDAY)).toBeUndefined();
  });
});

describe("tonight in Vernon within 10 km (local-tonight)", () => {
  const finds = findsIn(
    [
      artsolutely,
      kalTire,
      kelowna("bee", "Bee Merry & Bright Holiday Light Up"),
      kelowna("quails", "Holiday Celebration Tasting & Tour"),
    ],
    MONDAY,
    SIX_PM,
  );
  const tonight = (now: Date, today = MONDAY) =>
    answer(
      finds,
      readAsk({ at: "vernon", when: "tonight", km: "10" }, { today }),
      { today, now },
    );
  const ids = (a: ReturnType<typeof tonight>, shelf: string) =>
    a.shelves.find((s) => s.id === shelf)?.finds.map((f) => f.experience.id) ??
    [];

  it("prints the market's own hours for today, not 'Times not listed' (QA-267edbaef93fec9c)", () => {
    const f = finds.find((x) => x.experience.id === "artsolutely")!;
    expect(f.when.line).toBe(
      "Sat, Nov 28 – Thu, Dec 24 · Open today 9 am – 7 pm, by its own hours",
    );
    expect(f.when.line).not.toMatch(/not listed/i);
  });

  it("prints the arena's own hours for today, not 'dates and hours not listed' (QA-09d4b210ae3e75f6)", () => {
    const f = finds.find((x) => x.experience.id === "kal-tire")!;
    expect(f.when.line).toBe("Open today 8 am – 8 pm, by its own hours");
  });

  it("offers both at six, while their stated hours cover tonight", () => {
    expect(ids(tonight(SIX_PM), "near")).toEqual(
      expect.arrayContaining(["artsolutely", "kal-tire"]),
    );
  });

  it("does not offer the market in its last half hour, nor either after its close", () => {
    // 18:45: the market shuts at 7, the arena at 8.
    expect(ids(tonight(new Date("2026-12-08T01:45:00Z")), "near")).toEqual([
      "kal-tire",
    ]);
    const late = tonight(new Date("2026-12-08T03:30:00Z")); // 20:30
    expect(ids(late, "near")).toEqual([]);
    expect(late.removed).toMatchObject({ finished: 2 });
    // Saturday the arena closes at 4 pm.
    const saturday = answer(
      findsIn([onSaturday], "2026-12-12"),
      readAsk(
        { at: "vernon", when: "tonight", km: "10" },
        { today: "2026-12-12" },
      ),
      { today: "2026-12-12", now: new Date("2026-12-13T01:00:00Z") },
    );
    expect(ids(saturday, "near")).toEqual([]);
    expect(saturday.removed).toMatchObject({ finished: 1 });
  });

  it("does not offer a 50 km drive tonight to events with no hours anywhere (QA-e5d0bc6372c5d353, QA-a7eca20238ef2c5e)", () => {
    expect(ids(tonight(SIX_PM), "drive")).toEqual([]);
    // Any other night they are still worth the drive, dates and all.
    const weekend = answer(
      finds,
      readAsk({ at: "vernon", when: "weekend", km: "10" }, { today: MONDAY }),
      { today: MONDAY, now: SIX_PM },
    );
    expect(ids(weekend, "drive")).toEqual(
      expect.arrayContaining(["bee", "quails"]),
    );
  });
});

describe("statedCloseOn follows statedHoursOn (M1448 follow-up)", () => {
  it("reads weekday ranges for Open till", async () => {
    const { statedCloseOn } = await import("@/domain/occasion/hours");
    expect(statedCloseOn(artsolutely, "2026-12-08")?.minutes).toBe(19 * 60);
    expect(statedCloseOn(kalTire, "2026-12-12")?.minutes).toBe(16 * 60);
    expect(statedCloseOn(artsolutely, "2026-12-28")).toBeUndefined();
  });
});

describe("event page headline (QA-b4aa0778645b3f03)", () => {
  it("reads its date line through withTodaysHours, as the cards do", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync("src/app/christmas/event/[id]/page.tsx", "utf8");
    expect(page).toMatch(/withTodaysHours\(read, e, today\)/);
  });
});

describe("a Saturdays-only run is not on tonight (QA-f79aaa6869effe8a)", () => {
  const saturdays = near(2, {
    id: "saturdays",
    kind: "Event",
    title: "Downtown Vernon Christmas Saturdays",
    startTime: "2026-12-05T00:00:00.000Z",
    endTime: "2026-12-19T00:00:00.000Z",
    timePrecision: "day",
    occurrence: {
      weekdays: ["saturday"],
      reading: "recurring-in-run",
      actionable: true,
      because: "14 days, with a weekday pattern stated",
    },
  } as Partial<Experience>);
  const tonight = (today: string, now: Date) =>
    answer(
      findsIn([saturdays], today, now),
      readAsk({ at: "vernon", when: "tonight", km: "10" }, { today }),
      { today, now },
    );
  const offered = (a: ReturnType<typeof tonight>) =>
    a.shelves.flatMap((s) => s.finds.map((f) => f.experience.id));

  it("is not offered on a Wednesday evening", () => {
    expect(
      offered(tonight("2026-12-09", new Date("2026-12-10T02:30:00Z"))),
    ).toEqual([]);
  });

  it("is not offered on its Saturday either: no hours means nobody can know it is open (QA-cff28495261420ae)", () => {
    expect(
      offered(tonight("2026-12-12", new Date("2026-12-13T01:00:00Z"))),
    ).toEqual([]);
  });
});

describe("a dated run with no clock is not on tonight (QA-29cb7f444cce26f1)", () => {
  const sleigh = near(18, {
    id: "sleigh",
    kind: "Event",
    title: "Christmas Sleigh Rides",
    startTime: "2026-12-11T00:00:00.000Z",
    endTime: "2026-12-30T00:00:00.000Z",
    timePrecision: "day",
  } as Partial<Experience>);
  const ask = (when: string) =>
    answer(
      findsIn([sleigh], "2026-12-11", new Date("2026-12-12T01:00:00Z")),
      readAsk({ at: "vernon", when, km: "20" }, { today: "2026-12-11" }),
      { today: "2026-12-11", now: new Date("2026-12-12T01:00:00Z") },
    );
  const offered = (a: ReturnType<typeof ask>) =>
    a.shelves.flatMap((s) => s.finds.map((f) => f.experience.id));

  it("is left out of tonight, and kept for other days", () => {
    expect(offered(ask("tonight"))).toEqual([]);
    expect(offered(ask("tonight"))).not.toContain("sleigh");
    expect(offered(ask("weekend"))).toEqual(["sleigh"]);
  });
});

describe("a one-night listing stamped with a placeholder clock is not on tonight (M1771 follow-up)", () => {
  // Midnight to 11:59 p.m. Vancouver (UTC-7) on Sat Dec 12: minute precision
  // on paper, no time stated in fact. Card reads "Sat, Dec 12 · Time not listed".
  const concert = near(3, {
    id: "allen",
    kind: "Event",
    title: "Andrew Allen – All Hearts Come Home Christmas Concert",
    startTime: "2026-12-12T07:00:00.000Z",
    endTime: "2026-12-13T06:59:00.000Z",
    timePrecision: "minute",
  } as Partial<Experience>);
  const ask = (when: string) =>
    answer(
      findsIn([concert], "2026-12-12", new Date("2026-12-13T01:00:00Z")),
      readAsk({ at: "vernon", when, km: "10" }, { today: "2026-12-12" }),
      { today: "2026-12-12", now: new Date("2026-12-13T01:00:00Z") },
    );
  const offered = (a: ReturnType<typeof ask>) =>
    a.shelves.flatMap((s) => s.finds.map((f) => f.experience.id));

  it("is left out of tonight and kept for other days", () => {
    expect(offered(ask("tonight"))).toEqual([]);
    expect(offered(ask("weekend"))).toEqual(["allen"]);
  });
});
