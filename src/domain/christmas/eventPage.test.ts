import { describe, expect, it } from "vitest";

import { headlineWithStatedHours } from "./eventPage";

// Production, 2026-12-17: "Unlock the Mystery "Pop Up" Holiday Event".
const MYSTERY = [
  {
    label: "Hours",
    value:
      "Doors open at 6:45pm, Curtain Call 9:00pm (Fridays: Solo Soiree, Saturdays: Date Night)",
  },
];

describe("headlineWithStatedHours (QA-73d5caed67b2c649)", () => {
  it("quotes the stated hours instead of saying none were listed", () => {
    expect(
      headlineWithStatedHours(
        "Fri, Dec 4 – Thu, Dec 31 · Times not listed",
        MYSTERY,
      ),
    ).toBe(
      "Fri, Dec 4 – Thu, Dec 31 · Doors open at 6:45pm, Curtain Call 9:00pm (Fridays: Solo Soiree, Saturdays: Date Night)",
    );
    expect(
      headlineWithStatedHours("Sat, Dec 19 · Time not listed", [
        { label: "Opening hours", value: "10 a.m. – 4 p.m." },
      ]),
    ).toBe("Sat, Dec 19 · 10 a.m. – 4 p.m.");
  });

  it("keeps a line that already has a time, or facts that state no clock", () => {
    expect(headlineWithStatedHours("Sat, Dec 19 · 6–9 p.m.", MYSTERY)).toBe(
      "Sat, Dec 19 · 6–9 p.m.",
    );
    expect(
      headlineWithStatedHours("Sat, Dec 19 · Time not listed", [
        { label: "Hours", value: "see website" },
        { label: "Parking", value: "Free after 6pm" },
      ]),
    ).toBe("Sat, Dec 19 · Time not listed");
    expect(headlineWithStatedHours(undefined, MYSTERY)).toBeUndefined();
  });
});
