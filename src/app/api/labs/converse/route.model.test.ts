// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";

/**
 * **The conversational model in the route (M1202)**, with the model faked:
 * what the route does with each move it can choose, and the two rules the
 * code keeps whatever a model says.
 */
const corpus = path.resolve(
  __dirname,
  "../../../../../docs/product/christmas/verification/atlas-candidates-2026-10-24.json.gz",
);
const parsed = JSON.parse(gunzipSync(readFileSync(corpus)).toString("utf8"));
const pool = forDiscoveryPool(
  (Array.isArray(parsed) ? parsed : parsed.candidates).map(
    candidateToExperience,
  ),
  new Date("2026-11-28T20:00:00Z"),
);

const decide = vi.fn();
const present = vi.fn();
const warm = vi.fn(async () => undefined);
vi.mock("@/lib/converse/pool.server", () => ({
  conversationPool: vi.fn(async () => pool),
}));
vi.mock("@/lib/converse/dialogue.model", () => ({
  CONVERSE_MODEL: () => "gpt-4.1-mini",
  modelConfigured: () => true,
  decideWithModel: (...a: unknown[]) => decide(...a),
  presentWithModel: (...a: unknown[]) => present(...a),
  warmModel: () => warm(),
}));
vi.mock("@/lib/converse/model", async (orig) => ({
  ...(await orig<typeof import("@/lib/converse/model")>()),
  chooseWithModel: async () => ({}),
}));
vi.mock("@/lib/ai/ask/model", () => ({
  readAskWithModel: async (said: string) => ({ by: "words", ask: { said } }),
}));

