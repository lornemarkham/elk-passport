import { describe, expect, it } from "vitest";
import { resolveView, routeAsk, viewForAnchor, viewHref } from "./views";

describe("mountain views", () => {
  it("knows a view, and falls back to the day", () => {
    expect(resolveView("coffee")).toBe("coffee");
    expect(resolveView("nope")).toBe("plan");
    expect(resolveView(undefined)).toBe("plan");
  });
  it("keeps older anchors working", () => {
    expect(viewForAnchor("#eat")).toBe("coffee");
    expect(viewForAnchor("#sesh")).toBe("crew");
    expect(viewForAnchor("#unknown")).toBeUndefined();
  });
  it("reads a sentence to the panel that answers it", () => {
    expect(routeAsk("Coffee before first chair")).toBe("coffee");
    expect(routeAsk("Should we stay Friday night at the Bulldog?")).toBe(
      "stay",
    );
    expect(routeAsk("meet friends at Long John's")).toBe("apres");
    expect(routeAsk("which runs are open")).toBe("lifts");
    expect(routeAsk("where can we cut a Christmas tree")).toBe("nearby");
    expect(routeAsk("a late lunch with the kids")).toBe("lunch");
    expect(routeAsk("something weird and wonderful")).toBeNull();
    expect(routeAsk("   ")).toBeNull();
  });
  it("builds addresses that carry the date and the view", () => {
    expect(viewHref("/snow/silverstar", "plan")).toBe("/snow/silverstar");
    expect(viewHref("/snow/silverstar", "stay", "2026-12-19")).toBe(
      "/snow/silverstar?date=2026-12-19&view=stay",
    );
  });
});
