import { describe, expect, it } from "vitest";
import {
  aboutReply,
  decide,
  isFiller,
  isQuestion,
  looksUnfinished,
} from "./dialogue";
import { claimsGrounded, fillTokens, namesGrounded } from "./ground";
import {
  childAgeOf,
  kidPhrase,
  mergeProfile,
  parseProfile,
  profileChips,
  readProfile,
} from "./profile";
import type { Card } from "./respond";

describe("profile: what the person said stays said", () => {
  it("reads 'my five-year-old niece' as a child with an age and a relation", () => {
    const p = readProfile(undefined, [
      "I want to take my five-year-old niece out",
    ]);
    expect(p.kids).toEqual([{ age: 5, who: "niece" }]);
    expect(childAgeOf(p)).toBe(5);
    expect(kidPhrase(p)).toBe("a 5-year-old niece");
  });

  it("takes the age from the answer to 'how old is she?'", () => {
    const asked = readProfile(undefined, ["taking my niece out"]);
    expect(childAgeOf(asked)).toBeUndefined();
    for (const answer of ["5", "five", "she's five", "5 years old"])
      expect(childAgeOf(readProfile(asked, [answer]))).toBe(5);
  });

  it("reads two kids and the younger one governs", () => {
    const p = readProfile(undefined, ["two kids, a 4 and 7 year old"]);
    expect(p.kids).toHaveLength(2);
    expect(childAgeOf(p)).toBe(4);
  });

  it("does not take '4pm' or '3 hours' for an age", () => {
    const p = readProfile(undefined, [
      "we have 3 hours with the kids, starting at 4",
    ]);
    expect(childAgeOf(p)).toBeUndefined();
  });

  it("remembers interests and what they won't do", () => {
    const p = readProfile(undefined, [
      "She loves animals, but she doesn't like being cold",
    ]);
    expect(p.likes).toEqual(["animals"]);
    expect(p.avoid).toEqual(["cold"]);
  });

  it("reads a window 'from 4 to 10' as the evening", () => {
    const p = readProfile(undefined, ["a first date, from 4 to 10"]);
    expect(p.couple).toBe(true);
    expect(p.window).toEqual({ from: 960, to: 1320 });
    expect(profileChips(p)).toContain("4 pm – 10 pm");
  });

  it("lets a changed mind win: a correction to the age, then a date instead of kids", () => {
    let p = readProfile(undefined, ["my niece is five"]);
    p = readProfile(p, ["actually she's six"]);
    expect(childAgeOf(p)).toBe(6);
    p = readProfile(p, ["forget that, it's a first date"]);
    expect(p.kids).toBeUndefined();
    expect(p.couple).toBe(true);
  });

  it("is validated: a tampered profile cannot carry anything but the fields", () => {
    expect(
      parseProfile({
        kids: [{ age: 99, who: "<script>" }, { age: 5 }],
        likes: ["x".repeat(80), "cats"],
        evil: "yes",
      }),
    ).toEqual({ kids: [{}, { age: 5 }], likes: ["cats"] });
    expect(parseProfile("nope")).toBeUndefined();
  });

  it("merges a model's additions without growing without bound", () => {
    let p = readProfile(undefined, ["my niece is five"]);
    for (let i = 0; i < 20; i++) p = mergeProfile(p, { likes: [`thing ${i}`] });
    expect(p.likes!.length).toBeLessThanOrEqual(8);
    expect(childAgeOf(p)).toBe(5);
  });
});

