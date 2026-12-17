// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";
import { resetLedger } from "@/lib/converse/plan/usage.server";

vi.mock("@/lib/converse/plan/pool.server", () => ({
  planPool: async () => ({ pool, outage: false }),
}));
vi.mock("server-only", () => ({}));

const { POST } = await import("./route");

let client = 100;
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://localhost/api/plan", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        host: "localhost",
        "x-forwarded-for": `10.1.0.${++client}`,
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );

const SAID =
  "Two adults skiing at SilverStar on December 19, from 8am to 7pm. Coffee before 9am, skiing until 1pm, late lunch at 1:30pm, drinks at Long John's at 4pm.";

/** A gateway that answers each call the way the planner asks for: understand, then choose. */
function gateway(
  reply: (system: string) => unknown,
  status = 200,
): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    const content = JSON.stringify(reply(body.messages[0].content));
    return status === 200
      ? new Response(
          JSON.stringify({
            id: "x",
            object: "chat.completion",
            created: 1,
            model: body.model,
            choices: [
              {
                index: 0,
                finish_reason: "stop",
                message: { role: "assistant", content },
              },
            ],
            usage: { prompt_tokens: 1000, completion_tokens: 200 },
          }),
          { headers: { "content-type": "application/json" } },
        )
      : new Response("{}", { status });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetLedger();
});

describe("/api/plan through Vercel AI Gateway", () => {
  it("calls the gateway with the deployment's identity and the configured model", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-12-16");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("CONVERSE_PROVIDER", "");
    const fetchMock = gateway((system) =>
      system.startsWith("You turn")
        ? {
            // The model gets the date WRONG (Friday) and invents a 9–noon window:
            // the words' reading keeps the facts.
            date: "2026-12-18",
            from: 540,
            to: 720,
            interests: ["skiing", "coffee"],
          }
        : { picks: [], summary: "Skate at {99}." },
    );
    const res = await post(
      { said: SAID, at: "silverstar", theme: "snow" },
      { "x-vercel-oidc-token": "oidc-abc" },
    );
    const { answer, meter } = await res.json();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe(
      "https://ai-gateway.vercel.sh/v1/chat/completions",
    );
    expect(
      (init as RequestInit & { headers: Headers }).headers instanceof Headers
        ? (init!.headers as Headers).get("authorization")
        : (init!.headers as Record<string, string>).authorization,
    ).toBe("Bearer oidc-abc");
    expect(JSON.parse(String(init!.body)).model).toBe(
      "google/gemini-2.5-flash",
    );
    expect(meter).toMatchObject({
      by: "model",
      via: "gateway",
      model: "google/gemini-2.5-flash",
    });
    expect(meter.costUsd).toBeGreaterThan(0);
    // The words' facts stand over the model's.
    expect(answer.date).toBe("2026-12-19");
    expect(answer.window).toEqual({ from: "8:00 a.m.", to: "7:00 p.m." });
    const titles = answer.stops.map(
      (s: { id: string }) => answer.cards[s.id].title,
    );
    expect(titles).toContain("Long Johns Pub");
    // A place number the model made up is refused, not shown.
    expect(answer.summary).not.toMatch(/Skate/);
  });

  it("takes another model from PLAN_AI_MODEL", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-12-16");
    vi.stubEnv("AI_GATEWAY_API_KEY", "gw-key");
    vi.stubEnv("PLAN_AI_MODEL", "google/gemini-2.5-flash-lite");
    const fetchMock = gateway(() => ({}));
    await post({ said: SAID, at: "silverstar" });
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body)).model).toBe(
      "google/gemini-2.5-flash-lite",
    );
  });

  it("falls back to the rules, and says so, when the gateway fails", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-12-16");
    vi.stubEnv("AI_GATEWAY_API_KEY", "gw-key");
    gateway(() => ({}), 500);
    const res = await post({ said: SAID, at: "silverstar", theme: "snow" });
    expect(res.status).toBe(200);
    const { answer, meter } = await res.json();
    expect(meter.by).toBe("words");
    expect(meter.model).toBe("google/gemini-2.5-flash");
    expect(answer.stops.length).toBeGreaterThan(0);
    expect(answer.date).toBe("2026-12-19");
  });

  it("stops calling the gateway at the day's spend ceiling", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-12-16");
    vi.stubEnv("AI_GATEWAY_API_KEY", "gw-key");
    vi.stubEnv("PLAN_AI_DAILY_USD", "0");
    const fetchMock = gateway(() => ({}));
    const { meter } = await (
      await post({ said: SAID, at: "silverstar" })
    ).json();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(meter.paused).toMatch(/ceiling/);
    expect(meter.by).toBe("words");
  });

  it("plans by rules with no gateway identity at all", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-12-16");
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("VERCEL_OIDC_TOKEN", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    const { meter } = await (
      await post({ said: SAID, at: "silverstar" })
    ).json();
    expect(meter).toMatchObject({ by: "words", model: null, via: null });
  });
});
