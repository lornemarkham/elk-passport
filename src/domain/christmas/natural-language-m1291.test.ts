import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { townById } from "@/domain/discovery/towns";
import { pool as silverStarPool } from "@/domain/silverstar/pool.test-helper";
import { SEED } from "./lights/seed";
import { leg } from "./lights/tour";
import { visible } from "./lights/model";
import { readRequest } from "./request";
import { planItinerary, routeOf, type Itinerary } from "./itinerary";

/**
 * **M1291 — natural-language adventure accuracy**, on the owner's exact test
 * request. The plan chose two Vernon bakeries and drove 47.4 km: it planned
 * from the town the page happened to show, never read "the Red Antler" as a
 * place somebody named, and did not count the way home.
 *
 * Atlas: the SilverStar pool read from production on 2026-11-29 (the Red
 * Antler is there, a pub, with no hours) plus the Vernon corpus read on
 * 2026-11-14 (the bakeries) and the lights map's seed. "Today" is the
 * Monday after, 2026-11-30.
 */
const TODAY = "2026-11-30";
const SAY =
  "Plan a Christmas date night for two on December 5. Starting at SilverStar at 4 pm. Dinner at the Red Antler, Christmas lights and hot chocolate. Home by 10 pm. Keep driving to a minimum.";

const vernonCorpus = (name: string) =>
  JSON.parse(
    gunzipSync(
      readFileSync(
        resolve(
          __dirname,
          `../../../docs/product/christmas/verification/${name}`,
        ),
      ),
    ).toString("utf8"),
  ).candidates.map(candidateToExperience);

/** Full records with published hours (the 2026-10-24 stand-in). */
const WITH_HOURS = vernonCorpus("atlas-candidates-2026-10-24.json.gz");
const EXPERIENCES = [
  ...silverStarPool,
  ...vernonCorpus("atlas-candidates-2026-11-14.json.gz"),
  ...WITH_HOURS,
];
const PINS = visible(
  { pins: SEED },
  { key: null, reviewer: false },
  new Date("2026-11-30T20:00:00Z"),
);

function plan(
  say: string,
  at: string,
  experiences: typeof EXPERIENCES = EXPERIENCES,
): Itinerary {
  const t = townById(at)!;
  return planItinerary(readRequest(say, TODAY), {
    experiences,
    pins: PINS,
    origin: {
      id: t.id,
      name: t.name.replace(/,\s*BC$/, ""),
      latitude: t.latitude,
      longitude: t.longitude,
    },
    today: TODAY,
  });
}

const stop = (p: Itinerary, need: string) =>
  p.stops.find((s) => s.need === need)!;

describe("the owner's exact request, read", () => {
  const r = readRequest(SAY, TODAY);

  it("reads what was required", () => {
    expect(r.day).toBe("2026-12-05");
    expect(r.at).toBe("silverstar");
    expect(r.start).toBe(16 * 60);
    expect(r.homeBy).toBe(22 * 60);
    expect(r.party).toBe("couple");
    expect(r.people).toBe(2);
    expect(r.needs.map((n) => n.need).sort()).toEqual([
      "coffee",
      "dinner",
      "lights",
    ]);
    expect(r.needs.every((n) => n.said)).toBe(true);
  });

  it("reads the venue as named — a requirement", () => {
    expect(r.needs.find((n) => n.need === "dinner")?.venue).toBe("Red Antler");
    expect(r.needs.find((n) => n.need === "lights")?.venue).toBeUndefined();
  });

  it("reads 'keep driving to a minimum' as a preference, not a walk", () => {
    expect(r.minimiseDriving).toBe(true);
    expect(r.mode).toBe("drive");
  });
});

describe("venue names are read carefully", () => {
  const venue = (say: string, need = "dinner") =>
    readRequest(say, TODAY).needs.find((n) => n.need === need)?.venue;
  it("takes a name up to the next part", () => {
    expect(venue("Dinner at Bugaboos Bakery Café and then the lights")).toBe(
      "Bugaboos Bakery Café",
    );
    expect(venue("Hot chocolate at Tube Town, then dinner", "coffee")).toBe(
      "Tube Town",
    );
  });
  it("does not take a time, a town or home for a venue", () => {
    expect(venue("Dinner at 6 and the lights")).toBeUndefined();
    expect(venue("Dinner at Silver Star and the lights")).toBeUndefined();
    expect(venue("Dinner and the lights, home by 9")).toBeUndefined();
  });
  it("marks a lower-case name loose", () => {
    const n = readRequest("dinner at the red antler", TODAY).needs[0]!;
    expect(n.venue).toBe("red antler");
    expect(n.loose).toBe(true);
  });
});

