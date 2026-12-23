import { describe, expect, it } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";
import { villageStops, type Stop } from "@/domain/silverstar/stops";
import { DESTINATIONS, destinationById } from "./destinations";
import {
  allEats,
  cardWhen,
  christmasOn,
  dayIdeas,
  eatAndDrink,
  inChristmasSeason,
  offBeaten,
  sharedPictures,
  thingsToDo,
  whatsOn,
} from "./home";

const silverstar = destinationById("silverstar")!;
const bigWhite = destinationById("big-white")!;
const stops = villageStops(pool, {
  origin: silverstar.centre,
  withinKm: silverstar.withinKm,
});

/** A stop as Atlas might give one, for the cases the fixture lacks. */
const mk = (p: Partial<Stop> & Pick<Stop, "id" | "title">): Stop => ({
  kind: "Place",
  type: "dining",
  nature: "venue",
  description: "",
  km: 0.4,
  at: { lat: 49.718, lng: -118.93 },
  setting: "unknown",
  kids: "unknown",
  dateNight: false,
  familyFit: false,
  cost: "unknown",
  when: {},
  unknown: [],
  ...p,
});

describe("one template, every mountain", () => {
  it("configures SilverStar and Big White, each with its own photo, colour and circle", () => {
    expect(DESTINATIONS.map((d) => d.id)).toEqual([
      "silverstar",
      "big-white",
      "winter-park",
    ]);
    expect(silverstar.hero).not.toBe(bigWhite.hero);
    expect(silverstar.accent).not.toBe(bigWhite.accent);
    expect(bigWhite.centre.latitude).toBeLessThan(silverstar.centre.latitude);
    // Big White has no village guide yet, so nothing offers the guide's day.
    expect(bigWhite.guide).toBeUndefined();
    expect(silverstar.guide).toBe("/snow/silverstar/explore");
  });

  it("reads nothing from SilverStar's village for Big White", () => {
    const bw = villageStops(pool, {
      origin: bigWhite.centre,
      withinKm: bigWhite.withinKm,
    });
    expect(bw).toHaveLength(0);
    expect(stops.length).toBeGreaterThan(50);
  });
});

describe("C. what's happening", () => {
  it("answers today, tomorrow, this weekend and upcoming, and never offers a past date", () => {
    const tabs = whatsOn(stops, "2026-12-01");
    expect(tabs.map((t) => t.id)).toEqual([
      "today",
      "tomorrow",
      "weekend",
      "upcoming",
    ]);
    for (const t of tabs)
      for (const h of t.rows)
        expect(h.stop.when.day! >= "2026-12-01").toBe(true);
    const seen = tabs.flatMap((t) => t.rows.map((h) => h.stop.id));
    expect(new Set(seen).size).toBe(seen.length);
  });

  it("puts tomorrow's events under Tomorrow", () => {
    const s = [
      mk({
        id: "a",
        title: "Torchlight",
        type: "event",
        nature: "event",
        when: { day: "2026-12-17" },
      }),
      mk({
        id: "b",
        title: "Old fireworks",
        type: "event",
        nature: "event",
        when: { day: "2026-12-05" },
      }),
    ];
    const tabs = whatsOn(s, "2026-12-16");
    expect(tabs[1]!.rows.map((h) => h.stop.id)).toEqual(["a"]);
    expect(tabs.flatMap((t) => t.rows).some((h) => h.stop.id === "b")).toBe(
      false,
    );
  });

  it("lists current Christmas events in season and drops expired ones", () => {
    const s = [
      mk({
        id: "x1",
        title: "Santa Ski Day",
        type: "event",
        nature: "event",
        when: { day: "2026-12-24" },
      }),
      mk({
        id: "x2",
        title: "Fireworks at Big White",
        type: "event",
        nature: "event",
        when: { day: "2026-12-05" },
      }),
      mk({
        id: "x3",
        title: "Paint & Sip",
        type: "art",
        nature: "event",
        when: { day: "2026-12-20" },
      }),
    ];
    expect(christmasOn(s, "2026-12-16").map((h) => h.stop.id)).toEqual(["x1"]);
    expect(christmasOn(s, "2026-02-01")).toEqual([]);
    expect(inChristmasSeason("2027-01-03")).toBe(true);
    expect(inChristmasSeason("2027-01-04")).toBe(false);
  });
});

