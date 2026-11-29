import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";
import { childFit } from "./ageFit";
import { respond, type RespondOutput } from "./respond";
import { EMPTY, type ConverseState } from "./session";

/**
 * **The owner's acceptance conversations (M1202), against Atlas's real corpus.**
 *
 * Each is a *conversation*: several turns, state carried between them, as the
 * browser carries it. The committed fixture is Atlas's `/discovery/candidates`
 * of 2026-10-24; these pin the behaviour (asks before it searches, never a
 * nightclub for a five-year-old, remembers, answers from facts) rather than
 * exact places.
 */
const corpus = path.resolve(
  __dirname,
  "../../../docs/product/christmas/verification/atlas-candidates-2026-10-24.json.gz",
);
const parsed = JSON.parse(gunzipSync(readFileSync(corpus)).toString("utf8"));
const candidates: DiscoveryCandidate[] = Array.isArray(parsed)
  ? parsed
  : parsed.candidates;
const pool = forDiscoveryPool(
  candidates.map(candidateToExperience),
  new Date("2026-11-28T20:00:00Z"),
);
const byId = new Map(pool.map((e) => [e.id, e]));
const today = "2026-11-28";

const say = (state: ConverseState, said: string): RespondOutput =>
  respond({ state, said, pool, today, nowMinutes: 12 * 60 });
const start: ConverseState = { ...EMPTY, townId: "vernon" };

const GROWN_UP =
  /\b(jazz|hypno|comed|burlesque|cabaret|brewery|brewing|pub|lounge|night ?club|tavern|casino|cannabis|wine|cider|distillery|quartet|blues)\b/i;

const noGrownUpThings = (out: RespondOutput, age: number | undefined) => {
  for (const c of out.view.cards) {
    const e = byId.get(c.id)!;
    expect(`${c.title} ${c.subtype ?? ""}`).not.toMatch(GROWN_UP);
    expect(childFit(e, age).ok).toBe(true);
  }
};

