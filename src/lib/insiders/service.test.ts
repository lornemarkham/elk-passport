import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore, type DocStore } from "@/lib/courtqueue/store";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({}),
}));

/** A memory store that counts its reads and can be told to fail once. */
function counted() {
  const inner = memoryStore();
  const seen = { reads: 0, failNext: false };
  const store: DocStore = {
    ...inner,
    async get(keys) {
      seen.reads++;
      if (seen.failNext) {
        seen.failNext = false;
        throw new Error("supabase down");
      }
      return inner.get(keys);
    },
  };
  return { store, seen };
}

async function load() {
  vi.resetModules();
  delete (globalThis as { __insidersReaders?: unknown }).__insidersReaders;
  const { setInsidersStoreForTests } = await import("./store");
  const service = await import("./service");
  const { store, seen } = counted();
  setInsidersStoreForTests(store);
  return { service, seen };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("publishedListings holds the network for readers (M2021)", () => {
  it("is one hold per server, so a change in an API route clears the page's", async () => {
    const { service: page, seen } = await load();
    await page.publishedListings();
    vi.resetModules(); // a second copy of the module, as Next.js bundles one per route
    const route = await import("./service");
    await route.change((network) => ({ network, result: null }));
    const before = seen.reads;
    await page.publishedListings();
    expect(seen.reads).toBe(before + 1);
  });

  it("reads the store once a minute, not once a request", async () => {
    const { service, seen } = await load();
    const first = await service.publishedListings();
    await service.publishedListings();
    await Promise.all([
      service.publishedListings(),
      service.publishedListings(),
    ]);
    expect(seen.reads).toBe(1);
    // The seed listings are published, so the held answer is not empty.
    expect(first.length).toBeGreaterThan(0);

    vi.advanceTimersByTime(service.READERS_HOLD_MS - 1);
    await service.publishedListings();
    expect(seen.reads).toBe(1);

    vi.advanceTimersByTime(1);
    await service.publishedListings();
    expect(seen.reads).toBe(2);
  });

  it("shares one read between requests already waiting", async () => {
    const { service, seen } = await load();
    await Promise.all([1, 2, 3].map(() => service.publishedListings()));
    expect(seen.reads).toBe(1);
  });

  it("lets this instance see its own change at once", async () => {
    const { service, seen } = await load();
    await service.publishedListings();
    await service.change((network) => ({ network, result: null }));
    const before = seen.reads;
    await service.publishedListings();
    expect(seen.reads).toBe(before + 1);
  });

  it("never holds a failure: Discovery gets no section, the next request asks again", async () => {
    const { service, seen } = await load();
    seen.failNext = true;
    expect(await service.publishedListings()).toEqual([]);
    expect((await service.publishedListings()).length).toBeGreaterThan(0);
    expect(seen.reads).toBe(2);
  });
});
