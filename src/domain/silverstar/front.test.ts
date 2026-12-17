import { describe, expect, it } from "vitest";
import { checkChallengeText } from "@/domain/snow/challenges";
import {
  MOUNTAIN_QUESTIONS,
  calendar,
  challengeOfDay,
  challengeOfWeek,
  crewDayHref,
  crewSeeds,
  dateNightIdeas,
  eatAndApres,
  hiddenGems,
  momentAt,
  pubs,
  pulseHref,
  seshDoor,
} from "./front";
import { momentFrom } from "@/domain/experience/moment";
import { SNOW_DAY, SNOW_LEAD, snowMomentAt } from "@/domain/snow/moment";
import { applyAction, newDay } from "@/domain/snow/day";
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

  it("follows the day the page shows, and never keeps a day already past (M1983)", () => {
    const venue = stops.find((x) => !x.when.day)!;
    const other = stops.find((x) => !x.when.day && x.id !== venue.id)!;
    expect(withStop(EMPTY_PLAN, venue, "2026-12-16", "2026-12-19").date).toBe(
      "2026-12-19",
    );
    const stale = {
      ...EMPTY_PLAN,
      date: "2026-12-01",
      items: [{ id: venue.id }],
    };
    expect(withStop(stale, other, "2026-12-16").date).toBe("2026-12-16");
    const saturday = {
      ...EMPTY_PLAN,
      date: "2026-12-19",
      items: [{ id: venue.id }],
    };
    expect(withStop(saturday, other, "2026-12-16").date).toBe("2026-12-19");
    expect(withStop(saturday, other, "2026-12-16", "2026-12-20").date).toBe(
      "2026-12-20",
    );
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

describe("the shared moment (M1898)", () => {
  it("reads a table in order and wraps the small hours to the night before", () => {
    const table = [
      [6 * 60, "night"],
      [12 * 60, "morning"],
    ] as const;
    expect(momentFrom(table, "night", 0)).toBe("night");
    expect(momentFrom(table, "night", 6 * 60)).toBe("morning");
    expect(momentFrom(table, "night", 23 * 60)).toBe("night");
  });

  it("gives Snow's front door and the mountain the same part of the day, every minute", () => {
    for (let m = 0; m < 24 * 60; m += 15)
      expect(snowMomentAt(m)).toBe(momentAt(m));
    expect(SNOW_DAY.map(([until]) => until)).toEqual([240, 600, 900, 1080]);
  });

  it("leads Snow with one link per moment and claims nothing about lifts or snow being on", () => {
    for (const lead of Object.values(SNOW_LEAD)) {
      expect(lead.href.startsWith("/snow")).toBe(true);
      const words = `${lead.title} ${lead.line} ${lead.cta}`;
      expect(words).not.toMatch(
        /\b(open now|lifts? (are|is) (open|turning)|fresh|cm)\b/i,
      );
    }
  });
});

describe("the Sesh Wars door (M1898)", () => {
  it("opens the demo until the competition's tables are there, then the real one", () => {
    const off = seshDoor(false);
    expect(off.href).toBe("/snow/sesh-wars/demo/m/silverstar");
    expect(off.other.href).toBe("/snow/sesh-wars");
    expect(off.line).toMatch(/fictional riders/);
    const on = seshDoor(true);
    expect(on.href).toBe("/snow/sesh-wars");
    expect(on.other.href).toBe("/snow/sesh-wars/demo/m/silverstar");
    expect(on.line).not.toMatch(/fictional|switched on/);
  });
});

describe("a crew day that starts with chosen cards (M1898)", () => {
  const pub = stops.find((s) => s.nature === "venue" && s.type === "drinks")!;
  const food = stops.find((s) => s.nature === "venue" && s.type === "dining")!;
  const dated = stops.find((s) => s.when.day && s.type !== "dining")!;

  it("puts each card under the decision it belongs to, in Atlas's name for it", () => {
    const seeds = crewSeeds(stops, [pub.id, food.id, dated.id]);
    expect(seeds.map((s) => s.topic).slice(0, 2)).toEqual(["apres", "meals"]);
    expect(seeds[0]!.label).toBe(pub.title);
    expect(seeds).toHaveLength(3);
  });

  it("drops an id Atlas does not hold on the mountain, and never repeats one", () => {
    expect(crewSeeds(stops, ["not-a-stop", pub.id, pub.id])).toHaveLength(1);
    expect(crewSeeds(stops, [])).toEqual([]);
  });

  it("caps the picks, and the link carries only that many", () => {
    const many = stops.slice(0, 20).map((s) => s.id);
    expect(crewSeeds(stops, many).length).toBeLessThanOrEqual(6);
    expect(crewDayHref([])).toBe("/snow/new?mountain=silverstar");
    const href = crewDayHref(many);
    expect(href.split("with=")[1]!.split(",")).toHaveLength(6);
    // Every id survives the page's own id check (letters, digits, - and _).
    for (const id of many) expect(id).toMatch(/^[\w-]{1,80}$/);
  });

  it("every seed is an option the snow day's own rules accept", () => {
    let day = newDay({
      id: "d",
      title: "SilverStar day",
      now: "2026-12-15T00:00:00Z",
      host: {
        id: "h",
        name: "Ana",
        discipline: "ski",
        ability: "intermediate",
        ownGear: true,
      },
    });
    for (const [i, x] of crewSeeds(stops, [
      pub.id,
      food.id,
      dated.id,
    ]).entries()) {
      const r = applyAction(
        day,
        {
          type: "propose",
          proposal: {
            id: `p${i}`,
            topic: x.topic,
            label: x.label,
            by: "h",
            source: "atlas",
          },
        },
        "2026-12-15T00:00:00Z",
      );
      expect(r.ok).toBe(true);
      if (r.ok) day = r.day;
    }
    expect(day.proposals).toHaveLength(3);
  });
});
