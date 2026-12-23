import { describe, expect, it } from "vitest";
import {
  applyAction,
  newDay,
  parseDay,
  type Action,
  type SnowDay,
} from "../day";
import { assemble, parseAction, plan, type SharedRows } from "../shared";
import {
  BINGO_POOL,
  MODES,
  PROMPTS,
  SESH_MODES,
  TRIVIA,
  VERTICAL_CAP_M,
  bingoCard,
  bingoScore,
  checkSeshText,
  groupResults,
  seshStandings,
  triviaFor,
} from "./crew";
import { seshRecap } from "./recap";
import { recapText } from "../recap";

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
      ability: "intermediate",
      ownGear: true,
    },
  });
  for (const [id, name, discipline] of [
    ["b", "Ben", "snowboard"],
    ["c", "Cy", "apres"],
  ] as const) {
    const r = applyAction(
      day,
      {
        type: "addPerson",
        person: {
          id,
          name,
          discipline,
          ability: "beginner",
          ownGear: true,
        },
      },
      NOW,
    );
    if (!r.ok) throw new Error(r.reason);
    day = r.day;
  }
  return day;
}

function run(day: SnowDay, action: Action) {
  const r = applyAction(day, action, NOW);
  if (!r.ok) throw new Error(r.reason);
  return r.day;
}

const photo = (
  n: number,
  personId: string,
  mode: "photo" | "video" | "outfit" = "photo",
  challengeId = "photo:view",
): Action => ({
  type: "seshEntry",
  entry: {
    id: ids(n),
    mode,
    challengeId,
    personId,
    d: D,
    kind: mode === "video" ? "video" : "photo",
    ...(mode === "video" ? { clip: true } : {}),
  },
  photo: { src: SRC },
});

describe("what the sesh will not reward", () => {
  it("has thirteen ways to play, each with a safety line", () => {
    expect(SESH_MODES).toHaveLength(13);
    for (const m of SESH_MODES)
      expect(MODES[m].safety.length).toBeGreaterThan(10);
  });
  it("turns speed, racing and risk away from every caption", () => {
    for (const bad of [
      "fastest run of the day",
      "we raced down",
      "top speed 80 km/h",
      "timed it on the stopwatch",
      "bigger than last time",
      "double dog dare you",
    ])
      expect(checkSeshText(bad).ok, bad).toBe(false);
    expect(checkSeshText("Best hot chocolate ever").ok).toBe(true);
  });
  it("has no catalogue text that pays for speed or risk", () => {
    const all = [
      ...PROMPTS.flatMap((p) => [p.title, p.detail ?? ""]),
      ...BINGO_POOL.map((b) => b.label),
      ...TRIVIA.flatMap((q) => [q.q, q.fact, ...q.options]),
    ];
    // The trivia on the right of way names "faster" only to reject it.
    for (const t of all.filter((t) => t !== "Whoever is faster"))
      expect(/\b(race|racing|speed|fastest|record|timed)\b/i.test(t), t).toBe(
        false,
      );
  });
  it("caps vertical and says so", () => {
    const day = crew();
    const r = applyAction(
      day,
      {
        type: "seshEntry",
        entry: {
          id: ids(1),
          mode: "vertical",
          challengeId: "vertical:day",
          personId: "a",
          d: D,
          kind: "count",
          n: VERTICAL_CAP_M + 1,
        },
      },
      NOW,
    );
    expect(r.ok).toBe(false);
  });
  it("refuses a custom challenge about speed", () => {
    const r = applyAction(
      crew(),
      {
        type: "customChallenge",
        id: "custom:x",
        title: "Fastest run wins",
        by: "a",
      },
      NOW,
    );
    expect(r.ok).toBe(false);
  });
});

