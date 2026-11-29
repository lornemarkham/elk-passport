import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/converse/pool.server", () => ({
  conversationPool: vi.fn(async () => []),
}));
vi.mock("server-only", () => ({}));

const { POST } = await import("./route");

const post = (body: unknown, origin = "http://localhost") =>
  POST(
    new Request("http://localhost/api/labs/converse", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin,
        host: "localhost",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

describe("/api/labs/converse", () => {
  it("refuses another site", async () => {
    expect((await post({ said: "hi" }, "https://evil.example")).status).toBe(
      403,
    );
  });
  it("refuses a malformed action rather than guessing", async () => {
    expect((await post({ action: { kind: "nuke" } })).status).toBe(400);
  });
  it("refuses a body too large to be a session", async () => {
    expect((await post({ said: "x", pad: "y".repeat(50_000) })).status).toBe(
      413,
    );
  });
  it("answers a turn from the pool, with the meter, and stores nothing", async () => {
    const res = await post({ state: {}, said: "Surprise me" });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.state.said).toEqual(["Surprise me"]);
    expect(body.meter.by).toBe("words");
    expect(body.meter.costUsd).toBe(0);
  });
});
