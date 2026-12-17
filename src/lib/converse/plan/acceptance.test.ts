// @vitest-environment node
import { describe, expect, it } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";
import { planTurn, type PlanAnswer } from "./answer";
import { isLodging } from "./stay";
import { scopeFor } from "./scopes";
import { EMPTY_REQUEST } from "./request";
import { readRequest } from "./read";

/**
 * **The M2011 acceptance sentence**, on the committed SilverStar corpus (the
 * production Atlas read of 2026-11-29), by rules alone — the floor under any
 * model. Each assertion is one of the production failures.
 */
const SAID =
  "Two adults skiing at SilverStar on December 19, 2026, from 8am to 7pm. Coffee before 9am, skiing until 1pm, late lunch at 1:30pm, drinks at Long John's at 4pm. Compare staying at Bulldog Friday night versus driving up Saturday morning.";

const plan = (said: string, pageDate = "2026-12-18"): Promise<PlanAnswer> =>
  planTurn({
    said,
    history: [],
    prior: EMPTY_REQUEST,
    scope: scopeFor("silverstar", "snow")!,
    theme: "snow",
    today: "2026-12-16",
    pageDate,
    pool,
  });

describe("the acceptance sentence, planned from Atlas's records", () => {
  it("is Saturday December 19, whatever day the page was showing", async () => {
    for (const page of ["2026-12-16", "2026-12-18", "2026-12-19"]) {
      const a = await plan(SAID, page);
      expect(a.date).toBe("2026-12-19");
      expect(a.dateLabel).toMatch(/^Saturday, Dec(ember)? 19/);
      expect(a.dateFromWords).toBe(true);
    }
  });

  it("keeps the 8am–7pm window, not the 9am–noon of the fault", async () => {
    const a = await plan(SAID);
    expect(a.request.from).toBe(8 * 60);
    expect(a.request.to).toBe(19 * 60);
    expect(a.window).toEqual({ from: "8:00 a.m.", to: "7:00 p.m." });
    expect(a.request.hours).toBeUndefined();
  });

  it("puts coffee before 9, skiing to 1, lunch at 1:30 and drinks at 4", async () => {
    const a = await plan(SAID);
    const at = (label: string) => a.stops.find((s) => s.label === label);
    expect(at("Coffee")?.startMin).toBeLessThan(9 * 60);
    expect(a.own).toEqual([
      expect.objectContaining({ label: "On the hill", to: "1:00 p.m." }),
    ]);
    expect(at("Lunch")?.startMin).toBe(13 * 60 + 30);
    expect(at("Lunch")?.timeSaid).toBe(true);
    expect(at("Après")?.startMin).toBe(16 * 60);
    // No lunch at 11:05, and nothing scheduled while they are on the hill.
    for (const s of a.stops)
      if (s.label !== "Coffee")
        expect(s.startMin).toBeGreaterThanOrEqual(13 * 60);
  });

  it("goes to Long John's, the place they named", async () => {
    const a = await plan(SAID);
    const pub = a.stops.find((s) => s.label === "Après")!;
    expect(a.cards[pub.id]?.title).toBe("Long Johns Pub");
    expect(pub.asked).toBe("Long John's");
  });

  it("says plainly when a named place is not in Atlas, and doesn't invent it", async () => {
    const a = await plan(
      "Skiing Saturday Dec 19, drinks at Moose Jaw Tavern at 4pm",
    );
    expect(a.notes.join(" ")).toMatch(/no place called "Moose Jaw Tavern"/);
    expect(
      a.stops.some((s) => /Moose Jaw/.test(a.cards[s.id]?.title ?? "")),
    ).toBe(false);
  });

  it("compares staying at the Bulldog Hotel with driving up, from Atlas facts only", async () => {
    const a = await plan(SAID);
    const c = a.comparison!;
    expect(c).toBeDefined();
    expect(c.lodging.map((l) => l.title)).toEqual(["The Bulldog Hotel"]);
    expect(c.options[0]!.label).toMatch(
      /Stay Friday, Dec 18 at The Bulldog Hotel/,
    );
    expect(c.options[1]!.label).toMatch(/Drive up Saturday morning/);
    // Nothing Atlas doesn't hold is stated: it is listed as unavailable.
    expect(c.unavailable.join(" ")).toMatch(/room rate|room free|Check-in/);
    expect(a.notes.join(" ")).toMatch(/Not in Atlas:/);
    expect(c.options[1]!.points.join(" ")).toMatch(/didn't say where/);
  });

  it("never offers a snowcat dinner tour, a café or a pub as a place to sleep", async () => {
    expect(
      isLodging(
        "Paradise Camp Snowcat Dinner Tour (February 19)",
        "Dinner tour",
      ),
    ).toBe(false);
    expect(isLodging("Paradise Lodge", "restaurant")).toBe(false);
    expect(isLodging("Bulldog Grand Cafe", "café")).toBe(false);
    expect(isLodging("The Bulldog Hotel", "hotel")).toBe(true);
    const a = await plan(
      "Compare staying the night before with driving up Saturday Dec 19, skiing",
    );
    for (const l of a.comparison?.lodging ?? [])
      expect(l.title).not.toMatch(/snowcat|tour|dinner/i);
  });

  it("reads the same facts from different wording", () => {
    const r = readRequest(
      "Saturday the 19th: ski 8:30–4, lunch at noon, dinner at Raven Ridge Grill at 6pm",
      { today: "2026-12-16", pageDate: "2026-12-16" },
    );
    expect(r.from).toBe(8 * 60 + 30);
    expect(r.to).toBe(16 * 60);
    expect(r.mealAt?.lunch).toBe(12 * 60);
    expect(r.named?.[0]).toMatchObject({
      name: "Raven Ridge Grill",
      meal: "dinner",
      at: 18 * 60,
    });
  });
});
