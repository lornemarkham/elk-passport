import { describe, expect, it } from "vitest";
import { readRequest } from "./read";
import { trustedReading } from "./trust";
import { qualitiesGrounded } from "./model.server";
import type { PlanRequest } from "./request";

const today = "2026-12-16";
const owner =
  "We're a family of four with two kids aged 6 and 10. Nobody skis. We have $200 to spend on Saturday, including lunch. What should we do?";

describe("trustedReading — a model reads meaning, the words keep the facts", () => {
  it("keeps the words' Saturday over a model's wrong date, and drops invented times and money", () => {
    // What qwen3:14b returned for the owner's sentence on 2026-12-16 (M1983).
    const model: PlanRequest = {
      date: "2026-12-17",
      from: 600,
      to: 1020,
      hours: 4,
      party: {
        kind: "family",
        size: 4,
        adults: 2,
        kids: [{ age: 6 }, { age: 10 }],
      },
      budget: {
        total: 200,
        perPerson: 50,
        includes: ["lunch"],
        freeOnly: false,
      },
      avoid: ["skiing"],
      meals: ["lunch"],
      maxDriveMinutes: 30,
      cautions: ["shellfish allergy"],
    };
    const r = trustedReading(
      model,
      readRequest(owner, { today }),
      owner,
      today,
    );
    expect(r.date).toBe("2026-12-19");
    expect(r.from).toBeUndefined();
    expect(r.hours).toBeUndefined();
    expect(r.budget).toEqual({ total: 200, includes: ["lunch"] });
    expect(r.maxDriveMinutes).toBeUndefined();
    expect(r.cautions ?? []).toEqual([]);
    expect(r.avoid).toContain("skiing");
  });

  it("never turns students into children, nor a money word into 'free only'", () => {
    const said =
      "Three students, almost no money, $30 total for the day this Sunday, outdoors is fine";
    const model: PlanRequest = {
      party: { kind: "family", kids: [{}, {}] },
      budget: { freeOnly: true },
      from: 0,
      to: 0,
    };
    const r = trustedReading(model, readRequest(said, { today }), said, today);
    expect(r.party?.kids).toBeUndefined();
    expect(r.party?.kind).not.toBe("family");
    expect(r.budget).toEqual({ total: 30 });
    expect(r.from).toBeUndefined();
  });

  it("takes the model's fuzzy meaning the rules could not read", () => {
    const said =
      "Something low-key for my mum, she gets tired easily and loves gardens and tea";
    const model: PlanRequest = {
      interests: ["nature"],
      moods: ["relaxed"],
      meals: ["coffee"],
    };
    const r = trustedReading(model, readRequest(said, { today }), said, today);
    expect(r.interests).toContain("nature");
    expect(r.moods).toContain("relaxed");
  });

  it("keeps a caution the person said", () => {
    const said = "My friend uses a wheelchair, Saturday, something downtown";
    const r = trustedReading(
      { cautions: ["wheelchair access"] },
      readRequest(said, { today }),
      said,
      today,
    );
    expect(r.cautions?.some((c) => /wheelchair/.test(c))).toBe(true);
  });

  it("drops a model's caution that is a preference, not a need (seen M1983)", () => {
    const said =
      "Me and my mom who uses a wheelchair, I don't drink, and we love hot chocolate";
    const r = trustedReading(
      { cautions: ["I don't drink", "hot chocolate", "wheelchair user"] },
      readRequest(said, { today }),
      said,
      today,
    );
    expect(r.cautions?.some((c) => /drink|chocolate/.test(c))).toBe(false);
    expect(r.cautions?.some((c) => /wheelchair/.test(c))).toBe(true);
  });

  it("takes a model's adult count only when the number sits beside an adult word", () => {
    const teens =
      "Two teenagers aged 14 and 16, something active Saturday afternoon";
    const t = trustedReading(
      { party: { adults: 2 } },
      readRequest(teens, { today }),
      teens,
      today,
    );
    expect(t.party?.adults).toBeUndefined();
    const grown = "Three adults and a dog, Sunday, something outside";
    const g = trustedReading(
      { party: { adults: 3 } },
      readRequest(grown, { today }),
      grown,
      today,
    );
    expect(g.party?.adults).toBe(3);
  });
});

describe("qualitiesGrounded — access, safety, money and diet need an Atlas fact", () => {
  it("refuses claims the facts don't make and keeps the ones they do", () => {
    const facts = "museum · 1.2 km · price not listed · Indoors";
    expect(
      qualitiesGrounded("{1} has step-free access for a wheelchair.", facts),
    ).toBe(false);
    expect(qualitiesGrounded("{1} is safe for a 3-year-old.", facts)).toBe(
      false,
    );
    expect(qualitiesGrounded("{1} fits within the budget.", facts)).toBe(false);
    expect(qualitiesGrounded("{1} has a happy hour menu.", facts)).toBe(false);
    expect(
      qualitiesGrounded("{1} is indoors, out of the weather.", facts),
    ).toBe(true);
    expect(qualitiesGrounded("Entry is free.", "park · Free")).toBe(true);
    expect(
      qualitiesGrounded(
        "{1} is suitable for a 3-year-old.",
        "children: Nothing Atlas holds says it isn't for children",
      ),
    ).toBe(false);
    expect(
      qualitiesGrounded(
        "{1} is family-friendly.",
        "children: Atlas says it's for families",
      ),
    ).toBe(true);
  });
});
