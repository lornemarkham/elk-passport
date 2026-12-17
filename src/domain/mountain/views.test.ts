import { describe, expect, it } from "vitest";
import {
  resolveView,
  routeAsk,
  viewForAnchor,
  viewHref,
  wantsPlan,
} from "./views";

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
  it("keeps short asks on their panel and sends a day to the planner", () => {
    for (const ask of [
      "Coffee before first chair",
      "Which lifts and runs are open?",
      "A late lunch",
      "Where to stay",
      "Stay Friday night or drive up Saturday?",
      "Meet friends at Long John's",
      "a late lunch with the kids",
      // No panel and no plan: Discovery's, held to the mountain (M1975).
      "something weird and wonderful",
    ])
      expect(wantsPlan(ask), ask).toBe(false);
    for (const ask of [
      "We're a family of four with two kids aged 6 and 10. Nobody skis. We have $200 to spend on Saturday, including lunch. What should we do?",
      "my wife and I on Saturday afternoon",
      "what can we do with a 4 year old",
      "under $50 for lunch",
    ])
      expect(wantsPlan(ask), ask).toBe(true);
  });
});