const { POST } = await import("./route");
const post = async (body: unknown) => {
  const res = await POST(
    new Request("http://localhost/api/labs/converse", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        host: "localhost",
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, ...(await res.json()) };
};
const use = {
  model: "gpt-4.1-mini",
  inputTokens: 1000,
  outputTokens: 100,
  ms: 5,
};
const start = { townId: "vernon" };

beforeEach(() => {
  decide.mockReset();
  present.mockReset();
  warm.mockClear();
});

describe("a model that answers", () => {
  it("a question about what is on screen is answered, and the screen does not change", async () => {
    const a = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    decide.mockResolvedValue({
      move: "answer",
      reply:
        "It's the closest of the three, and Atlas doesn't say what it costs.",
      chips: [{ label: "Save it", say: "Save the first one" }],
      use,
    });
    const b = await post({ state: a.state, said: "is the first one close?" });
    expect(b.move).toBe("say");
    expect(b.view.reply).toMatch(/closest of the three/);
    expect(b.view.cards.map((c: { id: string }) => c.id)).toEqual(
      a.view.cards.map((c: { id: string }) => c.id),
    );
    expect(b.view.suggestions[0].label).toBe("Save it");
    expect(b.meter.by).toBe("model");
    expect(b.meter.costUsd).toBeCloseTo(0.00056, 5);
  });

  it("a search is searched with the model's brief, then spoken by the model about the real cards", async () => {
    decide.mockResolvedValue({
      move: "search",
      brief: "Somewhere indoors with animals for a five-year-old on Saturday",
      profile: { kids: [{ age: 5, who: "niece" }], likes: ["animals"] },
      chips: [],
      use,
    });
    present.mockImplementation(
      async ({ cards }: { cards: { title: string }[] }) => ({
        reply: `I'd start with ${cards[0]!.title}.`,
        question: "Is she happy to walk a bit?",
        chips: [{ label: "Yes", say: "She's happy to walk" }],
        use,
      }),
    );
    const out = await post({
      state: start,
      said: "she's five and loves animals, take us somewhere",
    });
    expect(out.state.said).toEqual([
      "Somewhere indoors with animals for a five-year-old on Saturday",
    ]);
    expect(out.view.reply).toBe(`I'd start with ${out.view.cards[0].title}.`);
    expect(out.state.thread.at(-1)).toEqual({
      from: "it",
      text: out.view.reply,
    });
    expect(out.view.suggestions[0].label).toBe("Yes");
    expect(out.meter.modelCalls).toBe(2);
    expect(out.state.profile.kids).toEqual([{ age: 5, who: "niece" }]);
  });

  it("an act the model names by number is run on that card's real id", async () => {
    const a = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    decide.mockImplementation(async (input: { cards: { id: string }[] }) => ({
      move: "act",
      action: { kind: "save", id: input.cards[1]!.id },
      chips: [],
      use,
    }));
    const b = await post({
      state: a.state,
      said: "ooh, I like the second one, keep that",
    });
    expect(b.state.saved).toEqual([a.view.cards[1].id]);
  });
});

/**
 * **A command the words read holds (ADR 028 §6, M1309).** M1303 saw a local
 * model answer "build me an evening with those" with conversation, where the
 * words alone would have built the plan; and every command turn paid the
 * model's seconds for a sentence the engine writes anyway. So a command is run
 * as read, and the model is not asked at all.
 */
describe("a command the words read holds against the model", () => {
  const answering = () =>
    decide.mockResolvedValue({
      move: "answer",
      reply: "I can help with that. Would you like me to?",
      chips: [],
      use,
    });

  it("'save the second one' saves it without a model call", async () => {
    const a = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    decide.mockClear();
    answering();
    const b = await post({ state: a.state, said: "save the second one" });
    expect(decide).not.toHaveBeenCalled();
    expect(b.state.saved).toEqual([a.view.cards[1].id]);
    expect(b.view.reply).toMatch(/^Saved /);
    expect(b.meter.by).toBe("words");
    expect(b.meter.modelCalls).toBe(0);
    expect(b.meter.modelMs).toBe(0);
  });

  it("'the second one' opens that card without a model call", async () => {
    const a = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    decide.mockClear();
    answering();
    const b = await post({ state: a.state, said: "the second one" });
    expect(decide).not.toHaveBeenCalled();
    expect(b.view.focus?.id).toBe(a.view.cards[1].id);
    expect(b.view.reply).toContain(a.view.cards[1].title);
  });

  it("'build me an evening with those' builds the plan, whatever the model would have said", async () => {
    const a = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    const b = await post({ state: a.state, said: "save the first one" });
    const c = await post({ state: b.state, said: "save the third one" });
    decide.mockClear();
    answering();
    const d = await post({
      state: c.state,
      said: "build me an evening with those",
    });
    expect(decide).not.toHaveBeenCalled();
    expect(d.view.plan?.stops.length).toBeGreaterThan(0);
    expect(d.move).toBe("go");
    expect(d.meter.by).toBe("words");
  });

  it("a question about a card is still the model's to answer", async () => {
    const a = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    decide.mockClear();
    decide.mockResolvedValue({
      move: "answer",
      reply: "Not far at all.",
      chips: [],
      use,
    });
    const b = await post({ state: a.state, said: "is the second one far?" });
    expect(decide).toHaveBeenCalledTimes(1);
    expect(b.view.reply).toBe("Not far at all.");
  });

  it("a model that was cut short counts as a call, and the words decide", async () => {
    decide.mockResolvedValue({
      move: "none",
      chips: [],
      use: { ...use, truncated: true },
    });
    const out = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    expect(out.meter.by).toBe("words");
    expect(out.meter.modelCalls).toBe(1);
    expect(out.meter.modelCut).toBe(1);
    expect(out.meter.tokensOut).toBe(100);
    expect(out.view.cards.length).toBeGreaterThan(0);
  });
});

describe("what the code keeps whatever a model says", () => {
  it("never searches on hesitation, and does not ask the model", async () => {
    decide.mockResolvedValue({
      move: "search",
      brief: "anything",
      chips: [],
      use,
    });
    const out = await post({ state: start, said: "um, so, yeah" });
    expect(out.held).toBe(true);
    expect(out.state.said).toEqual([]);
    expect(decide).not.toHaveBeenCalled();
    expect(out.meter.modelCalls).toBe(0);
  });

  it("asks a child's age first, and does not ask the model", async () => {
    decide.mockResolvedValue({
      move: "search",
      brief: "things for a child",
      chips: [],
      use,
    });
    const out = await post({
      state: start,
      said: "I want to take my niece out",
    });
    expect(out.move).toBe("ask");
    expect(out.view.reply).toMatch(/how old/i);
    expect(out.view.cards).toEqual([]);
    expect(decide).not.toHaveBeenCalled();
    expect(out.meter.modelMs).toBe(0);
  });

  it("the page opening wakes the model along with the corpus", async () => {
    const out = await post({ state: {}, warm: true });
    expect(out.status).toBe(202);
    expect(warm).toHaveBeenCalledTimes(1);
  });

  it("falls back to the words when the model gives nothing", async () => {
    decide.mockResolvedValue(undefined);
    const out = await post({
      state: start,
      said: "Find somewhere cozy for hot chocolate",
    });
    expect(out.meter.by).toBe("words");
    expect(out.view.cards.length).toBeGreaterThan(0);
  });
});
