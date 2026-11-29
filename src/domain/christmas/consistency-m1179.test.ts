import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { townById } from "@/domain/discovery/towns";
import { findsIn, readAsk } from "./discover";
import { comingUp, finderData, viewOf } from "./finder";
import { addDays, presetDates } from "./when";

/**
 * **A Coming up card is in its "View all"** (M1179: Lake Country Star Light
 * Up showed in Tomorrow's row and not in View all tomorrow). The row is drawn
 * from the undated answer and the grid from a dated one, so the two can only
 * agree if the dated answer is complete and sorts events and seasonal
 * activities the same way. This builds a busy week — more finds than the
 * undated cap — and checks every preview card against its dated view.
 */

const TODAY = "2026-11-28";
const NOW = new Date("2026-11-29T03:00:00Z"); // Sat 7 pm Pacific

function placed(
  id: string,
  title: string,
  kmEast: number,
  over: Partial<Experience>,
): Experience {
  const t = townById("vernon")!;
  const dLng = kmEast / (111.32 * Math.cos((t.latitude * Math.PI) / 180));
  return {
    id,
    kind: "Event",
    slug: id,
    title,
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
    geography: {
      state: "observed",
      coordinates: [t.longitude + dLng, t.latitude],
      coordinatesBasis: "observed",
      area: { id: "okanagan", name: "Okanagan" },
    },
    occurrence: { reading: "occurrence", actionable: true },
    timePrecision: "minute",
    ...over,
  };
}

// Tomorrow is Sun Nov 29. 70 nearer light-ups the same night, and the
// Lake Country Star, the furthest, 24 km out.
const nearer = Array.from({ length: 70 }, (_, i) =>
  placed(`n${i}`, `Neighbourhood Light Up ${i}`, 1 + i * 0.1, {
    startTime: "2026-11-30T01:00:00.000Z",
    endTime: "2026-11-30T03:00:00.000Z",
  }),
);
const star = placed("star", "Lake Country Star Light Up", 24, {
  // A real picture: the row's order (picture before distance) leads with it;
  // the grid's order (distance first) puts it last, where a cap would cut it.
  heroMedia: { type: "image", src: "/star.jpg", alt: "" },
  startTime: "2026-11-30T01:00:00.000Z",
  endTime: "2026-11-30T02:00:00.000Z",
});
const rink = placed("rink", "Community Skating Rink", 3, {
  kind: "Place",
  description: "An outdoor Christmas skating rink.",
  occurrence: undefined,
  timePrecision: undefined,
  schedule: {
    stated: "unknown",
    onDate: {
      date: "2026-11-29",
      reading: "on",
      basis: "stated-hours",
      because: [],
    },
  } as Experience["schedule"],
});
const all = [...nearer, star, rink];

describe("Coming up and View all say the same thing (M1179)", () => {
  const ask = readAsk({ at: "vernon", km: "30" }, { today: TODAY });
  const finds = findsIn(all, TODAY, NOW);
  const undated = finderData(finds, ask, { today: TODAY, now: NOW });
  const preview = comingUp(undated, TODAY);

  it("draws its tomorrow row from events only", () => {
    expect(preview.tomorrow.length).toBeGreaterThan(0);
    for (const f of preview.tomorrow) expect(f.experience.kind).toBe("Event");
  });

  it("finds every previewed card in the dated View all", () => {
    for (const [id, days] of [
      ["tomorrow", { from: addDays(TODAY, 1), to: addDays(TODAY, 1) }],
      ["weekend", presetDates("weekend", TODAY)],
    ] as const) {
      const dated = finderData(
        finds,
        { ...ask, from: days.from, to: days.to },
        { today: TODAY, now: NOW },
      );
      const grid = viewOf(dated, [], days, TODAY);
      const shown = new Set(
        [grid.spotlight, ...grid.weekend, ...grid.around]
          .filter(Boolean)
          .map((f) => f!.experience.id),
      );
      for (const f of id === "tomorrow" ? preview.tomorrow : preview.weekend)
        expect(shown.has(f.experience.id), `${id}: ${f.experience.title}`).toBe(
          true,
        );
    }
  });

  it("keeps a seasonal activity out of the confirmed events", () => {
    const day = addDays(TODAY, 1);
    const dated = finderData(
      finds,
      { ...ask, from: day, to: day },
      { today: TODAY, now: NOW },
    );
    const grid = viewOf(dated, [], { from: day, to: day }, TODAY);
    const events = [grid.spotlight, ...grid.around].filter(Boolean);
    expect(events.map((f) => f!.experience.id)).not.toContain("rink");
    expect(grid.seasonal.map((f) => f.experience.id)).toContain("rink");
  });
});
