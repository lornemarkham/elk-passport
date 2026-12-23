// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyAction, newDay, type SnowDay } from "@/domain/snow/day";
import { readOutbox, useSharedSnowDay } from "./store";

const ID = "a".repeat(32);
const SRC = "data:image/jpeg;base64,AAAA";
const ENTRY = "00000000-0000-4000-8000-000000000001";

function day(): SnowDay {
  return newDay({
    id: ID,
    title: "Crew",
    now: "2026-12-23T18:00:00.000Z",
    host: {
      id: "m1",
      name: "Ann",
      discipline: "ski",
      ability: "intermediate",
      ownGear: true,
    },
  });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("weak signal: sesh changes wait on the phone and arrive in order", () => {
  let online = false;
  const posts: unknown[] = [];
  let server: SnowDay;

  beforeEach(() => {
    localStorage.clear();
    online = true;
    posts.length = 0;
    server = day();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (!online) throw new TypeError("Failed to fetch");
        if (init?.method === "POST") {
          const { action } = JSON.parse(String(init.body));
          posts.push(action);
          const r = applyAction(server, action, new Date().toISOString());
          if (r.ok) server = r.day;
        }
        return json({ day: server, me: "m1", isOwner: true, seshReady: true });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const entry = {
    type: "seshEntry" as const,
    entry: {
      id: ENTRY,
      mode: "photo" as const,
      challengeId: "photo:view",
      personId: "m1",
      d: "2026-12-23",
      kind: "photo" as const,
    },
    photo: { src: SRC },
  };

  it("keeps an entry made offline, shows it, and sends it once back online", async () => {
    const { result } = renderHook(() => useSharedSnowDay(ID));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    online = false;
    act(() => {
      expect(result.current.act(entry)).toBe(true);
    });
    await waitFor(() => expect(result.current.shared?.queued).toBe(1));
    // Still shown, and kept on the device.
    expect(result.current.day?.seshEntries?.map((e) => e.id)).toEqual([ENTRY]);
    expect(readOutbox(ID)).toHaveLength(1);
    expect(result.current.problem).toMatch(/Saved on your phone/);

    online = true;
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(result.current.shared?.queued).toBe(0));
    expect(posts).toHaveLength(1);
    expect(readOutbox(ID)).toEqual([]);
    expect(result.current.day?.seshEntries?.map((e) => e.id)).toEqual([ENTRY]);
  });

  it("opens from the phone's own copy with no signal", async () => {
    const first = renderHook(() => useSharedSnowDay(ID));
    await waitFor(() => expect(first.result.current.status).toBe("ready"));
    first.unmount();
    online = false;
    const again = renderHook(() => useSharedSnowDay(ID));
    await waitFor(() => expect(again.result.current.status).toBe("ready"));
    expect(again.result.current.day?.title).toBe("Crew");
  });

  it("does not queue a change that is not safe to repeat", async () => {
    const { result } = renderHook(() => useSharedSnowDay(ID));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    online = false;
    act(() => {
      result.current.act({ type: "say", id: "x", by: "m1", text: "hello" });
    });
    await waitFor(() =>
      expect(result.current.problem).toMatch(/didn't reach the crew/),
    );
    expect(readOutbox(ID)).toEqual([]);
  });
});
