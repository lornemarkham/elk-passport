import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

/**
 * **The distance reading is held like the corpus** (mission 1359).
 *
 * Measured on production 2026-12-02: a new origin cost Atlas 2.2–5.2 s warm and
 * 12.6 s cold, and the reading expired flat at ten minutes, so the next person
 * at the same town paid it again. These say the reading now answers from what
 * the instance holds, refreshes behind the request, stands in when Atlas fails,
 * and still gives up after six hours.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

let atlasUp = true;
let reads = 0;
let km = 3;
const reading = (k: number) => ({
  withinKm: 8,
  distances: { a: { state: "measured", km: k, within: true } },
});

const flush = async () => {
  for (let i = 0; i < 5; i++) await vi.advanceTimersByTimeAsync(1);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
  process.env.ATLAS_SERVICE_TOKEN = "distance-test-token";
  atlasUp = true;
  reads = 0;
  km = 3;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", (input: string | URL) => {
    reads += 1;
    const url = String(input);
    const origin = /lat=([^&]+)&lng=([^&]+)/.exec(url);
    const id = origin ? `${origin[1]},${origin[2]}` : "a";
    return atlasUp
      ? Promise.resolve(
          new Response(
            JSON.stringify({
              candidates: [
                { id: "a", distance: reading(km).distances.a },
                { id, distance: { state: "measured", km: 1, within: true } },
                { id: "unplaced" },
              ],
            }),
            { status: 200 },
          ),
        )
      : Promise.reject(new Error("fetch failed"));
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("a town's distance reading", () => {
  it("is read once and answers everyone in that town for ten minutes", async () => {
    const { listDiscoveryDistances } = await import("./atlas-repo");
    const first = await listDiscoveryDistances(50.267, -119.272, 8);
    expect(first.withinKm).toBe(8);
    expect(first.distances.a).toEqual(reading(3).distances.a);
    expect(first.distances).not.toHaveProperty("unplaced");

    vi.setSystemTime(Date.now() + 9 * MINUTE);
    // A block away rounds to the same origin: the same reading, no new read.
    expect(await listDiscoveryDistances(50.2701, -119.2749, 8.4)).toBe(first);
    expect(reads).toBe(1);
  });

  it("past ten minutes answers at once with what it holds and refreshes behind the request", async () => {
    const { listDiscoveryDistances } = await import("./atlas-repo");
    await listDiscoveryDistances(50.27, -119.27, 8);

    vi.setSystemTime(Date.now() + 20 * MINUTE);
    km = 5;
    const held = await listDiscoveryDistances(50.27, -119.27, 8);
    expect(held.distances.a).toEqual(reading(3).distances.a);
    expect(reads).toBe(2);

    await flush();
    const refreshed = await listDiscoveryDistances(50.27, -119.27, 8);
    expect(refreshed.distances.a).toEqual(reading(5).distances.a);
    expect(reads).toBe(2);
  });

  it("an hour on, waits for Atlas — and when Atlas fails, serves the held reading and says so", async () => {
    const { listDiscoveryDistances } = await import("./atlas-repo");
    await listDiscoveryDistances(50.27, -119.27, 8);

    vi.setSystemTime(Date.now() + 2 * HOUR);
    atlasUp = false;
    const stood = await listDiscoveryDistances(50.27, -119.27, 8);
    expect(stood.distances.a).toEqual(reading(3).distances.a);
    expect(reads).toBe(2);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringMatching(
        /120-minute-old lat=50\.27&lng=-119\.27&withinKm=8.* Atlas did not answer/,
      ),
    );
  });

  it("six hours old with Atlas down is an outage, exactly as the corpus is", async () => {
    const { listDiscoveryDistances } = await import("./atlas-repo");
    await listDiscoveryDistances(50.27, -119.27, 8);

    vi.setSystemTime(Date.now() + 7 * HOUR);
    atlasUp = false;
    await expect(
      listDiscoveryDistances(50.27, -119.27, 8),
    ).rejects.toMatchObject({ reason: "unreachable" });
  });

  it("holds forty-eight origins and lets the least recently refreshed go first", async () => {
    const { listDiscoveryDistances } = await import("./atlas-repo");
    for (let i = 0; i < 48; i++) {
      await listDiscoveryDistances(49 + i * 0.05, -119, 8);
    }
    expect(reads).toBe(48);
    // The first origin is still held…
    await listDiscoveryDistances(49, -119, 8);
    expect(reads).toBe(48);
    // …until a forty-ninth arrives, which lets the oldest go.
    await listDiscoveryDistances(55, -119, 8);
    expect(reads).toBe(49);
    await listDiscoveryDistances(49, -119, 8);
    expect(reads).toBe(50);
    // What was refreshed lately is held; re-reading the first let the second go.
    await listDiscoveryDistances(55, -119, 8);
    expect(reads).toBe(50);
    await listDiscoveryDistances(49.05, -119, 8);
    expect(reads).toBe(51);
  });
});
