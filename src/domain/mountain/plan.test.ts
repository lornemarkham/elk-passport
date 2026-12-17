import { describe, expect, it } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";
import { villageStops, type Stop } from "@/domain/silverstar/stops";
import { resortFacts } from "@/domain/snow/resorts";
import { destinationById } from "./destinations";
import {
  dateChips,
  daySheet,
  earliestFirst,
  opensAt,
  resolveDate,
  stayOrDrive,
  stays,
} from "./plan";

const dest = destinationById("silverstar")!;
const facts = resortFacts("silverstar");
const stops = villageStops(pool, {
  origin: dest.centre,
  withinKm: dest.withinKm,
});
const mk = (p: Partial<Stop> & Pick<Stop, "id" | "title">): Stop => ({
  kind: "Organization",
  type: "dining",
  nature: "venue",
  description: "",
  km: 0.2,
  setting: "unknown",
  kids: "unknown",
  dateNight: false,
  familyFit: false,
  cost: "unknown",
  when: {},
  unknown: [],
  ...p,
});

describe("resolveDate", () => {
  it("takes a valid date in range", () => {
    expect(resolveDate("2026-12-19", "2026-12-16")).toEqual({
      date: "2026-12-19",
      asked: true,
    });
  });
  it.each(["", "nope", "2026-02-31", "2026-12-01", "2030-01-01", undefined])(
    "falls back to today for %s",
    (v) => {
      expect(resolveDate(v, "2026-12-16")).toEqual({
        date: "2026-12-16",
        asked: false,
      });
    },
  );
});

describe("dateChips", () => {
  it("offers today, tomorrow and the weekend, in order, once each", () => {
    const c = dateChips("2026-12-16", facts);
    expect(c.map((x) => x.label)).toEqual([
      "Today",
      "Tomorrow",
      "Saturday",
      "Sunday",
    ]);
    expect(c.find((x) => x.label === "Saturday")!.date).toBe("2026-12-19");
  });
  it("on a Saturday does not repeat it", () => {
    const labels = dateChips("2026-12-19", facts).map((x) => x.label);
    expect(labels.filter((l) => l === "Saturday")).toHaveLength(0);
    expect(labels).toContain("Today");
  });
});

describe("daySheet", () => {
  it("says the published season and lift hours with their source", () => {
    const s = daySheet(stops, facts, "2026-12-19");
    expect(s.season.state).toBe("open");
    expect(s.liftHours).toMatchObject({ from: "09:00", to: "16:00" });
    expect(s.liftHours!.source).toMatch(/skisilverstar/);
    expect(s.season.caveat).toMatch(/Tentative/);
  });
  it("shows no lift hours before the published opening", () => {
    const s = daySheet(stops, facts, "2026-11-30");
    expect(s.season.state).toBe("before");
    expect(s.liftHours).toBeUndefined();
  });
  it("lists only what is dated on the date", () => {
    const s = daySheet(stops, facts, "2026-12-19");
    for (const e of s.events) expect(e.when.day).toBe("2026-12-19");
  });
  it("never invents hours for a venue Atlas has none for", () => {
    const s = daySheet([mk({ id: "a", title: "Cafe" })], facts, "2026-12-19");
    expect(s.eats[0]!.hours).toMatch(/No hours in Atlas/);
  });
  it("quotes the Saturday part of published hours", () => {
    const s = daySheet(
      [
        mk({
          id: "a",
          title: "Cafe",
          when: { hours: ["Mon Closed; Fri 8-4; Sat 8am-10pm; Sun 9-3"] },
        }),
      ],
      facts,
      "2026-12-19",
    );
    expect(s.eats[0]!.hours).toBe("As published: Sat 8am-10pm");
  });
});

describe("stays", () => {
  it("finds the Bulldog Hotel with the operator's booking page, no price", () => {
    const list = stays(stops, dest);
    const b = list.find((x) => /bulldog hotel/i.test(x.stop.title));
    expect(b?.book?.url).toBe("https://thebulldog.com/");
    expect(JSON.stringify(list.map((x) => x.book))).not.toMatch(/\$|price/i);
  });
  it("puts campgrounds last", () => {
    const list = stays(
      [
        mk({
          id: "c",
          title: "Village Campground",
          type: "stay",
          subtype: "campground",
        }),
        mk({ id: "h", title: "Hotel", type: "stay" }),
      ],
      dest,
    );
    expect(list.map((x) => x.stop.id)).toEqual(["h", "c"]);
  });
});

describe("stayOrDrive", () => {
  it("states only published facts and names the road", () => {
    const t = stayOrDrive(daySheet(stops, facts, "2026-12-19")).join(" ");
    expect(t).toMatch(/Silver Star road/);
    expect(t).toMatch(/check it/);
  });
});

describe("the start of a day", () => {
  // Production, 2026-12-16: "An early coffee" offered a café that opens at noon
  // ahead of one that opens at ten, because open venues kept Atlas's order.
  it("reads the opening minute from the venue's own words", () => {
    expect(opensAt("As published: Sat 7:30am - 4:30pm")).toBe(450);
    expect(opensAt("As published: Sat 12:00pm – 8:00pm")).toBe(720);
    expect(opensAt("As published: Sat 10 a.m. to 2 p.m.")).toBe(600);
    expect(opensAt("As published: Sat 12am - 2am")).toBe(0);
  });
  it("knows nothing where the words give no opening time", () => {
    expect(opensAt("No hours in Atlas")).toBeUndefined();
    expect(opensAt("As published: Sat Closed")).toBeUndefined();
    expect(opensAt("As published: Call for Hours")).toBeUndefined();
    expect(opensAt(undefined)).toBeUndefined();
  });
  it("orders earliest opening, then open without a time, then silent, then shut", () => {
    const rows = [
      "As published: Sat Closed",
      "No hours in Atlas",
      "As published: Sat 12:00pm – 8:00pm",
      "As published: Call for Hours",
      "As published: Sat 7:30am - 4:30pm",
      "As published: Sat 10:00am – 2:30pm",
    ];
    expect([...rows].sort(earliestFirst)).toEqual([
      "As published: Sat 7:30am - 4:30pm",
      "As published: Sat 10:00am – 2:30pm",
      "As published: Sat 12:00pm – 8:00pm",
      "As published: Call for Hours",
      "No hours in Atlas",
      "As published: Sat Closed",
    ]);
  });
});
