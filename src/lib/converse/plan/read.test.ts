import { describe, expect, it } from "vitest";
import { headcount, mergeRequest, groupBudget, youngest } from "./request";
import { agesIn, dateIn, readRequest } from "./read";

const today = "2026-12-16"; // a Wednesday
const ctx = { today };

describe("readRequest — the rules floor under the model", () => {
  it("reads the owner's production test sentence whole, negation included", () => {
    const r = readRequest(
      "We're a family of four with two kids aged 6 and 10. Nobody skis. We have $200 to spend on Saturday, including lunch. What should we do?",
      ctx,
    );
    expect(r.date).toBe("2026-12-19");
    expect(r.party).toMatchObject({ kind: "family", size: 4, adults: 2 });
    expect(r.party?.kids).toEqual([{ age: 6 }, { age: 10 }]);
    expect(r.avoid).toContain("skiing");
    expect(r.interests ?? []).not.toContain("skiing");
    expect(r.budget).toMatchObject({ total: 200, includes: ["lunch"] });
    expect(r.meals).toContain("lunch");
    expect(headcount(r)).toBe(4);
    expect(groupBudget(r)).toBe(200);
    expect(youngest(r)).toBe(6);
  });

  it("reads a couple's evening with a per-person budget", () => {
    const r = readRequest(
      "My wife and I want a romantic evening tomorrow, maybe $60 each, dinner and something cozy",
      ctx,
    );
    expect(r.date).toBe("2026-12-17");
    expect(r.party).toMatchObject({ kind: "couple", adults: 2 });
    expect(r.budget).toMatchObject({ perPerson: 60 });
    expect(groupBudget(r)).toBe(120);
    expect(r.meals).toContain("dinner");
    expect(r.moods).toEqual(expect.arrayContaining(["romantic", "cozy"]));
    expect(r.from).toBeGreaterThanOrEqual(17 * 60);
  });

  it("reads a solo traveller with no money to spend and no drink", () => {
    const r = readRequest(
      "Travelling solo, I don't drink, free stuff only this Friday afternoon",
      ctx,
    );
    expect(r.party).toMatchObject({ kind: "solo", size: 1 });
    expect(r.avoid).toContain("alcohol");
    expect(r.budget?.freeOnly).toBe(true);
    expect(r.date).toBe("2026-12-18");
    expect(r.from).toBe(13 * 60);
  });

  it("keeps a mixed group's skier: one non-skier is not a no-skiing day", () => {
    const r = readRequest("Four of us, one doesn't ski, Sunday", ctx);
    expect(r.avoid ?? []).not.toContain("skiing");
    expect(r.party?.size).toBe(4);
    expect(r.date).toBe("2026-12-20");
  });

  it("reads indoors and a named date", () => {
    const r = readRequest(
      "Something indoors on Dec 27 with my 4 year old, no shopping",
      ctx,
    );
    expect(r.avoid).toEqual(expect.arrayContaining(["outdoors", "shopping"]));
    expect(r.interests ?? []).not.toContain("shopping");
    expect(r.date).toBe("2026-12-27");
    expect(r.party?.kids).toEqual([{ age: 4 }]);
  });

  it("dates roll into next year and 'the 3rd' into next month", () => {
    expect(dateIn("January 2", today)?.date).toBe("2027-01-02");
    expect(dateIn("on the 3rd", today)?.date).toBe("2027-01-03");
    expect(dateIn("today", today)?.date).toBe(today);
    expect(dateIn("next Wednesday", today)?.date).toBe("2026-12-23");
    expect(dateIn("it's sunny, we sat down", today)).toBeUndefined();
  });

  it("reads ages in the shapes people say them", () => {
    expect(agesIn("kids aged 6 and 10")).toEqual([6, 10]);
    expect(agesIn("a 6-year-old and a 10 year old")).toEqual([6, 10]);
    expect(agesIn("my 6 and 10 year olds")).toEqual([6, 10]);
    expect(agesIn("we are 4")).toEqual([]);
  });
});

describe("mergeRequest — later words win, the rest stays", () => {
  it("changes only what the refinement mentions", () => {
    const first = readRequest(
      "Family of four, kids 6 and 10, $200 Saturday, nobody skis",
      ctx,
    );
    const next = mergeRequest(
      first,
      readRequest("actually let's stay indoors", ctx),
    );
    expect(next.avoid).toEqual(expect.arrayContaining(["skiing", "outdoors"]));
    expect(next.budget?.total).toBe(200);
    expect(next.date).toBe("2026-12-19");
    const out = mergeRequest(
      next,
      readRequest("go outside after all, some fresh air", ctx),
    );
    expect(out.avoid).not.toContain("outdoors");
  });

  it("a skipped meal leaves the day", () => {
    const r = mergeRequest(
      readRequest("lunch and dinner on Saturday", ctx),
      readRequest("skip dinner", ctx),
    );
    expect(r.meals).toEqual(["lunch"]);
  });

  it("reads 'indoors after lunch' as part of the day, and a refinement narrows it", () => {
    const r = readRequest("Make it cheaper and keep us indoors after lunch", {
      today: "2026-12-16",
    });
    expect(r.indoorsAfter).toBe("lunch");
    expect(r.avoid ?? []).not.toContain("outdoors");
    const allDay = mergeRequest({ avoid: ["outdoors"] }, r);
    expect(allDay.avoid ?? []).not.toContain("outdoors");
    expect(allDay.indoorsAfter).toBe("lunch");
    const later = mergeRequest(
      allDay,
      readRequest("actually keep us inside all day", { today: "2026-12-16" }),
    );
    expect(later.indoorsAfter).toBeUndefined();
    expect(later.avoid).toContain("outdoors");
  });
});
