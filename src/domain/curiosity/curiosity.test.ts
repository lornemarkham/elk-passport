import { describe, expect, it } from "vitest";
import type { Experience } from "@/domain/experience/types";
import { IDEAS, KINDS, SHELVES, ideaById } from "./catalogue";
import { readIdea } from "./atlasMatch";
import {
  add,
  decodeShare,
  emptyBoards,
  encodeShare,
  remove,
  revive,
  schedule,
  shelvesHolding,
  total,
  validSlot,
} from "./shelves";
import { entriesFor, toIcs } from "./calendar";
import {
  learningIntentFor,
  notConnectedCalendar,
  notConnectedLearning,
} from "./ports";

let n = 0;
const make = (over: Partial<Experience> = {}): Experience =>
  ({
    id: `e${(n += 1)}`,
    kind: "Organization",
    slug: "s",
    title: `Thing ${n}`,
    shortDescription: "",
    detailReady: true,
    ...over,
  }) as Experience;

describe("catalogue", () => {
  it("has unique ids, known kinds, and the examples the owner named", () => {
    const ids = IDEAS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const kinds = new Set(KINDS.map((k) => k.key));
    for (const i of IDEAS) {
      expect(kinds.has(i.kind)).toBe(true);
      expect(i.words.length).toBeGreaterThan(0);
      expect(i.who.length).toBeGreaterThan(0);
    }
    for (const id of [
      "amateur-radio",
      "avalanche-skills",
      "welding",
      "sausage-making",
      "gardening",
      "photography",
      "outdoor-skills",
      "hunter-education",
      "dance",
      "cooking-class",
      "adventures-with-kids",
      "couples-class",
    ])
      expect(ideaById(id), id).toBeDefined();
    expect(IDEAS.length).toBeGreaterThanOrEqual(30);
  });

  it("every shelf has something that starts there, and each idea names no price, date or venue", () => {
    for (const s of SHELVES)
      expect(IDEAS.some((i) => i.shelf === s.key)).toBe(true);
    for (const i of IDEAS) {
      const text = `${i.hook} ${i.start} ${i.worthKnowing ?? ""}`;
      expect(text, i.id).not.toMatch(/\$\s?\d|\b\d{1,2}(am|pm)\b|\b20\d\d\b/i);
    }
  });
});

describe("atlas match", () => {
  const welding = ideaById("welding")!;

  it("reads Atlas's own words and says which word it found", () => {
    const pool = [
      make({ title: "Okanagan College Welding Program" }),
      make({
        title: "Quiet Pub",
        shortDescription: "Learn welding on Thursdays.",
      }),
      make({ title: "Dog Park" }),
    ];
    const r = readIdea(welding, pool);
    expect(r.total).toBe(2);
    expect(r.matches[0]).toMatchObject({ in: "name", evidence: "welding" });
    expect(r.matches[1]).toMatchObject({ in: "description" });
  });

  it("says nothing when Atlas holds nothing, and never matches inside a longer word", () => {
    const r = readIdea(welding, [
      make({ title: "Weldingtonshire Hotel" }),
      make({ title: "Park" }),
    ]);
    expect(r.matches).toEqual([]);
    expect(r.total).toBe(0);
  });

  it("never offers a bed, and shows a record Atlas holds twice once", () => {
    const pool = [
      make({ title: "Welding Lodge", subtype: "hotel" }),
      make({ title: "Shop Welding" }),
      make({ title: "shop welding" }),
    ];
    const r = readIdea(welding, pool);
    expect(r.matches.map((m) => m.experience.title.toLowerCase())).toEqual([
      "shop welding",
    ]);
  });

  it("prefers a name to a description, and a picture to none", () => {
    const pic = {
      heroMedia: { type: "image", src: "https://x/y.jpg" },
    } as Partial<Experience>;
    const r = readIdea(ideaById("pottery")!, [
      make({ title: "Studio A", shortDescription: "pottery nights" }),
      make({ title: "Clay Co pottery" }),
      make({ title: "Pottery House", ...pic }),
    ]);
    expect(r.matches.map((m) => m.experience.title)).toEqual([
      "Pottery House",
      "Clay Co pottery",
      "Studio A",
    ]);
  });
});