describe("D. things to do", () => {
  it("shows only activities Atlas holds a record for on this mountain", () => {
    const groups = thingsToDo(stops, silverstar, "2026-12-01");
    expect(groups.length).toBeGreaterThan(0);
    for (const g of groups) expect(g.rows.length).toBeGreaterThan(0);
    const s = [mk({ id: "t", title: "Tube Town", type: "tubing" })];
    expect(
      thingsToDo(s, bigWhite, "2026-12-01").map((g) => g.activity.id),
    ).toEqual(["tubing"]);
  });

  it("files a ski lesson under Lessons, not Skiing", () => {
    const s = [
      mk({ id: "l", title: "Kids ski school lessons", type: "skiing" }),
    ];
    const ids = thingsToDo(s, silverstar, "2026-12-01").map(
      (g) => g.activity.id,
    );
    expect(ids).toContain("lessons");
    expect(ids).not.toContain("ski");
  });
});

describe("E. eat, drink & après", () => {
  it("groups venues by the meal a visitor means, and keeps dated dinners apart", () => {
    const s = [
      mk({ id: "c", title: "Bugaboos Bakery Café" }),
      mk({ id: "p", title: "Pizza Gratta" }),
      mk({
        id: "r",
        title: "La Stella",
        description: "Family-friendly Italian restaurant",
      }),
      mk({ id: "b", title: "The Red Antler", type: "drinks" }),
      mk({
        id: "d",
        title: "Snowcat Dinner Tour",
        nature: "event",
        when: { day: "2026-12-18" },
      }),
      mk({
        id: "old",
        title: "Snowcat Dinner Tour",
        nature: "event",
        when: { day: "2026-12-01" },
      }),
    ];
    const g = eatAndDrink(s, "2026-12-16");
    const of = (id: string) =>
      g.find((x) => x.id === id)?.rows.map((h) => h.stop.id);
    expect(of("coffee")).toEqual(["c"]);
    expect(of("lunch")).toEqual(["p"]);
    expect(of("dinner")).toEqual(["r"]);
    expect(of("apres")).toEqual(["b"]);
    expect(of("experiences")).toEqual(["d"]);
    expect(allEats(g.filter((x) => x.id !== "experiences"))).toHaveLength(4);
  });
});

describe("F–G. off the beaten path and make it a day", () => {
  it("offers a handful of quieter corners", () => {
    expect(offBeaten(stops, "2026-12-01").length).toBeGreaterThan(0);
  });

  it("opens existing planning: a crew day for this mountain, Date Night, Christmas in season", () => {
    const eat = eatAndDrink(stops, "2026-12-16");
    const ideas = dayIdeas(stops, bigWhite, "2026-12-16", eat);
    expect(ideas.map((i) => i.id)).toEqual([
      "first-to-last",
      "family",
      "apres",
      "date",
      "no-ski",
      "christmas",
    ]);
    expect(ideas[0]!.href).toMatch(/^\/snow\/new\?mountain=big-white/);
    expect(ideas.find((i) => i.id === "date")!.href).toBe("/datenight");
    expect(ideas.find((i) => i.id === "christmas")!.href).toBe(
      "/christmas?at=big-white",
    );
    expect(
      dayIdeas(stops, bigWhite, "2026-03-01", eat).some(
        (i) => i.id === "christmas",
      ),
    ).toBe(false);
  });
});

describe("the card's own line", () => {
  it("never pastes a venue's hours onto the card", () => {
    const v = mk({
      id: "v",
      title: "Bulldog",
      when: { hours: ["Mon Closed; Tue Closed; Wed 4 pm – 9 pm; …"] },
    });
    expect(cardWhen(v, "2026-12-16")).toBe("In the village");
    const e = mk({
      id: "e",
      title: "Torchlight",
      nature: "event",
      when: { day: "2026-12-17", startMin: 18 * 60 + 30 },
    });
    expect(cardWhen(e, "2026-12-16")).toBe("Tomorrow · 6:30 p.m.");
  });

  it("treats a picture Atlas gave to many records as no picture of the thing", () => {
    const pic = { src: "https://x/village.jpg", alt: "", label: undefined };
    const s = ["a", "b", "c"].map((id) =>
      mk({ id, title: id, picture: pic as Stop["picture"] }),
    );
    expect([...sharedPictures(s)]).toEqual(["https://x/village.jpg"]);
    expect(sharedPictures(s.slice(0, 2)).size).toBe(0);
  });
});