describe("entries, votes and the table", () => {
  it("scores taking part, votes received and a day win", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    day = run(day, photo(2, "b"));
    day = run(day, {
      type: "seshVote",
      entryId: ids(2),
      personId: "a",
      on: true,
    });
    day = run(day, {
      type: "seshVote",
      entryId: ids(2),
      personId: "c",
      on: true,
    });
    const g = groupResults(day, D);
    expect(g).toHaveLength(1);
    expect(g[0]!.winners.map((w) => w.personId)).toEqual(["b"]);
    const t = seshStandings(day, D);
    // Ben: 5 entry + 2 votes + 10 win; Ann: 5.
    expect(t.find((s) => s.person.id === "b")!.points).toBe(17);
    expect(t.find((s) => s.person.id === "a")!.points).toBe(5);
    expect(t[0]!.person.id).toBe("b");
    expect(t[0]!.rank).toBe(1);
  });
  it("needs two entries and a vote for a winner (no winner by default)", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    expect(groupResults(day, D)[0]!.winners).toEqual([]);
    day = run(day, photo(2, "b"));
    expect(groupResults(day, D)[0]!.winners).toEqual([]);
  });
  it("refuses a vote for your own entry, and keeps one pick per group", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    day = run(day, photo(2, "b"));
    day = run(day, photo(3, "c"));
    expect(
      applyAction(
        day,
        { type: "seshVote", entryId: ids(1), personId: "a", on: true },
        NOW,
      ).ok,
    ).toBe(false);
    day = run(day, {
      type: "seshVote",
      entryId: ids(2),
      personId: "a",
      on: true,
    });
    day = run(day, {
      type: "seshVote",
      entryId: ids(3),
      personId: "a",
      on: true,
    });
    expect(day.seshBallots).toEqual([{ entryId: ids(3), personId: "a" }]);
  });
  it("replaces an answer to the same prompt and drops its votes and photo", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    day = run(day, photo(2, "b"));
    day = run(day, {
      type: "seshVote",
      entryId: ids(1),
      personId: "b",
      on: true,
    });
    day = run(day, photo(4, "a"));
    expect(day.seshEntries!.map((e) => e.id)).toEqual([ids(2), ids(4)]);
    expect(day.seshBallots).toEqual([]);
    expect(day.photos.map((p) => p.id).sort()).toEqual([ids(2), ids(4)]);
  });
  it("is idempotent for a retried entry id", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    const again = run(day, photo(1, "a"));
    expect(again.seshEntries).toHaveLength(1);
  });
  it("keeps entries on their own day for a late sync", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    const late = run(day, {
      type: "seshEntry",
      entry: {
        id: ids(9),
        mode: "apres",
        challengeId: "apres:story",
        personId: "b",
        d: "2026-12-22",
        kind: "text",
        text: "Hot chocolate everywhere",
      },
    });
    expect(
      seshStandings(late, "2026-12-22").find((s) => s.person.id === "b")!
        .points,
    ).toBe(5);
    expect(
      seshStandings(late, D).find((s) => s.person.id === "b")!.points,
    ).toBe(0);
  });
  it("removing an entry corrects the table", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    day = run(day, { type: "seshRemove", id: ids(1) });
    expect(seshStandings(day, D).every((s) => s.points === 0)).toBe(true);
    expect(day.photos).toHaveLength(0);
  });
  it("lets a non-skier play and score", () => {
    let day = crew();
    day = run(day, {
      type: "seshEntry",
      entry: {
        id: ids(5),
        mode: "apres",
        challengeId: "apres:drink",
        personId: "c",
        d: D,
        kind: "text",
        text: "Cider by the fire",
      },
    });
    expect(seshStandings(day, D).find((s) => s.person.id === "c")!.points).toBe(
      5,
    );
  });
});

describe("trivia, bingo, exploring, vertical", () => {
  it("gives the same five questions to the crew for a day", () => {
    const q = triviaFor("d1", D);
    expect(q).toHaveLength(5);
    expect(triviaFor("d1", D).map((x) => x.id)).toEqual(q.map((x) => x.id));
    expect(triviaFor("d1", "2026-12-24").map((x) => x.id)).not.toEqual(
      q.map((x) => x.id),
    );
  });
  it("pays for a right answer and a little for trying", () => {
    let day = crew();
    const [q1, q2] = triviaFor("d1", D);
    day = run(day, {
      type: "seshEntry",
      entry: {
        id: ids(1),
        mode: "trivia",
        challengeId: q1!.id,
        personId: "a",
        d: D,
        kind: "pick",
        pick: q1!.answer,
      },
    });
    day = run(day, {
      type: "seshEntry",
      entry: {
        id: ids(2),
        mode: "trivia",
        challengeId: q2!.id,
        personId: "a",
        d: D,
        kind: "pick",
        pick: (q2!.answer + 1) % 4,
      },
    });
    expect(seshStandings(day, D)[0]!.points).toBe(6);
  });
  it("deals one card for the crew, free centre, and scores lines", () => {
    const card = bingoCard("d1");
    expect(card).toHaveLength(25);
    expect(card[12]).toBeNull();
    expect(bingoCard("d1")).toEqual(card);
    const row = card.slice(0, 5).map((c) => c!.id);
    const s = bingoScore(card, new Set(row));
    expect(s).toMatchObject({ squares: 5, lines: 1, full: false });
    const full = bingoScore(
      card,
      new Set(card.flatMap((c) => (c ? [c.id] : []))),
    );
    expect(full.full).toBe(true);
    expect(full.lines).toBe(12);
  });
  it("pays vertical a small flat amount", () => {
    let day = crew();
    day = run(day, {
      type: "seshEntry",
      entry: {
        id: ids(1),
        mode: "vertical",
        challengeId: "vertical:day",
        personId: "a",
        d: D,
        kind: "count",
        n: 3000,
      },
    });
    expect(seshStandings(day, D)[0]!.points).toBe(15);
  });
  it("caps exploration points per day", () => {
    let day = crew();
    const ticks = [
      "explore:new-lift",
      "explore:new-lodge",
      "explore:viewpoint",
      "explore:green",
    ];
    ticks.forEach((t, i) => {
      day = run(day, {
        type: "seshEntry",
        entry: {
          id: ids(i + 1),
          mode: "explore",
          challengeId: t,
          personId: "a",
          d: D,
          kind: "tick",
        },
      });
    });
    expect(seshStandings(day, D)[0]!.points).toBe(8);
  });
});

