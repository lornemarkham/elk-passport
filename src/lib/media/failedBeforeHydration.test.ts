import { describe, expect, it, vi } from "vitest";
import { failedBeforeHydration } from "./failedBeforeHydration";

const img = (over: Partial<HTMLImageElement>) =>
  over as unknown as HTMLImageElement;

describe("failedBeforeHydration", () => {
  it("reports an image that finished loading with no pixels", () => {
    const fail = vi.fn();
    failedBeforeHydration(fail)(
      img({ complete: true, naturalWidth: 0, currentSrc: "https://x/a.jpg" }),
    );
    expect(fail).toHaveBeenCalledTimes(1);
  });
  it("leaves a loaded, a still-loading and an absent image alone", () => {
    const fail = vi.fn();
    const ref = failedBeforeHydration(fail);
    ref(img({ complete: true, naturalWidth: 400, currentSrc: "https://x/a" }));
    ref(img({ complete: false, naturalWidth: 0, currentSrc: "https://x/a" }));
    ref(null);
    expect(fail).not.toHaveBeenCalled();
  });
});
