import { describe, expect, it, vi } from "vitest";

const conversationPool = vi.fn<
  (today: string, now: Date, childAge?: number) => Promise<unknown[]>
>(async () => []);
vi.mock("@/lib/converse/pool.server", () => ({
  conversationPool: (...args: Parameters<typeof conversationPool>) =>
    conversationPool(...args),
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
  it("warms the corpus when the page opens: one read, no age, answered at once", async () => {
    conversationPool.mockClear();
    const res = await post({ warm: true });
    expect(res.status).toBe(202);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({ warming: true });
    expect(conversationPool).toHaveBeenCalledTimes(1);
    const [today, now, age] = conversationPool.mock.calls[0]!;
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(now).toBeInstanceOf(Date);
    expect(age).toBeUndefined();
  });
  it("a warm-up is not a turn: forty of them leave the turn budget alone", async () => {
    for (let i = 0; i < 40; i += 1)
      expect((await post({ warm: true })).status).toBe(202);
    expect((await post({ state: {}, said: "Surprise me" })).status).toBe(200);
  });
  it("does not let a warm-up that fails become an error anyone sees", async () => {
    conversationPool.mockRejectedValueOnce(new Error("Atlas is down"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const res = await post({ warm: true });
    expect(res.status).toBe(202);
    await new Promise((r) => setTimeout(r, 0));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("warm-up could not read the corpus"),
    );
    warn.mockRestore();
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
