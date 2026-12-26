import { afterEach, describe, expect, it, vi } from "vitest";
import { pool } from "@/domain/silverstar/pool.test-helper";

const planPool = vi.fn(async () => ({ pool, outage: false }));
vi.mock("@/lib/converse/plan/pool.server", () => ({
  planPool: () => planPool(),
}));
vi.mock("server-only", () => ({}));

const { POST } = await import("./route");

let client = 0;
const post = (body: unknown, origin = "http://localhost") =>
  POST(
    new Request("http://localhost/api/plan", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin,
        host: "localhost",
        // One client per test, so the per-client limit is its own.
        "x-forwarded-for": `10.0.0.${++client}`,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("/api/plan", () => {
  it("refuses another site, a body too big, and a place it doesn't know", async () => {
    expect(
      (await post({ said: "hi", at: "silverstar" }, "https://evil.example"))
        .status,
    ).toBe(403);
    expect(
      (await post({ said: "x".repeat(25_000), at: "silverstar" })).status,
    ).toBe(413);
    expect((await post({ said: "hi", at: "atlantis" })).status).toBe(400);
  });

  it("plans from the words with no AI switched on, and says so in the meter", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-11-29");
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("CONVERSE_PROVIDER", "");
    const res = await post({
      said: "Family of four, kids 6 and 10, nobody skis, $200 on Saturday including lunch",
      at: "silverstar",
      theme: "snow",
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { answer, meter } = await res.json();
    expect(meter.by).toBe("words");
    expect(meter.model).toBeNull();
    expect(meter.modelCalls).toBe(0);
    expect(meter.costUsd).toBe(0);
    expect(answer.date).toBe("2026-12-05");
    const ids = new Set(pool.map((e) => e.id));
    for (const s of answer.stops) expect(ids.has(s.id)).toBe(true);
  });

  it("ignores a page date in the past or beyond the horizon", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-11-29");
    const { answer } = await (
      await post({
        said: "something for two",
        at: "silverstar",
        date: "2026-01-01",
      })
    ).json();
    expect(answer.date).toBe("2026-11-29");
  });

  it("turns a place down by tap with no words and no model", async () => {
    vi.stubEnv("SILVERSTAR_TODAY", "2026-11-29");
    // Hermetic: no AI switched on, whatever the machine running this has set.
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("CONVERSE_PROVIDER", "");
    const first = await (
      await post({ said: "a day for two, lunch and coffee", at: "silverstar" })
    ).json();
    const gone = first.answer.stops[0].id as string;
    const next = await (
      await post({
        at: "silverstar",
        prior: first.answer.request,
        exclude: gone,
      })
    ).json();
    expect(next.meter.modelCalls).toBe(0);
    expect(next.answer.stops.map((s: { id: string }) => s.id)).not.toContain(
      gone,
    );
  });

  it("says Atlas is down instead of inventing a day", async () => {
    planPool.mockResolvedValueOnce({ pool: [], outage: true });
    const res = await post({ said: "anything", at: "silverstar" });
    expect(res.status).toBe(503);
    expect((await res.json()).message).toMatch(/Atlas/);
  });
});