describe("boards", () => {
  const radio = { t: "idea", id: "amateur-radio" } as const;
  const place = { t: "atlas", id: "abc-1", title: "Radio Club" } as const;

  it("adds once, can sit on two boards, and forgets its slot only when gone from all", () => {
    let b = add(emptyBoards(), "learn", radio);
    b = add(b, "learn", radio);
    b = add(b, "never", radio);
    expect(total(b)).toBe(2);
    expect(shelvesHolding(b, radio)).toEqual(["learn", "never"]);
    b = schedule(b, radio, { on: "2027-01-09", at: "10:00", minutes: 90 });
    b = remove(b, "learn", radio);
    expect(Object.keys(b.planned)).toHaveLength(1);
    b = remove(b, "never", radio);
    expect(b.planned).toEqual({});
  });

  it("validates a slot", () => {
    expect(validSlot({ on: "2027-02-30x", at: "10:00", minutes: 60 })).toBe(
      false,
    );
    expect(validSlot({ on: "2027-01-09", at: "25:00", minutes: 60 })).toBe(
      false,
    );
    expect(validSlot({ on: "2027-01-09", at: "10:00", minutes: 5 })).toBe(
      false,
    );
    expect(validSlot({ on: "2027-01-09", at: "10:00", minutes: 60 })).toBe(
      true,
    );
  });

  it("round-trips a share link, without slots, and survives garbage", () => {
    let b = add(emptyBoards(), "learn", radio);
    b = add(b, "explore", place);
    b = schedule(b, radio, { on: "2027-01-09", at: "10:00", minutes: 60 });
    const code = encodeShare(b);
    expect(code).toMatch(/^[\w-]+$/);
    const back = decodeShare(code);
    expect(back.shelves.learn).toEqual([radio]);
    expect(back.shelves.explore).toEqual([place]);
    expect(back.planned).toEqual({});
    expect(total(decodeShare("%%%not-base64"))).toBe(0);
    expect(total(decodeShare("x".repeat(7000)))).toBe(0);
    expect(total(decodeShare(undefined))).toBe(0);
  });

  it("drops ideas it does not know and ids that are not plain", () => {
    const code = btoa(
      JSON.stringify({ learn: ["nope", "welding", ["../../x", "Bad"]] }),
    );
    const back = decodeShare(code);
    expect(back.shelves.learn).toEqual([{ t: "idea", id: "welding" }]);
  });

  it("revives what it stored and discards what is broken", () => {
    let b = add(emptyBoards(), "together", { t: "idea", id: "dance" });
    b = schedule(
      b,
      { t: "idea", id: "dance" },
      { on: "2027-03-01", at: "19:00", minutes: 60 },
    );
    expect(revive(JSON.stringify(b))).toEqual(b);
    expect(total(revive("{oops"))).toBe(0);
    expect(revive(null)).toEqual(emptyBoards());
  });
});

describe("calendar", () => {
  it("writes valid, CRLF, floating-time iCalendar for the slots chosen only", () => {
    let b = add(emptyBoards(), "learn", { t: "idea", id: "welding" });
    b = add(b, "explore", {
      t: "atlas",
      id: "p-9",
      title: "Shop; with, commas",
    });
    b = add(b, "learn", { t: "idea", id: "dance" });
    b = schedule(
      b,
      { t: "idea", id: "welding" },
      { on: "2027-01-09", at: "18:30", minutes: 120 },
    );
    b = schedule(
      b,
      { t: "atlas", id: "p-9", title: "x" },
      { on: "2027-01-08", at: "09:00", minutes: 60 },
    );
    const entries = entriesFor(b, "https://gohaveaday.com");
    expect(entries.map((e) => e.summary)).toEqual([
      "Shop; with, commas",
      "Try: Welding",
    ]);
    const ics = toIcs(entries, new Date("2026-12-17T03:00:00Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20270109T183000\r\n");
    expect(ics).toContain("DTEND:20270109T203000\r\n");
    expect(ics).toContain(String.raw`SUMMARY:Shop\; with\, commas`);
    expect(ics).toContain("URL:https://gohaveaday.com/passport/p-9");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).not.toContain("Dancing");
    for (const line of ics.split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it("an end past midnight rolls the date", () => {
    let b = add(emptyBoards(), "learn", { t: "idea", id: "welding" });
    b = schedule(
      b,
      { t: "idea", id: "welding" },
      { on: "2027-01-31", at: "23:00", minutes: 120 },
    );
    expect(toIcs(entriesFor(b), new Date(0))).toContain(
      "DTEND:20270201T010000",
    );
  });
});

describe("ELL and ELK Calendar ports", () => {
  it("default to visibly not connected and never pretend", async () => {
    expect(notConnectedLearning.connected).toBe(false);
    expect(notConnectedCalendar.connected).toBe(false);
    const intent = learningIntentFor(
      { id: "welding", title: "Welding" },
      [{ id: "a", name: "College" }],
      new Date("2027-01-01T00:00:00Z"),
    );
    expect(await notConnectedLearning.offer(intent)).toBeNull();
    expect(intent).toMatchObject({
      kind: "learning-intent",
      source: "passport:something-new",
      statedAt: "2027-01-01T00:00:00.000Z",
    });
    // An intention only: Passport carries no level, score or progress.
    expect(Object.keys(intent).sort()).toEqual([
      "atlas",
      "ideaId",
      "kind",
      "source",
      "statedAt",
      "title",
      "version",
    ]);
  });
});
