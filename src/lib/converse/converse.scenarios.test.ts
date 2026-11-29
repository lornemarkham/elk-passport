import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { DiscoveryCandidate } from "@/lib/data/types";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";
import { respond, type RespondOutput } from "./respond";
import { EMPTY, type ConverseState } from "./session";
import type { Action } from "./actions";
import { readChristmas } from "@/domain/christmas/themes";

/**
 * **The Lab brief's own sentences (M1183), against Atlas's real corpus.**
 *
 * The committed fixture is Atlas's `/discovery/candidates` of 2026-10-24
 * (docs/product/christmas/verification). These pin the shape of a good
 * answer — real subjects, the right kind of thing, the conversation kept —
 * not exact places: Atlas will change.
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
const ids = new Set(pool.map((e) => e.id));
const today = "2026-11-28";

const turn = (state: ConverseState, said: string | Action[]): RespondOutput =>
  respond({
    state,
    ...(typeof said === "string" ? { said } : { actions: said }),
    pool,
    today,
    nowMinutes: 12 * 60,
  });

describe("a night for two from one long sentence", () => {
  const out = turn(
    { ...EMPTY, townId: "vernon" },
    "I just met a girl. She loves good food and drives in the wilderness, but doesn't like being cold. I'm picking her up at 4pm and she has until 10pm. Plan a night for us with food and another activity.",
  );

  it("is read as a search and a plan, not one chatbot reply", () => {
    expect(out.actions.map((a) => a.kind)).toEqual(["search", "build-plan"]);
  });

  it("builds two stops of real Atlas places, starting at 4 and home by 10", () => {
    const plan = out.view.plan!;
    expect(plan.stops).toHaveLength(2);
    for (const s of plan.stops) expect(ids.has(s.card.id)).toBe(true);
    expect(plan.stops.some((s) => s.card.role === "meal")).toBe(true);
    expect(plan.stops[0]!.arrive).toMatch(/^4(:\d\d)? pm$/);
    expect(plan.timesAbout).toBe(true);
  });

  it("shows cards beside the plan, each one an Atlas subject", () => {
    expect(out.view.cards.length).toBeGreaterThan(0);
    for (const c of out.view.cards) expect(ids.has(c.id)).toBe(true);
  });

  it("then 'actually, let's get dinner first' moves dinner and nothing else", () => {
    const before = out.view.plan!.stops.map((s) => s.card.id);
    const next = turn(out.state, "Actually, let's get dinner first.");
    expect(next.actions[0]!.kind).toBe("modify-plan");
    const after = next.view.plan!.stops;
    expect(after[0]!.card.role).toBe("meal");
    expect(new Set(after.map((s) => s.card.id))).toEqual(new Set(before));
  });
});

describe("three hours, two kids, not much money, Christmassy", () => {
  const out = turn(
    { ...EMPTY, townId: "vernon" },
    "We have three hours tonight, two kids, and don't want to spend much. Find something Christmassy.",
  );
  it("searches and marks it cheaper, for children", () => {
    expect(out.actions.map((a) => a.kind)).toEqual(["search", "filter"]);
    expect(out.state.cheaper).toBe(true);
  });
  it("answers with real things", () => {
    expect(out.view.cards.length).toBeGreaterThan(0);
    for (const c of out.view.cards) expect(ids.has(c.id)).toBe(true);
  });
});

describe("at SilverStar, within walking distance", () => {
  const out = turn(
    EMPTY,
    "I'm at SilverStar. What's interesting within walking distance?",
  );
  it("measures from Silver Star village, not from Vernon", () => {
    expect(out.view.where.label).toMatch(/Silver Star/);
    expect(out.view.where.approximate).toBe(false);
  });
  it("only offers what Atlas places within a short walk", () => {
    for (const c of out.view.cards) {
      expect(c.km).toBeDefined();
      expect(c.km!).toBeLessThanOrEqual(2.5);
    }
  });
});

describe("cozy hot chocolate, and the conversation after it", () => {
  const first = turn(
    { ...EMPTY, townId: "vernon" },
    "Find somewhere cozy for hot chocolate.",
  );

  it("offers cafés and the like, each saying why", () => {
    expect(first.view.cards.length).toBeGreaterThan(2);
    expect(
      first.view.cards.filter((c) => c.role === "treat").length,
    ).toBeGreaterThanOrEqual(2);
    expect(first.view.cards[0]!.reasons.length).toBeGreaterThan(0);
  });

  const second = turn(first.state, "That second one looks great.");
  it("'that second one looks great' opens the second card", () => {
    expect(second.actions).toEqual([
      { kind: "explore", id: first.view.cards[1]!.id },
    ]);
    expect(second.view.focus?.id).toBe(first.view.cards[1]!.id);
    // The answer on screen does not change under the person's finger.
    expect(second.view.cards.map((c) => c.id)).toEqual(
      first.view.cards.map((c) => c.id),
    );
  });

  const saved = turn(second.state, "Save that.");
  it("'save that' saves the one being looked at", () => {
    expect(saved.state.saved).toEqual([first.view.cards[1]!.id]);
    expect(saved.view.saved[0]!.id).toBe(first.view.cards[1]!.id);
    expect(saved.view.reply).toMatch(/^Saved /);
  });

  const closer = turn(saved.state, "Something closer.");
  it("'something closer' halves the circle and keeps what was asked", () => {
    expect(closer.state.radiusKm).toBe(15);
    expect(closer.state.said).toEqual(first.state.said);
    for (const c of closer.view.cards)
      if (c.km !== undefined) expect(c.km).toBeLessThanOrEqual(15);
  });

  const indoors = turn(closer.state, "Nothing outdoors.");
  it("'nothing outdoors' means indoors (Discovery's reader says outdoors)", () => {
    expect(indoors.state.indoor).toBe(true);
    expect(indoors.view.cards.every((c) => c.role !== "outside")).toBe(true);
  });

  it("taps and words are the same action", () => {
    const tapped = turn(second.state, [
      { kind: "save", id: first.view.cards[1]!.id },
    ]);
    expect(tapped.state.saved).toEqual(saved.state.saved);
  });

  it("'compare the first two' puts two side by side", () => {
    const c = turn(first.state, "Compare the first two");
    expect(c.view.compare?.map((r) => r.card.id)).toEqual(
      first.view.cards.slice(0, 2).map((x) => x.id),
    );
  });

  it("'directions to that' gives the person's own map app", () => {
    const d = turn(second.state, "Directions to that");
    expect(d.view.directions?.href).toMatch(
      /^https:\/\/www\.google\.com\/maps\//,
    );
  });

  it("'build me an evening with those' plans around what was saved", () => {
    const more = turn(saved.state, [
      { kind: "save", id: first.view.cards[0]!.id },
    ]);
    const plan = turn(more.state, "Build me an evening with those.");
    expect(plan.actions.at(-1)).toMatchObject({ kind: "build-plan" });
    const stops = plan.view.plan!.stops.map((s) => s.card.id);
    for (const id of more.state.saved) expect(stops).toContain(id);
  });

  it("'hot chocolate near there' measures from the place being looked at", () => {
    const near = turn(second.state, "Hot chocolate near there sounds good.");
    expect(near.state.anchor).toBe(first.view.cards[1]!.id);
    expect(near.view.where.label).toMatch(/^near /);
  });
});

describe("words that point at nothing do nothing", () => {
  it("'save that' with nothing shown saves nothing and searches nothing", () => {
    const out = turn(EMPTY, "Save that");
    expect(out.actions).toEqual([]);
    expect(out.state.said).toEqual([]);
    expect(out.view.reply).toMatch(/which one/i);
  });
});

describe("surprise me", () => {
  it("answers without a question first", () => {
    const out = turn({ ...EMPTY, townId: "kelowna" }, "Surprise me");
    expect(out.view.cards.length).toBeGreaterThan(0);
  });
});

/**
 * **Production defects found by M1225** on gohaveaday.com/labs/talk, each
 * pinned on the committed corpus before it was put right.
 */
