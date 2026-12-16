import { describe, expect, it } from "vitest";
import { dollarsOf, pricesOf, sameName } from "./candidates";

describe("prices from Atlas's own words", () => {
  it("reads labelled adult and child prices and ignores a family pass", () => {
    expect(
      pricesOf(
        "Admission Pricing: Adult (18+): $18.00 Senior (65+): $15.00 Student (with valid ID): $15.00 Youth (6-17): $12.00 Child (5 and under): Free Family (2 adults + up to 3 youth): $40.00 Members: FREE",
      ),
    ).toEqual({ adult: 18, child: 12 });
  });
  it("reads one bare amount as everybody's", () => {
    expect(pricesOf("Tickets: $25")).toEqual({ adult: 25, child: 25 });
    expect(dollarsOf("Tickets: $25")).toBe(25);
  });
  it("reads only the price it can attribute", () => {
    expect(pricesOf("Youth (6-18yrs) Admission: $5")).toEqual({ child: 5 });
  });
  it("refuses a list it cannot attribute", () => {
    expect(pricesOf("$10, $15 or $25 depending")).toBeUndefined();
  });
  it("one name for a record Atlas holds twice", () => {
    expect(
      sameName("The Terrace Restaurant at Mission Hill Family Estate Winery"),
    ).toBe(sameName("Terrace Restaurant at Mission Hill Family Estate"));
  });
});
