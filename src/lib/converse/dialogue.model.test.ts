// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const create = vi.fn();
vi.mock("openai", () => ({
  default: class {
    chat = { completions: { create } };
  },
}));

const { decideWithModel, presentWithModel, warmModel, MAX_TOKENS } =
  await import("./dialogue.model");

/**
 * **The reply contract is short and capped (M1309).** A turn's time is the
 * model's output, so every call carries a cap and asks for one or two
 * sentences; a reply the cap cuts is not used but is counted. A model on this
 * machine is woken when the page opens; the cloud never is.
 */
const env = { ...process.env };
beforeEach(() => {
  create.mockReset();
  process.env.CONVERSE_PROVIDER = "local";
  process.env.CONVERSE_LOCAL_MODEL = "qwen3:14b";
  delete process.env.OPENAI_API_KEY;
});
afterEach(() => {
  process.env = { ...env };
});

const cards = [
  {
    n: 1,
    id: "a",
    title: "The Boarding House Cafe",
    facts: ["kind: cafe", "distance: 250 m"],
  },
];
const state = { shown: ["a"], saved: [], said: [], thread: [] };
const input = {
  said: "is it far?",
  state: state as never,
  profile: {},
  cards,
  asked: [],
};
const completion = (
  content: string,
  finish_reason = "stop",
  completion_tokens = 40,
) => ({
  choices: [{ finish_reason, message: { content } }],
  usage: { prompt_tokens: 900, completion_tokens },
});

describe("the reply contract", () => {
  it("decide is capped and asks for one or two sentences", async () => {
    create.mockResolvedValueOnce(
      completion('{"move":"answer","reply":"{1} is 250 m away."}'),
    );
    const out = await decideWithModel(input);
    expect(create).toHaveBeenCalledTimes(1);
    const req = create.mock.calls[0]![0];
    expect(req.max_tokens).toBe(MAX_TOKENS.decide);
    expect(MAX_TOKENS.decide).toBeLessThanOrEqual(300);
    expect(req.messages[0].content).toMatch(/ONE or TWO short sentences/);
    expect(req.messages[0].content).toMatch(/ONLY the fields this move needs/);
    expect(req.messages[1].content).toMatch(/^\/no_think\n/);
    expect(req.reasoning_effort).toBe("none");
    expect(out?.move).toBe("answer");
    expect(out?.reply).toBe("The Boarding House Cafe is 250 m away.");
    expect(out?.use?.outputTokens).toBe(40);
  });

  it("the cloud gets the same contract without the local-only switches", async () => {
    process.env.CONVERSE_PROVIDER = "cloud";
    process.env.OPENAI_API_KEY = "sk-test";
    create.mockResolvedValueOnce(
      completion('{"move":"answer","reply":"{1} is 250 m away."}'),
    );
    await decideWithModel(input);
    const req = create.mock.calls[0]![0];
    expect(req.model).toBe("gpt-4.1-mini");
    expect(req.max_tokens).toBe(MAX_TOKENS.decide);
    expect(req.reasoning_effort).toBeUndefined();
    expect(req.messages[1].content).not.toMatch(/no_think/);
  });

  it("present is capped lower still", async () => {
    create.mockResolvedValueOnce(
      completion(
        '{"reply":"I would start with {1}.","question":"Walk there?"}',
      ),
    );
    const out = await presentWithModel(input);
    expect(create.mock.calls[0]![0].max_tokens).toBe(MAX_TOKENS.present);
    expect(MAX_TOKENS.present).toBeLessThan(MAX_TOKENS.decide);
    expect(out?.reply).toBe(
      "I would start with The Boarding House Cafe. Walk there?",
    );
  });

  it("a decision the cap cut short is not used, but is counted", async () => {
    create.mockResolvedValueOnce(
      completion('{"move":"answer","reply":"It is quite', "length", 280),
    );
    const out = await decideWithModel(input);
    expect(out?.move).toBe("none");
    expect(out?.reply).toBeUndefined();
    expect(out?.use).toMatchObject({ outputTokens: 280, truncated: true });
  });

  it("a presentation the cap cut short leaves the words' reply, and is counted", async () => {
    create.mockResolvedValueOnce(
      completion('{"reply":"I would start with {1}, because', "length", 200),
    );
    const out = await presentWithModel(input);
    expect(out?.reply).toBeUndefined();
    expect(out?.use?.truncated).toBe(true);
  });

  it("a reply that failed grounding still counts the call", async () => {
    create.mockResolvedValueOnce(
      completion('{"reply":"Try the Vernon Nature Centre, 3 km away."}'),
    );
    const out = await presentWithModel(input);
    expect(out?.reply).toBeUndefined();
    expect(out?.use?.outputTokens).toBe(40);
  });
});

describe("waking the model", () => {
  it("a model on this machine is woken with one token", async () => {
    create.mockResolvedValueOnce(completion("", "length", 1));
    await warmModel();
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]![0]).toMatchObject({
      model: "qwen3:14b",
      max_tokens: 1,
    });
  });

  it("the cloud is never woken", async () => {
    process.env.CONVERSE_PROVIDER = "cloud";
    process.env.OPENAI_API_KEY = "sk-test";
    await warmModel();
    expect(create).not.toHaveBeenCalled();
  });

  it("no provider, no call", async () => {
    process.env.CONVERSE_PROVIDER = "off";
    await warmModel();
    expect(create).not.toHaveBeenCalled();
  });

  it("a wake that fails is silent", async () => {
    create.mockRejectedValueOnce(new Error("connection refused"));
    await expect(warmModel()).resolves.toBeUndefined();
  });
});
