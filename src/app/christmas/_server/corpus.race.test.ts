import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **The age-less read starts alongside the aged one** (M1506, after
 * QA-dca7ad3551639201). A cold family ask used to wait `AGE_WAIT_MS` and
 * then make the age-less read it falls back on, itself cold: 29–58 s to the
 * finder on production. Now both reads start at once, whichever answers is
 * the answer, and the other is kept behind the response.
 */
vi.mock("server-only", () => ({}));
const after = vi.fn((fn: () => unknown) => void fn());
vi.mock("next/server", () => ({ after: (fn: () => unknown) => after(fn) }));
vi.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
}));
const candidates = vi.fn();
vi.mock("@/lib/data/atlas-repo", () => ({
  listDiscoveryCandidates: (age?: number, on?: string) => candidates(age, on),
  listDiscoveryDistances: async () => null,
}));

import { AGE_WAIT_MS, christmasPageFinds, DAY_WAIT_MS } from "./corpus";

const ask = {
  at: "vernon",
  km: 30,
  ages: [4, 7],
  from: "2026-12-20",
  to: "2026-12-20",
};
const today = "2026-12-09";

/** A read per (age, day) the test settles itself. */
function atlas() {
  const reads = new Map<string, (c: unknown[]) => void>();
  candidates.mockImplementation(
    (age?: number, on?: string) =>
      new Promise<unknown[]>((resolve) => {
        reads.set(`${age ?? "-"}/${on ?? "-"}`, resolve);
      }),
  );
  return reads;
}

beforeEach(() => {
  vi.useFakeTimers();
  after.mockClear();
  candidates.mockReset();
});
afterEach(() => vi.useRealTimers());

describe("christmasPageFinds with a bound age", () => {
  it("asks Atlas the age-less day at once, not after the wait", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(ask, today, { boundAge: true });
    await vi.advanceTimersByTimeAsync(0);
    expect([...reads.keys()].sort()).toEqual(["-/2026-12-20", "4/2026-12-20"]);
    // The age-less read is back, the aged one is cold: the page answers at the wait, no later.
    reads.get("-/2026-12-20")!([]);
    await vi.advanceTimersByTimeAsync(AGE_WAIT_MS);
    await expect(answer).resolves.toMatchObject({ ageUnchecked: 4, finds: [] });
    // The verdict is kept for the next look.
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("answers from the age-less read as soon as the wait is over, even cold", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(ask, today, { boundAge: true });
    await vi.advanceTimersByTimeAsync(AGE_WAIT_MS);
    let settled = false;
    void answer.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    reads.get("-/2026-12-20")!([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(true);
    await expect(answer).resolves.toMatchObject({ ageUnchecked: 4 });
  });

  it("keeps the age-less read when the verdict is back in time, and says nothing", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(ask, today, { boundAge: true });
    await vi.advanceTimersByTimeAsync(0);
    reads.get("4/2026-12-20")!([]);
    const value = await answer;
    expect(value).not.toHaveProperty("ageUnchecked");
    // The age-less slice is still filled behind the response, warm for the next cold age.
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("reads once, with the age, when nothing bounds it", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(ask, today);
    await vi.advanceTimersByTimeAsync(0);
    expect([...reads.keys()]).toEqual(["4/2026-12-20"]);
    reads.get("4/2026-12-20")!([]);
    await expect(answer).resolves.not.toHaveProperty("ageUnchecked");
    expect(after).not.toHaveBeenCalled();
  });
});

/**
 * **A cold single day is bound the same way** (QA-87b3740486a25462). A
 * desktop customer chose Tonight and then 10 km; the day's own Atlas read was
 * cold, the address never changed, and they read every date and distance.
 */
describe("christmasPageFinds with a bound day", () => {
  const tonight = { at: "vernon", km: 10, ages: [], from: today, to: today };

  it("answers from the undated slice at the wait, and says the day is unchecked", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(tonight, today, { boundDay: true });
    await vi.advanceTimersByTimeAsync(0);
    expect([...reads.keys()].sort()).toEqual(["-/-", `-/${today}`]);
    reads.get("-/-")!([]);
    await vi.advanceTimersByTimeAsync(DAY_WAIT_MS);
    await expect(answer).resolves.toMatchObject({ dayUnchecked: today });
    // The day keeps filling for the next look.
    expect(after).toHaveBeenCalledTimes(1);
  });

  it("answers the day, and says nothing, when it is back in time", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(tonight, today, { boundDay: true });
    await vi.advanceTimersByTimeAsync(0);
    reads.get(`-/${today}`)!([]);
    await expect(answer).resolves.not.toHaveProperty("dayUnchecked");
  });

  it("keeps the day when only the age is cold", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(ask, today, {
      boundAge: true,
      boundDay: true,
    });
    await vi.advanceTimersByTimeAsync(0);
    expect([...reads.keys()].sort()).toEqual([
      "-/-",
      "-/2026-12-20",
      "4/2026-12-20",
    ]);
    reads.get("-/2026-12-20")!([]);
    await vi.advanceTimersByTimeAsync(AGE_WAIT_MS);
    const value = await answer;
    expect(value).toMatchObject({ ageUnchecked: 4 });
    expect(value).not.toHaveProperty("dayUnchecked");
  });

  it("drops both when the age and the day are cold", async () => {
    const reads = atlas();
    const answer = christmasPageFinds(ask, today, {
      boundAge: true,
      boundDay: true,
    });
    await vi.advanceTimersByTimeAsync(0);
    reads.get("-/-")!([]);
    await vi.advanceTimersByTimeAsync(AGE_WAIT_MS);
    await expect(answer).resolves.toMatchObject({
      ageUnchecked: 4,
      dayUnchecked: "2026-12-20",
    });
  });
});
