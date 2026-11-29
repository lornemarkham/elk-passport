import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { townById } from "@/domain/discovery/towns";
import { diningNear } from "./nearby";

/**
 * **Make an evening of it** (M1179): no hour after which dinner counts, one
 * card for one restaurant, and a restaurant with no stated hours is offered
 * and says so.
 */
const vernon = townById("vernon")!;
const origin = { latitude: vernon.latitude, longitude: vernon.longitude };
const DAY = "2026-11-29"; // a Sunday

function restaurant(
  id: string,
  title: string,
  kmEast: number,
  hours?: string,
  over: Partial<Experience> = {},
): Experience {
  const dLng = kmEast / (111.32 * Math.cos((vernon.latitude * Math.PI) / 180));
  return {
    id,
    kind: "Place",
    slug: id,
    title,
    subtype: "Restaurant",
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
      coordinates: [vernon.longitude + dLng, vernon.latitude],
      coordinatesBasis: "observed",
      area: { id: "okanagan", name: "Okanagan" },
    },
    ...(hours
      ? {
          schedule: {
            stated: "stated",
            statements: [{ text: hours, scope: "subject" }],
          } as Experience["schedule"],
        }
      : {}),
    ...over,
  };
}

describe("dining near the day's plans", () => {
  const all = [
    restaurant("early", "Early Bistro", 1, "Sun: 11:00 AM – 7:00 PM"),
    restaurant("late", "Late Grill", 2, "Sun: 4:00 PM – 10:00 PM"),
    restaurant("shut", "Closed Sundays Kitchen", 1, "Sun: Closed"),
    restaurant("lunch", "Lunch Only Diner", 1, "Sun: 8:00 AM – 2:00 PM"),
    restaurant("nohours", "Corner Trattoria", 3),
    restaurant("far", "Far Bistro", 80, "Sun: 11:00 AM – 9:00 PM"),
  ];
  const got = diningNear(all, origin, 30, DAY);
  const ids = got.map((d) => d.experience.id);

  it("offers a restaurant that closes before eight — there is no 8 pm rule", () => {
    expect(ids).toContain("early");
  });

  it("drops what is shut that day, what closes before an evening, and what is too far", () => {
    expect(ids).not.toContain("shut");
    expect(ids).not.toContain("lunch");
    expect(ids).not.toContain("far");
  });

  it("offers a restaurant with no stated hours and says so, after those with hours", () => {
    const none = got.find((d) => d.experience.id === "nohours")!;
    expect(none.stated).toBe(false);
    expect(none.hours).toMatch(/not listed/i);
    expect(ids.indexOf("nohours")).toBeGreaterThan(ids.indexOf("late"));
  });

  it("says one restaurant once, keeping the record that holds the hours", () => {
    const twin = diningNear(
      [
        restaurant("a", "The Eatery Kitchen", 1),
        restaurant("b", "The Eatery Kitchen", 1.1, "Sun: 11:00 AM – 9:00 PM"),
      ],
      origin,
      30,
      DAY,
    );
    expect(twin.map((d) => d.experience.id)).toEqual(["b"]);
  });
});