describe("the owner's exact request, planned", () => {
  const p = plan(SAY, "silverstar");

  it("puts dinner at the Red Antler — never a bakery", () => {
    const dinner = stop(p, "dinner");
    expect(dinner.status).toBe("planned");
    expect(dinner.place?.title).toBe("The Red Antler");
    expect(dinner.venue).toBe("Red Antler");
    expect(dinner.notes.join(" ")).toMatch(/asked for The Red Antler by name/);
    const titles = p.stops.flatMap((s) => [
      s.place?.title,
      ...(s.displays ?? []).map((d) => d.title),
    ]);
    expect(titles.join("|")).not.toMatch(/bakery|bugaboo/i);
  });

  it("plans every part, all at Silver Star, with hot chocolate before dinner", () => {
    expect(p.unresolved).toBe(0);
    expect(p.stops.map((s) => s.need)).toEqual(["coffee", "dinner", "lights"]);
    for (const s of p.stops) expect(s.place?.where ?? "").not.toMatch(/Vernon/);
    // Started at four: a hot chocolate, then dinner — not dinner at four.
    expect(stop(p, "coffee").time).toBe(16 * 60);
    expect(stop(p, "dinner").time).toBeGreaterThanOrEqual(16 * 60 + 30);
    expect(stop(p, "lights").time).toBeGreaterThanOrEqual(17 * 60);
    expect(p.leaveAt).toBeLessThanOrEqual(16 * 60);
    expect(p.leaveAt).toBeGreaterThan(15 * 60 + 40);
  });

  it("minimises driving — a few kilometres, not forty-seven", () => {
    expect(p.km).toBeLessThan(6);
    for (const s of p.stops) expect(s.place?.km ?? 0).toBeLessThanOrEqual(2);
    expect(p.notices.join(" ")).toMatch(/Driving kept short/);
  });

  it("counts the way home, and is home by ten", () => {
    expect(p.returnTrip).toBeDefined();
    expect(p.returnTrip!.arrive).toBeLessThanOrEqual(22 * 60);
    expect(p.homeBy).toMatch(/^Home by 10 pm/);
    expect(p.homeBy).toMatch(/back in Silver Star/);
    expect(p.notices.join(" ")).toMatch(/“Home” is taken to be Silver Star/);
  });

  it("says what it could not verify rather than implying it", () => {
    // Atlas holds no hours for the Red Antler: said, in the plan and the stop.
    expect(stop(p, "dinner").place?.hours).toMatch(/not listed/i);
    expect(stop(p, "dinner").notes.join(" ")).toMatch(/no opening hours/);
    expect(p.notices.join(" ")).toMatch(/no opening hours for .*Red Antler/);
  });

  it("keeps the map and the itinerary in agreement", () => {
    const route = routeOf(p);
    // Start, every place in the order visited, the way back.
    expect(route[0]!.at).toEqual({
      lat: p.from.latitude,
      lng: p.from.longitude,
    });
    expect(route.at(-1)!.at).toEqual(route[0]!.at);
    const visited = p.stops.flatMap((s) =>
      (s.displays ?? (s.place ? [s.place] : [])).map((d) => d.title),
    );
    expect(route.slice(1, -1).map((x) => x.label)).toEqual(visited);
    // The distance shown is the distance of the route drawn.
    let km = 0;
    for (let i = 1; i < route.length; i++)
      km += leg(route[i - 1]!.at, route[i]!.at, "drive").km;
    expect(Math.abs(km - p.km)).toBeLessThan(0.6);
  });
});

describe("a named venue is never silently substituted", () => {
  it("keeps the Red Antler even when the page started from Vernon", () => {
    const p = plan(SAY, "vernon");
    const dinner = stop(p, "dinner");
    expect(dinner.place?.title).toBe("The Red Antler");
    // The preference could not be met, and the plan says so.
    expect(dinner.place!.km!).toBeGreaterThan(10);
    expect(p.notices.join(" ")).toMatch(
      /You said you'd start at Silver Star; this plan is measured from Vernon/,
    );
    expect(p.notices.join(" ")).toMatch(/Driving isn't short here/);
  });

  it("says so when Atlas holds no such place, and offers — not chooses — others", () => {
    const p = plan(
      "Plan a Christmas date night on December 5, starting at SilverStar at 4 pm. Dinner at The Gilded Moose and the lights.",
      "silverstar",
    );
    const dinner = stop(p, "dinner");
    expect(dinner.status).toBe("unresolved");
    expect(dinner.place).toBeUndefined();
    expect(dinner.reason).toMatch(/no place called “Gilded Moose”/);
    expect(dinner.reason).toMatch(/won't put another place in its place/);
    expect(dinner.nearest).toBeDefined();
    expect(p.unresolved).toBe(1);
  });

  it("says so when the venue is closed that day by its own hours", () => {
    const p = plan(
      "Dinner at The Boarding House Cafe on December 6, starting at Vernon at 4 pm.",
      "vernon",
      WITH_HOURS,
    );
    const dinner = stop(p, "dinner");
    expect(dinner.status).toBe("unresolved");
    expect(dinner.reason).toMatch(/closed Sunday, by its own hours/);
  });

  it("says so when it closes before you would arrive", () => {
    const p = plan(
      "Dinner at The Boarding House Cafe on December 5, starting at Vernon at 5 pm.",
      "vernon",
      WITH_HOURS,
    );
    const dinner = stop(p, "dinner");
    expect(dinner.status).toBe("unresolved");
    expect(dinner.reason).toMatch(/closes at 5 pm.*before you'd get there/);
  });

  it("reads a lower-case name that matches nothing as a plain part", () => {
    const p = plan(
      "dinner at the market on December 5 starting at SilverStar at 4 pm",
      "silverstar",
    );
    expect(stop(p, "dinner").status).toBe("planned");
  });
});