describe("policy: not every utterance is a search", () => {
  const profile = (s: string) => readProfile(undefined, [s]);
  it("waits through hesitation and unfinished thoughts", () => {
    for (const said of ["um, so, yeah", "uh... hmm", "okay so"]) {
      expect(isFiller(said)).toBe(true);
      expect(
        decide({
          said,
          actions: [{ kind: "search", said }],
          profile: {},
          hasScreen: false,
        }).kind,
      ).toBe("wait");
    }
    for (const said of [
      "I want to find something for her and",
      "we could go to the, um,",
      "somewhere with",
    ])
      expect(looksUnfinished(said)).toBe(true);
    expect(looksUnfinished("Save that")).toBe(false);
    expect(looksUnfinished("Find me hot chocolate.")).toBe(false);
  });

  it("asks a child's age before offering anything, once", () => {
    const said = "I want to take my niece out this Saturday";
    const p = profile(said);
    const move = decide({
      said,
      actions: [{ kind: "search", said }],
      profile: p,
      hasScreen: false,
    });
    expect(move.kind).toBe("ask");
    if (move.kind === "ask") {
      expect(move.topic).toBe("age");
      expect(move.reply).toMatch(/how old/i);
      expect(move.chips.map((c) => c.label)).toContain("5");
    }
    // Asked already: it does not ask twice.
    const again = decide({
      said,
      actions: [{ kind: "search", said }],
      profile: { ...p, asked: ["age"] },
      hasScreen: false,
    });
    expect(again.kind).not.toBe("ask");
  });

  it("remembers a statement that asks for nothing and asks one question", () => {
    const said = "My niece is five.";
    const move = decide({
      said,
      actions: [{ kind: "search", said }],
      profile: profile(said),
      hasScreen: false,
    });
    expect(move.kind).toBe("ask");
  });

  it("runs the actions a tap or a pointing sentence asks for", () => {
    expect(
      decide({
        said: "save the second one",
        actions: [{ kind: "save", id: "a" }],
        profile: {},
        hasScreen: true,
      }).kind,
    ).toBe("go");
  });

  it("tells a question about a card from an instruction", () => {
    expect(isQuestion("Is the first one far from downtown?")).toBe(true);
    expect(isQuestion("does it cost anything")).toBe(true);
    expect(isQuestion("Find somewhere cozy")).toBe(false);
  });
});

describe("answers about a card say only what Atlas states", () => {
  const card = {
    id: "a",
    title: "Allan Brooks Nature Centre",
    kind: "Place",
    role: "do",
    reasons: ["Atlas says it's for families"],
    distance: "3.3 km away",
    href: "/x",
    directions: "/y",
  } as unknown as Card;
  it("answers distance from the card, honestly a straight line", () => {
    expect(aboutReply(card, "is it far?", "around Vernon")).toMatch(
      /3\.3 km away — a straight line/,
    );
  });
  it("says Atlas doesn't state hours or a price rather than guessing", () => {
    const r = aboutReply(
      card,
      "is it open today and does it cost anything",
      "x",
    );
    expect(r).toMatch(/doesn't state hours/);
    expect(r).toMatch(/doesn't state a price/);
  });
  it("answers age from what Atlas says, not from the word 'nature'", () => {
    expect(aboutReply(card, "is it ok for a five year old?", "x")).toMatch(
      /Atlas says it's for families/,
    );
    expect(
      aboutReply(
        { ...card, reasons: [] },
        "is it ok for a five year old?",
        "x",
      ),
    ).toMatch(/doesn't state an age rule/);
  });
});

describe("grounding: a model's words cannot name or state what Atlas did not", () => {
  const cards = [
    { n: 1, title: "Polson Park" },
    { n: 2, title: "Allan Brooks Nature Centre" },
  ];
  it("puts the real title where the token is, and refuses a card that is not there", () => {
    expect(fillTokens("Try {2} first.", cards)).toBe(
      "Try Allan Brooks Nature Centre first.",
    );
    expect(fillTokens("Try {3} first.", cards)).toBeUndefined();
  });
  it("refuses a place typed from memory, however plausible", () => {
    expect(namesGrounded("The Vernon Nature Centre has birdwatching.")).toBe(
      false,
    );
    expect(namesGrounded("Try {1}, then maybe {2}. Atlas doesn't say.")).toBe(
      true,
    );
    expect(namesGrounded("Try the one on card 3.")).toBe(false);
  });
  it("refuses a price, hour or distance that is not in the facts", () => {
    const facts = "distance: 3.3 km away | price: Free admission";
    expect(claimsGrounded("It's 3.3 km away and free.", facts)).toBe(true);
    expect(claimsGrounded("Tickets are $12.", facts)).toBe(false);
    expect(claimsGrounded("It opens at 9 am.", facts)).toBe(false);
    expect(claimsGrounded("It's 2 km away.", facts)).toBe(false);
  });
});