describe("taking a five-year-old niece out", () => {
  const first = say(start, "I want to take my niece out this Saturday");
  it("asks how old she is before offering anything", () => {
    expect(first.move).toBe("ask");
    expect(first.view.reply).toMatch(/how old is she/i);
    expect(first.view.cards).toHaveLength(0);
    expect(first.view.suggestions.map((s) => s.label)).toContain("5");
  });

  const second = say(first.state, "five");
  it("then offers places a child can plainly go — never a jazz club or a show for grown-ups", () => {
    expect(second.state.profile?.kids).toEqual([{ age: 5, who: "niece" }]);
    expect(second.view.cards.length).toBeGreaterThan(0);
    noGrownUpThings(second, 5);
    expect(second.view.reply).toMatch(/5-year-old niece/);
  });

  it("says plainly that Atlas rarely states ages, and leaves one question", () => {
    expect(second.view.reply).toMatch(/doesn't state ages/i);
    expect(second.view.reply).toMatch(/\?$/);
  });

  it("the same sentence with the age in it goes straight to an answer, still safe", () => {
    const direct = say(start, "I want to take my five-year-old niece out");
    expect(direct.move).toBe("go");
    noGrownUpThings(direct, 5);
  });

  it("remembers her across turns: 'she loves animals' keeps the child", () => {
    const third = say(second.state, "She loves animals");
    expect(third.state.profile?.likes).toEqual(["animals"]);
    expect(childFitAll(third)).toBe(true);
    expect(third.view.reply).toMatch(/5-year-old niece/);
  });

  it("answers 'is the first one far?' about the first card, without searching again", () => {
    const third = say(second.state, "She loves animals");
    const asked = say(third.state, "Is the first one far from downtown?");
    expect(asked.actions).toEqual([]);
    expect(asked.state.said).toEqual(third.state.said);
    expect(asked.view.cards.map((c) => c.id)).toEqual(
      third.view.cards.map((c) => c.id),
    );
    expect(asked.view.reply).toContain(third.view.cards[0]!.title);
    expect(asked.view.reply).toMatch(/straight line/);
  });
});

function childFitAll(out: RespondOutput): boolean {
  return out.view.cards.every((c) => childFit(byId.get(c.id)!, 5).ok);
}

describe("planning a first date from 4 PM to 10 PM", () => {
  const out = say(
    start,
    "Plan a first date for the two of us from 4pm until 10pm with dinner",
  );
  it("builds a real evening that starts at four and is home by ten", () => {
    const plan = out.view.plan!;
    expect(plan.stops.length).toBeGreaterThanOrEqual(2);
    expect(plan.stops.some((s) => s.card.role === "meal")).toBe(true);
    expect(plan.stops[0]!.arrive).toMatch(/^4(:\d\d)? pm$/);
    expect(plan.home).toMatch(/^10(:\d\d)? pm$/);
    for (const s of plan.stops) expect(byId.has(s.card.id)).toBe(true);
    expect(out.state.profile).toMatchObject({
      couple: true,
      window: { from: 960, to: 1320 },
    });
  });

  it("said as a conversation: 'a first date, 4 to 10' remembers the hours and offers to plan them", () => {
    const a = say(start, "It's a first date, from 4 to 10");
    expect(a.state.profile?.window).toEqual({ from: 960, to: 1320 });
    const chip = a.view.suggestions.find((s) => /^Plan 4 pm/.test(s.label))!;
    expect(chip).toBeDefined();
    const b = say(a.state, chip.say);
    expect(b.view.plan?.stops.length).toBeGreaterThanOrEqual(2);
    // A long date has dinner in it unless they said otherwise — and says so.
    expect(b.view.plan!.stops.some((s) => s.card.role === "meal")).toBe(true);
    expect(b.view.reply).toMatch(/put dinner in/);
  });
});

describe("a Christmas afternoon with children", () => {
  const a = say(start, "Plan a Christmas afternoon with the kids");
  it("plans only what a child can be taken to, and asks the ages after, not before", () => {
    expect(a.view.plan?.stops.length).toBeGreaterThan(0);
    for (const s of a.view.plan!.stops) {
      expect(`${s.card.title} ${s.card.subtype ?? ""}`).not.toMatch(GROWN_UP);
      expect(childFit(byId.get(s.card.id)!, undefined).ok).toBe(true);
    }
    expect(a.view.reply).toMatch(/how old are the kids/i);
  });
  it("then 'they're 4 and 7' is remembered and the plan is measured for the four-year-old", () => {
    const b = say(a.state, "they're 4 and 7");
    expect(b.state.profile?.kids).toEqual([{ age: 4 }, { age: 7 }]);
    expect(b.view.plan).toBeDefined();
    for (const s of b.view.plan!.stops)
      expect(childFit(byId.get(s.card.id)!, 4).ok).toBe(true);
  });
  it("a plain Christmas search with the ages given is Christmassy and child-safe", () => {
    const c = say(
      start,
      "We have an afternoon with the kids, they're 4 and 7. Find something Christmassy.",
    );
    expect(c.view.cards.length).toBeGreaterThan(0);
    noGrownUpThings(c, 4);
  });
});

describe("changing your mind in the middle", () => {
  it("a date after a niece drops the niece, her interests, and her results", () => {
    let s = say(start, "I want to take my five-year-old niece out").state;
    s = say(s, "She loves animals").state;
    const out = say(s, "Actually, forget her. It's a first date, from 4 to 10");
    expect(out.state.profile?.kids).toBeUndefined();
    expect(out.state.profile?.likes).toBeUndefined();
    expect(out.state.profile?.couple).toBe(true);
    expect(out.view.reply).not.toMatch(/niece/);
    expect(out.state.said).toHaveLength(1);
  });

  it("a corrected age is used from then on", () => {
    let s = say(start, "I want to take my niece out, she's five").state;
    s = say(s, "Actually she's six").state;
    expect(s.profile?.kids).toEqual([{ age: 6, who: "niece" }]);
  });
});

describe("speaking with pauses and filler", () => {
  it("'um, so, yeah' does nothing and keeps the screen as it was", () => {
    const a = say(start, "Find somewhere cozy for hot chocolate");
    const b = say(a.state, "um, so, yeah");
    expect(b.held).toBe(true);
    expect(b.state.said).toEqual(a.state.said);
    expect(b.view.cards.map((c) => c.id)).toEqual(
      a.view.cards.map((c) => c.id),
    );
  });
  it("an unfinished thought is held, and the whole thing is searched once it is finished", () => {
    const a = say(start, "I'm looking for somewhere with");
    expect(a.held).toBe(true);
    expect(a.state.said).toEqual([]);
    const whole = say(
      start,
      "I'm looking for somewhere with hot chocolate and a fireplace.",
    );
    expect(whole.held).toBe(false);
    expect(whole.view.cards.length).toBeGreaterThan(0);
  });
  it("a sixty-second ramble is one turn, not many", () => {
    const ramble =
      "So I was thinking, we have the afternoon free, and, um, my niece is five, " +
      "she loves animals, and she gets cold easily, so, you know, maybe something indoors " +
      "if there is anything like that, and we'd rather not spend too much, " +
      "and we can drive maybe twenty minutes, but not much more than that.";
    const out = say(start, ramble);
    expect(out.held).toBe(false);
    expect(out.state.profile).toMatchObject({
      kids: [{ age: 5, who: "niece" }],
      likes: ["animals"],
    });
    expect(out.state.said).toHaveLength(1);
    noGrownUpThings(out, 5);
  });
});