describe("M1225: what production got wrong", () => {
  const first = turn(
    { ...EMPTY, townId: "vernon" },
    "Find somewhere cozy for hot chocolate",
  );

  it("'the second one' on its own opens the second card, not a new search", () => {
    const second = first.view.cards[1]!;
    const next = turn(first.state, "the second one");
    expect(next.actions.map((a) => a.kind)).toEqual(["explore"]);
    expect(next.view.focus?.id).toBe(second.id);
    for (const s of ["second one", "number 3", "what about the third one?"])
      expect(turn(first.state, s).actions.map((a) => a.kind)).toEqual([
        "explore",
      ]);
  });

  it("a refinement says what it changed, so the reply is not word for word the last one", () => {
    const closer = turn(first.state, "something closer");
    expect(closer.view.reply).not.toBe(first.view.reply);
    expect(closer.view.reply).toMatch(/within \d+ km/);
    const indoors = turn(closer.state, "nothing outdoors");
    expect(indoors.view.reply).not.toBe(closer.view.reply);
    expect(indoors.view.reply).toMatch(/indoors/i);
  });

  it("'build me an evening' after 'nothing outdoors' leaves out what Atlas says is outdoors", () => {
    const indoors = turn(first.state, "nothing outdoors");
    const plan = turn(indoors.state, "build me an evening").view.plan!;
    expect(plan.stops.length).toBeGreaterThan(0);
    const byId = new Map(pool.map((e) => [e.id, e]));
    for (const s of plan.stops) {
      const e = byId.get(s.card.id)!;
      expect(e.environment?.setting, e.title).not.toBe("outdoor");
      expect(e.subtype ?? "", e.title).not.toMatch(/park|trail|beach|lake/i);
    }
  });

  it("'build me an evening' keeps what was saved", () => {
    const saved = turn(first.state, [
      { kind: "save", id: first.view.cards[0]!.id },
    ]);
    const plan = turn(saved.state, "build me an evening").view.plan!;
    expect(plan.stops.map((s) => s.card.id)).toContain(first.view.cards[0]!.id);
  });

  it("'Christmassy' offers only what Atlas ties to Christmas where there is any, and says so where there is none", () => {
    const byId = new Map(pool.map((e) => [e.id, e]));
    // The committed corpus (October) holds nothing Christmas near Vernon.
    const vernon = turn(
      { ...EMPTY, townId: "vernon" },
      "Find something Christmassy.",
    );
    expect(vernon.view.reply).toMatch(/Atlas ties nothing .* to Christmas/);
    // Kelowna has some: only those are offered.
    const kelowna = turn(
      { ...EMPTY, townId: "kelowna" },
      "Find something Christmassy.",
    );
    expect(kelowna.view.cards.length).toBeGreaterThan(0);
    for (const c of kelowna.view.cards)
      expect(readChristmas(byId.get(c.id)!)?.christmas, c.title).toBe(true);
  });

  it("asks 'are they', never 'is they', about more than one child", () => {
    const out = turn(
      { ...EMPTY, townId: "vernon" },
      "We have three hours tonight, two kids, and don't want to spend much. Find something Christmassy.",
    );
    expect(out.view.reply).not.toMatch(/\bIs they\b/);
  });
});