describe("the shared day", () => {
  const me = { me: "a", isOwner: true };
  it("only lets you act as yourself, and the host remove anything", () => {
    let day = crew();
    expect(plan(day, photo(1, "b"), me, NOW).ok).toBe(false);
    const made = plan(day, photo(1, "a"), me, NOW);
    expect(made.ok && made.ops).toEqual([
      expect.objectContaining({ k: "seshEntry", src: SRC, replaces: null }),
    ]);
    day = run(day, photo(2, "b"));
    expect(
      plan(
        day,
        { type: "seshRemove", id: ids(2) },
        { me: "c", isOwner: false },
        NOW,
      ).ok,
    ).toBe(false);
    expect(plan(day, { type: "seshRemove", id: ids(2) }, me, NOW).ok).toBe(
      true,
    );
  });
  it("says which earlier answer a new one replaces", () => {
    let day = crew();
    day = run(day, photo(1, "a"));
    const p = plan(day, photo(2, "a"), me, NOW);
    expect(p.ok && p.ops[0]).toMatchObject({
      k: "seshEntry",
      replaces: ids(1),
    });
  });
  it("parses only well-formed sesh actions", () => {
    expect(parseAction(photo(1, "a"))).not.toBeNull();
    expect(
      parseAction({
        ...photo(1, "a"),
        photo: { src: "data:image/svg+xml;base64,AA" },
      }),
    ).toBeNull();
    expect(parseAction({ type: "seshEntry", entry: { id: 1 } })).toBeNull();
    expect(
      parseAction({ type: "seshVote", entryId: "x", personId: "a", on: true }),
    ).not.toBeNull();
    expect(
      parseAction({ type: "seshVote", entryId: "x", personId: "a" }),
    ).toBeNull();
  });
  it("assembles rows into entries and ballots, hiding user ids", () => {
    const rows = {
      adventure: {
        id: "a".repeat(32),
        title: "T",
        starts_on: null,
        created_at: NOW,
      },
      members: [
        {
          user_id: "u1",
          member_id: "m1",
          role: "owner",
          display_name: "Ann",
          joined_at: NOW,
        },
        {
          user_id: "u2",
          member_id: "m2",
          role: "participant",
          display_name: "Ben",
          joined_at: NOW,
        },
      ],
      day: null,
      people: [],
      proposals: [],
      votes: [],
      decisions: [],
      posts: [],
      notices: [],
      challenges: [],
      completions: [],
      moments: [],
      predictions: [],
      guesses: [],
      checkins: [],
      packed: [],
      ideas: [],
      idea_votes: [],
      songs: [],
      sesh_entries: [
        {
          id: ids(1),
          user_id: "u1",
          created_at: NOW,
          mode: "photo",
          challenge_id: "photo:view",
          d: D,
          kind: "photo",
          body: "hi",
          n: null,
          pick: null,
          clip: false,
          has_photo: true,
        },
        {
          id: ids(2),
          user_id: "u2",
          created_at: NOW,
          mode: "bogus",
          challenge_id: "x",
          d: D,
          kind: "photo",
          body: null,
          n: null,
          pick: null,
          clip: false,
          has_photo: false,
        },
      ],
      sesh_ballots: [{ entry_id: ids(1), user_id: "u2" }],
    } as unknown as SharedRows;
    const day = assemble(rows);
    expect(day.seshEntries).toHaveLength(1);
    expect(day.seshEntries![0]).toMatchObject({
      personId: "m1",
      photoId: ids(1),
    });
    expect(day.seshBallots).toEqual([{ entryId: ids(1), personId: "m2" }]);
    expect(day.photos[0]!.src).toBe(
      `/snow/api/${"a".repeat(32)}/photo/${ids(1)}`,
    );
    expect(JSON.stringify(day)).not.toContain("u1");
  });
  it("reads a day without sesh rows as an empty sesh", () => {
    expect(parseDay(JSON.parse(JSON.stringify(crew())))!.seshEntries).toEqual(
      [],
    );
  });
});

describe("the recap", () => {
  it("has nothing to say about a day nobody played, and tells a played one", () => {
    expect(seshRecap(crew()).empty).toBe(true);
    let day = crew();
    day = run(day, photo(1, "a"));
    day = run(day, photo(2, "b"));
    day = run(day, {
      type: "seshVote",
      entryId: ids(2),
      personId: "a",
      on: true,
    });
    const r = seshRecap(day);
    expect(r.winners).toHaveLength(1);
    expect(recapText(day)).toContain("Sesh Wars");
    expect(recapText(day)).toContain("Ben");
  });
});
