import { describe, expect, it } from "vitest";
import {
  converseProvider,
  planProvider,
  promptFor,
  thinkingOff,
  withGatewayIdentity,
} from "./provider";

describe("converseProvider — which model Say It talks to (M1261)", () => {
  it("is nothing with no configuration at all", () => {
    expect(converseProvider({})).toBeUndefined();
  });

  it("is the cloud when a key is present and nothing else is said", () => {
    expect(converseProvider({ OPENAI_API_KEY: "sk-x" })).toEqual({
      kind: "cloud",
      apiKey: "sk-x",
      model: "gpt-4.1-mini",
    });
  });

  it("names the cloud model from OPENAI_CONVERSE_MODEL", () => {
    const p = converseProvider({
      OPENAI_API_KEY: "sk-x",
      OPENAI_CONVERSE_MODEL: "gpt-4.1",
    });
    expect(p?.model).toBe("gpt-4.1");
  });

  it("is a local model with no key, on Ollama's default address", () => {
    expect(converseProvider({ CONVERSE_PROVIDER: "local" })).toEqual({
      kind: "local",
      baseURL: "http://127.0.0.1:11434/v1",
      apiKey: "local",
      model: "qwen3:14b",
    });
  });

  it("takes the local address and model from configuration", () => {
    const p = converseProvider({
      CONVERSE_PROVIDER: "local",
      CONVERSE_LOCAL_URL: " http://127.0.0.1:8080/v1 ",
      CONVERSE_LOCAL_MODEL: "qwen3:8b",
    });
    expect(p?.baseURL).toBe("http://127.0.0.1:8080/v1");
    expect(p?.model).toBe("qwen3:8b");
  });

  it("prefers local when it is named, even with a cloud key present", () => {
    expect(
      converseProvider({ CONVERSE_PROVIDER: "local", OPENAI_API_KEY: "sk-x" })
        ?.kind,
    ).toBe("local");
  });

  it("names the cloud but has no key to use, so it is nothing", () => {
    expect(converseProvider({ CONVERSE_PROVIDER: "cloud" })).toBeUndefined();
  });

  it("is nothing when switched off, whatever else is set", () => {
    expect(
      converseProvider({ CONVERSE_PROVIDER: "off", OPENAI_API_KEY: "sk-x" }),
    ).toBeUndefined();
  });
});

describe("promptFor — no thinking pause for local Qwen 3", () => {
  it("adds the no-think switch to a local Qwen 3 prompt", () => {
    const local = converseProvider({ CONVERSE_PROVIDER: "local" })!;
    expect(promptFor(local, "hi")).toBe("/no_think\nhi");
  });

  it("leaves a cloud prompt alone", () => {
    const cloud = converseProvider({ OPENAI_API_KEY: "sk-x" })!;
    expect(promptFor(cloud, "hi")).toBe("hi");
  });
});

describe("thinkingOff — the request parameter Ollama actually honours (M1309)", () => {
  it("turns reasoning off for a local thinking model", () => {
    const local = converseProvider({ CONVERSE_PROVIDER: "local" })!;
    expect(thinkingOff(local)).toEqual({ reasoning_effort: "none" });
    expect(
      thinkingOff({ ...local, model: "deepseek-r1:14b" }).reasoning_effort,
    ).toBe("none");
  });

  it("sends nothing for a local model that does not think", () => {
    const local = converseProvider({
      CONVERSE_PROVIDER: "local",
      CONVERSE_LOCAL_MODEL: "llama3.1:8b",
    })!;
    expect(thinkingOff(local)).toEqual({});
  });

  it("never sends it to the cloud, whose chat models refuse it", () => {
    const cloud = converseProvider({ OPENAI_API_KEY: "sk-x" })!;
    expect(thinkingOff(cloud)).toEqual({});
  });
});

describe("planProvider — the day planner's model through Vercel AI Gateway (M2011)", () => {
  it("is the gateway with Gemini Flash when a gateway key is present", () => {
    expect(planProvider({ AI_GATEWAY_API_KEY: "gw-x" })).toEqual({
      kind: "gateway",
      baseURL: "https://ai-gateway.vercel.sh/v1",
      apiKey: "gw-x",
      model: "google/gemini-2.5-flash",
    });
  });
  it("takes the deployment's own identity when there is no key", () => {
    expect(planProvider({ VERCEL_OIDC_TOKEN: "oidc" })?.apiKey).toBe("oidc");
  });
  it("takes the model from configuration", () => {
    expect(
      planProvider({
        AI_GATEWAY_API_KEY: "k",
        PLAN_AI_MODEL: "google/gemini-2.5-flash-lite",
      })?.model,
    ).toBe("google/gemini-2.5-flash-lite");
  });
  it("is off when told, and falls back to Say It's provider with no identity", () => {
    expect(
      planProvider({ AI_GATEWAY_API_KEY: "k", PLAN_PROVIDER: "off" }),
    ).toBeUndefined();
    expect(planProvider({})).toBeUndefined();
    expect(planProvider({ OPENAI_API_KEY: "sk-x" })?.kind).toBe("cloud");
    expect(
      planProvider({ OPENAI_API_KEY: "sk-x", AI_GATEWAY_API_KEY: "k" })?.kind,
    ).toBe("gateway");
  });
  it("reads the request's identity header", async () => {
    const req = new Request("http://x", {
      headers: { "x-vercel-oidc-token": "from-header" },
    });
    const got = await withGatewayIdentity(req, async () => planProvider({}));
    expect(got?.apiKey).toBe("from-header");
  });
});
