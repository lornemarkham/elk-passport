import { describe, expect, it } from "vitest";
import { applyAction, newDay, type Action, type SnowDay } from "../day";
import {
  MODES,
  SESH_MODES,
  checkEntry,
  formatRaceTime,
  parseRaceTime,
  raceBoards,
  raceCourseId,
  seshStandings,
} from "./crew";
import {
  WARS,
  activeEvents,
  recordsOf,
  trophiesOf,
  warOf,
  warStandings,
  type ResortEvent,
} from "./wars";

const NOW = "2026-12-23T18:00:00.000Z";
const D = "2026-12-23";
const ids = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SRC = "data:image/jpeg;base64,AAAA";

function crew(): SnowDay {
  let day = newDay({
    id: "d1",
    title: "Crew",
    now: NOW,
    host: {
      id: "a",
      name: "Ann",
      discipline: "ski",
      ability: "advanced",
      ownGear: true,
    },
  });
  for (const [id, name, discipline, ability] of [
    ["b", "Ben", "snowboard", "beginner"],
    ["c", "Cy", "ski", "beginner"],
    ["d", "Di", "snowboard", "advanced"],
  ] as const) {
    const r = applyAction(
      day,
      {
        type: "addPerson",
        person: { id, name, discipline, ability, ownGear: true },
      },
      NOW,
    );
    if (!r.ok) throw new Error(r.reason);
    day = r.day;
  }
  return day;
}
const run = (day: SnowDay, a: Action) => {
  const r = applyAction(day, a, NOW);
  if (!r.ok) throw new Error(r.reason);
  return r.day;
};
const race = (
  n: number,
  personId: string,
  cs: number,
  course = "Race Course A",
): Action => ({
  type: "seshEntry",
  entry: {
    id: ids(n),
    mode: "race",
    challengeId: raceCourseId(course),
    personId,
    d: D,
    kind: "count",
    n: cs,
    text: course,
  },
});
const style = (n: number, personId: string): Action => ({
  type: "seshEntry",
  entry: {
    id: ids(n),
    mode: "style",
    challengeId: "style:swag",
    personId,
    d: D,
    kind: "photo",
  },
  photo: { src: SRC },
});

describe("the seven wars", () => {
  it("names the seven, keeps Park Wars as its own page, and covers every mode once", () => {
    expect(WARS.map((w) => w.id)).toEqual([
      "park",
      "race",
      "style",
      "crew",
      "mountain",
      "rookie",
      "apres",
    ]);
    expect(WARS.find((w) => w.id === "park")?.door).toBe("/snow/sesh-wars");
    for (const m of SESH_MODES)
      expect(
        WARS.filter((w) => w.modes.includes(m)),
        m,
      ).toHaveLength(1);
    expect(warOf("style")).toBe("style");
  });
  it("gives every new mode a safety line and keeps speed off public runs", () => {
    for (const m of ["style", "rookie", "race"] as const)
      expect(MODES[m].safety.length).toBeGreaterThan(20);
    expect(MODES.race.safety).toMatch(/designated, resort-run course/);
  });
});

