import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  who: { key: null as string | null, admin: false },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/contributions/server", async () => {
  const { NextResponse } = await import("next/server");
  return {
    json: (b: unknown, status = 200) => NextResponse.json(b, { status }),
    handle: async (
      request: Request,
      _l: string,
      _w: unknown,
      fn: (b: Record<string, unknown>) => Promise<Response>,
    ) => fn(request.method === "GET" ? {} : await request.json()),
    contributor: async () => ({
      primary: state.who.key ?? "anon_x",
      recognisedBy: state.who.key ? "account" : "address",
    }),
  };
});
vi.mock("@/lib/insiders/service", () => ({
  actor: async () => ({ role: state.who.admin ? "admin" : "visitor" }),
}));

import { memoryStore } from "@/lib/courtqueue/store";
import { setInsidersStoreForTests } from "@/lib/insiders/store";
import { GET, POST } from "./route";

const ctx = (slug = "avaware") => ({ params: Promise.resolve({ slug }) });
const post = (body: object, slug?: string) =>
  POST(
    new Request("http://x/api", { method: "POST", body: JSON.stringify(body) }),
    ctx(slug),
  );
const get = () => GET(new Request("http://x/api"), ctx());
const words = "Two days that made the mountain feel friendly.";

beforeEach(() => {
  setInsidersStoreForTests(memoryStore());
  state.who = { key: null, admin: false };
});

describe("Avaware stories API", () => {
  it("lets a visitor read but not write", async () => {
    expect((await get()).status).toBe(200);
    expect((await post({ action: "save" })).status).toBe(401);
    expect((await post({ action: "save" }, "nope")).status).toBe(404);
  });

  it("round-trips: save privately, share, edit, remove", async () => {
    state.who = { key: "v_me", admin: false };
    let v = await (await post({ action: "save", doneOn: "2026-03-01" })).json();
    expect(v.mine.status).toBe("private");
    expect(v.published).toEqual([]);

    v = await (
      await post({ action: "save", text: words, share: true, name: "Sam" })
    ).json();
    expect(v.mine.status).toBe("pending");
    expect(v.published).toEqual([]);

    // A stranger sees nothing of it.
    state.who = { key: "v_other", admin: false };
    v = await (await get()).json();
    expect(v.published).toEqual([]);
    expect(v.mine).toBeNull();
    expect(v.pending).toBeUndefined();
    expect((await post({ action: "publish", id: "x" })).status).toBe(403);

    // A reviewer publishes it.
    state.who = { key: "v_admin", admin: true };
    v = await (await get()).json();
    expect(v.pending).toHaveLength(1);
    v = await (await post({ action: "publish", id: v.pending[0].id })).json();
    expect(v.published[0]).toMatchObject({ name: "Sam", text: words });
    expect(JSON.stringify(v)).not.toContain("v_me");

    // The author removes it.
    state.who = { key: "v_me", admin: false };
    v = await (await post({ action: "remove" })).json();
    expect(v.mine).toBeNull();
    expect(v.published).toEqual([]);
  });

  it("an administrator's own words show at once; bad input is refused in words", async () => {
    state.who = { key: "v_admin", admin: true };
    const v = await (
      await post({ action: "save", text: words, share: true, name: "Lorne" })
    ).json();
    expect(v.published).toHaveLength(1);
    const bad = await post({ action: "save", share: true, name: "Lorne" });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toMatch(/sentence/);
  });
});
