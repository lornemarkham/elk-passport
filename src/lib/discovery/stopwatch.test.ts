import { describe, expect, it } from "vitest";
import { stopwatch } from "./stopwatch";

describe("stopwatch (M2020)", () => {
  it("names each wait by when it settled, then the marks, then the count", async () => {
    let t = 0;
    const took = stopwatch(() => t);
    let release!: (v: string) => void;
    const slow = new Promise<string>((r) => (release = r));
    const both = Promise.all([
      took.wait("reader", slow),
      took.wait("corpus", Promise.resolve(1)),
    ]);
    t = 4;
    await Promise.resolve();
    t = 310;
    release("me");
    expect(await both).toEqual(["me", 1]);
    took.mark("waits");
    t = 420;
    took.mark("shape");
    expect(took.line(11435)).toBe(
      "corpus=4 reader=310 waits=310 shape=420 n=11435",
    );
  });

  it("records a wait that rejects, and still rejects", async () => {
    let t = 0;
    const took = stopwatch(() => t);
    t = 7;
    await expect(
      took.wait("insiders", Promise.reject(new Error("down"))),
    ).rejects.toThrow("down");
    expect(took.line(0)).toBe("insiders=7 n=0");
  });
});