describe("sanctioned race", () => {
  it("parses and prints slip times", () => {
    expect(parseRaceTime("34.56")).toBe(3456);
    expect(parseRaceTime("1:02.40")).toBe(6240);
    expect(parseRaceTime("34")).toBe(3400);
    expect(parseRaceTime("1:75.00")).toBeNull();
    expect(parseRaceTime("fast")).toBeNull();
    expect(formatRaceTime(3456)).toBe("34.56");
    expect(formatRaceTime(6240)).toBe("1:02.40");
  });
  it("takes a course name and an official time, and nothing else", () => {
    const day = crew();
    const base = {
      id: ids(1),
      mode: "race" as const,
      challengeId: raceCourseId("Race Course A"),
      personId: "a",
      d: D,
      kind: "count" as const,
      n: 3456,
      text: "Race Course A",
    };
    expect(checkEntry(day, base).ok).toBe(true);
    expect(checkEntry(day, { ...base, n: 100 }).ok).toBe(false);
    expect(checkEntry(day, { ...base, n: 999_999 }).ok).toBe(false);
    expect(checkEntry(day, { ...base, text: "" }).ok).toBe(false);
    expect(checkEntry(day, { ...base, challengeId: "race:other" }).ok).toBe(
      false,
    );
    expect(checkEntry(day, { ...base, text: "call 604-555-0100" }).ok).toBe(
      false,
    );
    expect(checkEntry(day, { ...base, kind: "text" }).ok).toBe(false);
  });
  it("still refuses speed and racing talk in every other mode", () => {
    const day = crew();
    const r = applyAction(
      day,
      {
        type: "seshEntry",
        entry: {
          id: ids(2),
          mode: "style",
          challengeId: "style:swag",
          personId: "a",
          d: D,
          kind: "photo",
          text: "we raced down, fastest run",
        },
        photo: { src: SRC },
      },
      NOW,
    );
    expect(r.ok).toBe(false);
  });
  it("ranks inside a skill division, not across it, and pays the podium", () => {
    let day = crew();
    // Advanced: Ann 40.00, Di 38.50. Rookie: Ben 45.00, Cy 52.00.
    day = run(day, race(1, "a", 4000));
    day = run(day, race(2, "d", 3850));
    day = run(day, race(3, "b", 4500));
    day = run(day, race(4, "c", 5200));
    const boards = raceBoards(day, D);
    expect(boards.map((b) => b.tier)).toEqual(["rookie", "advanced"]);
    const adv = boards.find((b) => b.tier === "advanced")!;
    expect(adv.rows.map((r) => r.person.name)).toEqual(["Di", "Ann"]);
    const rookie = boards.find((b) => b.tier === "rookie")!;
    expect(rookie.rows.map((r) => r.person.name)).toEqual(["Ben", "Cy"]);
    const t = seshStandings(day, D);
    const pts = (n: string) => t.find((s) => s.person.name === n)!.points;
    expect(pts("Di")).toBe(5 + 15);
    expect(pts("Ann")).toBe(5 + 10);
    expect(pts("Ben")).toBe(5 + 15);
    expect(pts("Cy")).toBe(5 + 10);
    // A lone racer gets no podium points.
    const solo = run(crew(), race(9, "a", 4000));
    expect(
      seshStandings(solo, D).find((s) => s.person.name === "Ann")!.points,
    ).toBe(5);
  });
  it("filters a war's own table by division and discipline", () => {
    let day = crew();
    day = run(day, race(1, "a", 4000));
    day = run(day, race(2, "d", 3850));
    day = run(day, style(3, "b"));
    const raceWar = WARS.find((w) => w.id === "race")!;
    const t = warStandings(day, raceWar, D, { discipline: "snowboard" });
    expect(t.map((s) => s.person.name).sort()).toEqual(["Ben", "Di"]);
    // The style entry is not in the race war's table.
    expect(t.find((s) => s.person.name === "Ben")!.points).toBe(0);
    const advanced = seshStandings(day, D, { tier: "advanced" });
    expect(advanced.map((s) => s.person.name).sort()).toEqual(["Ann", "Di"]);
  });
});

describe("style and rookie wars", () => {
  it("style is voted like a photo, and a winner needs two entries and a vote", () => {
    let day = crew();
    day = run(day, style(1, "a"));
    day = run(day, style(2, "b"));
    day = run(day, {
      type: "seshVote",
      entryId: ids(2),
      personId: "c",
      on: true,
    });
    const t = trophiesOf(day);
    expect(t.some((x) => x.id === "style-champ" && x.personId === "b")).toBe(
      true,
    );
  });
  it("rookie steps pay a small capped amount, are never voted, and earn a trophy at three", () => {
    let day = crew();
    for (const [i, id] of [
      "lift",
      "turns",
      "stop",
      "green",
      "lesson",
    ].entries())
      day = run(day, {
        type: "seshEntry",
        entry: {
          id: ids(10 + i),
          mode: "rookie",
          challengeId: `rookie:${id}`,
          personId: "b",
          d: D,
          kind: "tick",
        },
      });
    expect(seshStandings(day, D).find((s) => s.person.id === "b")!.points).toBe(
      16,
    );
    const v = applyAction(
      day,
      { type: "seshVote", entryId: ids(10), personId: "c", on: true },
      NOW,
    );
    expect(v.ok).toBe(false);
    expect(
      trophiesOf(day).some((x) => x.id === "rising" && x.personId === "b"),
    ).toBe(true);
    expect(recordsOf(day, "b").firsts).toBe(5);
  });
});

describe("personal records and resort events", () => {
  it("records a person's own bests", () => {
    let day = crew();
    day = run(day, race(1, "a", 4000));
    day = run(day, {
      type: "seshEntry",
      entry: {
        id: ids(2),
        mode: "vertical",
        challengeId: "vertical:day",
        personId: "a",
        d: D,
        kind: "count",
        n: 1800,
      },
    });
    const r = recordsOf(day, "a");
    expect(r.bestVerticalM).toBe(1800);
    expect(r.raceBests).toEqual([{ course: "Race Course A", cs: 4000 }]);
    expect(r.daysPlayed).toBe(1);
  });
  it("shows a resort event only inside its dates and only with a source", () => {
    const ev: ResortEvent = {
      id: "e1",
      mountainId: "silverstar",
      war: "style",
      title: "Style week",
      blurb: "x",
      from: "2026-12-20",
      to: "2026-12-26",
      source: "https://example.test/event",
    };
    expect(activeEvents(D, "silverstar", [ev])).toHaveLength(1);
    expect(activeEvents("2026-12-30", "silverstar", [ev])).toHaveLength(0);
    expect(activeEvents(D, "bigwhite", [ev])).toHaveLength(0);
    expect(activeEvents(D, undefined, [{ ...ev, source: "" }])).toHaveLength(0);
  });
});
