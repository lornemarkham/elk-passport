import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * **October answers within 20 s on Vercel** (M2069). A cold read of Atlas's
 * whole corpus ran 24–61 s on production; past the wait the page says it
 * cannot see what's on, and the fill goes on behind the answer.
 */
vi.mock("server-only", () => ({}));
let pending: Promise<unknown> = new Promise(() => undefined);
vi.mock("@/lib/data/sharedSlice", () => ({
  sharedSlice: () => ({ read: () => pending }),
  FRESH_MS: 0,
  BUCKET_MS: 0,
  LOOKBACK: 0,
  RENEW_BACK: 0,
  CLAIM_SPREAD_MS: 0,
}));
vi.mock("@/lib/data/atlas-repo", () => ({
  discoveryCandidates: async () => ({ candidates: [] }),
}));

import { ANSWER_WITHIN_MS, octoberCandidates } from "./corpus";

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("octoberCandidates' deadline", () => {
  it("answers unanswered, and says so, when the corpus is still filling at 20 s", async () => {
    vi.stubEnv("VERCEL", "1");
    pending = new Promise(() => undefined);
    const read = octoberCandidates();
    await vi.advanceTimersByTimeAsync(ANSWER_WITHIN_MS);
    const answer = await read;
    expect(answer.candidates).toEqual([]);
    expect(answer.outage).toBe("unavailable");
    expect(answer.via).toMatch(
      /^still filling after [\d.]+ s; answered without it/,
    );
    expect(ANSWER_WITHIN_MS).toBeLessThan(25_000);
  });

  it("is the read itself when it is back in time", async () => {
    vi.stubEnv("VERCEL", "1");
    const back = { candidates: [{ id: "a" }], via: "memory, 2 s old" };
    pending = Promise.resolve(back);
    expect(await octoberCandidates()).toBe(back);
  });

  it("never cuts a read short off Vercel", async () => {
    vi.stubEnv("VERCEL", "");
    let land!: (v: unknown) => void;
    pending = new Promise((resolve) => (land = resolve));
    const read = octoberCandidates();
    await vi.advanceTimersByTimeAsync(ANSWER_WITHIN_MS * 3);
    land({ candidates: [{ id: "late" }] });
    expect((await read).candidates).toEqual([{ id: "late" }]);
  });
});
