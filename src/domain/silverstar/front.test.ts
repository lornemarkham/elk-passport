import { describe, expect, it } from "vitest";
import { checkChallengeText } from "@/domain/snow/challenges";
import {
  MOUNTAIN_QUESTIONS,
  calendar,
  challengeOfDay,
  challengeOfWeek,
  dateNightIdeas,
  eatAndApres,
  hiddenGems,
  momentAt,
  pubs,
  pulseHref,
} from "./front";
import { EMPTY_PLAN, decodePlan, encodePlan, planHref, withStop } from "./plan";
import { pool } from "./pool.test-helper";
import { seriesKey } from "./series";
import { villageStops } from "./stops";

const stops = villageStops(pool);

describe("the moment the page leads with", () => {
  it("is first chair in the morning, the hill by day, last call at four, tonight after six", () => {
    expect(momentAt(7 * 60)).toBe("first-chair");
    expect(momentAt(12 * 60)).toBe("on-the-hill");
    expect(momentAt(16 * 60)).toBe("last-call");
    expect(momentAt(19 * 60)).toBe("tonight");
    expect(momentAt(1 * 60)).toBe("tonight");
  });
});

describe("what's on, from Atlas's dated stops", () => {
  it("shows each series once per row, with how many more dates it has", () => {
    const cal = calendar(stops, "2026-12-01");
    for (const row of [cal.today, cal.weekend, cal.soon]) {
      const keys = row.map((h) => seriesKey(h.stop.title));
      expect(new Set(keys).size).toBe(keys.length);
    }
    const night = [...cal.weekend, ...cal.soon].find((h) =>
      /night skiing/i.test(h.stop.title),
    );
    expect(night?.more).toBeGreaterThan(0);
  });

  it("never offers a past date, and soon never repeats the weekend", () => {
    const today = "2026-12-10";
    const cal = calendar(stops, today);
    for (const h of [...cal.today, ...cal.weekend, ...cal.soon])
      expect(h.stop.when.day! >= today).toBe(true);
    const weekend = new Set(cal.weekend.map((h) => seriesKey(h.stop.title)));
    for (const h of cal.soon)
      expect(weekend.has(seriesKey(h.stop.title))).toBe(false);
  });

  it("calls tonight only what states an evening time, else names the next night", () => {
    // 2026-12-19: gingerbread at 17:30 and the snowcat dinner at 17:00.
    const busy = calendar(stops, "2026-12-19");
    expect(busy.tonight.length).toBeGreaterThan(0);
    for (const h of busy.tonight)
      expect(
        (h.stop.when.startMin ?? 0) >= 17 * 60 ||
          (h.stop.when.endMin ?? 0) > 18 * 60,
      ).toBe(true);
    expect(busy.nextNight).toBeUndefined();
    // A Monday with nothing dated: the next evening is named instead.
    const quiet = calendar(stops, "2026-12-14");
    if (quiet.tonight.length === 0) {
      expect(quiet.nextNight).toBeDefined();
      expect(quiet.nextNight!.stop.when.day! > "2026-12-14").toBe(true);
      expect(quiet.nextNight!.stop.when.startMin! >= 17 * 60).toBe(true);
    }
  });
});

describe("eat & après, gems and date night", () => {
  it("lists only venues that are there every day, pubs first", () => {
    const eat = eatAndApres(stops);
    expect(eat.length).toBeGreaterThan(0);
    for (const s of eat) {
      expect(s.nature).toBe("venue");
      expect(["dining", "drinks"]).toContain(s.type);
    }
    const firstDining = eat.findIndex((s) => s.type === "dining");
    const lastPub = eat.map((s) => s.type).lastIndexOf("drinks");
    if (firstDining >= 0 && lastPub >= 0)
      expect(lastPub).toBeLessThan(firstDining);
    for (const s of pubs(stops)) expect(s.type).toBe("drinks");
  });

  it("picks gems beyond the lifts and pubs, the same for everyone on a day", () => {
    const a = hiddenGems(stops, "2026-12-14");
    expect(a.length).toBeGreaterThan(0);
    for (const s of a) {
      expect(s.nature).toBe("venue");
      expect(["dining", "drinks", "stay", "event", "skiing"]).not.toContain(
        s.type,
      );
    }
    expect(hiddenGems(stops, "2026-12-14").map((s) => s.id)).toEqual(
      a.map((s) => s.id),
    );
  });

  it("offers date-night ideas only from the guide's own reading, each series once, none past", () => {
    const ideas = dateNightIdeas(stops, "2026-12-14");
    for (const s of ideas) {
      expect(s.dateNight).toBe(true);
      if (s.when.day) expect(s.when.day >= "2026-12-14").toBe(true);
    }
    const keys = ideas.map((s) => seriesKey(s.title));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("challenges and Pulse", () => {
  it("draws the day's and the week's challenge from Snow Day's safe catalogue, for everyone", () => {
    for (const d of ["2026-12-14", "2026-12-15", "2027-01-02"]) {
      const day = challengeOfDay(d);
      const week = challengeOfWeek(d);
      for (const c of [day, week]) {
        expect(checkChallengeText(c.title).ok).toBe(true);
        expect([undefined, "beginner"]).toContain(c.minAbility);
        expect(c.safety.length).toBeGreaterThan(0);
      }
      expect(week.category).not.toBe(day.category);
    }
    // A week's challenge holds Monday to Sunday.
    expect(challengeOfWeek("2026-12-15").id).toBe(
      challengeOfWeek("2026-12-14").id,
    );
  });

  it("asks the mountain safe questions through People's Pulse's own create page", () => {
    for (const q of MOUNTAIN_QUESTIONS) {
      expect(checkChallengeText(q).ok).toBe(true);
      const u = new URL(pulseHref(q), "https://gohaveaday.com");
      expect(u.pathname).toBe("/labs/pulse/new");
      expect(u.searchParams.get("q")).toBe(q);
    }
  });
});

describe("one SilverStar day for the front page and the guide", () => {
  it("adds a stop once, dated by the day, its own date or today", () => {
    const s = stops.find((x) => x.when.day)!;
    const p = withStop(EMPTY_PLAN, s, "2026-12-01");
    expect(p.date).toBe(s.when.day);
    expect(withStop(p, s, "2026-12-01")).toBe(p);
    const venue = stops.find((x) => !x.when.day)!;
    expect(withStop(EMPTY_PLAN, venue, "2026-12-01").date).toBe("2026-12-01");
  });

  it("opens the guide on the same day the link carries", () => {
    const p = withStop(EMPTY_PLAN, stops[0]!, "2026-12-01");
    const u = new URL(planHref(p), "https://gohaveaday.com");
    expect(u.pathname).toBe("/snow/silverstar/explore");
    expect(u.hash).toBe("#my-day");
    expect(decodePlan(u.searchParams.get("plan"))).toEqual(
      decodePlan(encodePlan(p)),
    );
  });
});
