import type { Experience } from "@/domain/experience/types";
import { ageEvidence } from "@/domain/discovery/suitability";
import { childEvidence } from "@/domain/discovery/situation";
import { roleOf } from "@/domain/occasion/occasion";

/**
 * **Whether a place is somewhere to take a child, said conservatively (M1202).**
 *
 * The owner asked about taking his five-year-old niece out and was offered a
 * jazz club, a hypnosis show and adult performances. Atlas states an age rule
 * for only a few percent of places (`suitability.ts`: 93% are `unknown`), and
 * the only child test the Lab had was a *stated* adults-only rule — so
 * silence passed, and silence is exactly where jazz clubs live.
 *
 * With a child in the conversation, silence is therefore not enough. In order:
 *
 *  1. **Atlas says a rule shuts the age out** (`excluded`, adults-only) → out.
 *  2. **Atlas says it welcomes the age, is described for families, or prices
 *     the age** (`ageEvidence`) → in, and says why.
 *  3. **It reads as for grown-ups** — a bar, a brewery, a jazz club, a
 *     hypnotist, a comedian, a tasting, 19+ — → out. This is a word test on
 *     the *name and kind*, used only to **remove**, never to recommend.
 *  4. **A dated event** with no word for children or families → out for a
 *     child under nine. A stage show nobody said was for kids is not a guess
 *     worth a morning with a five-year-old.
 *  5. **Somewhere a child can plainly do something** — a playground, a pool, a
 *     library, a rink, a farm, a trail, a café, a bakery — → in, as "nothing
 *     says otherwise", never as "suits a five-year-old".
 *  6. Everything else → out. We would rather show three honest ideas than
 *     eight with a hypnosis show among them.
 *
 * Nothing here claims a place *suits* a child. `reason` is the weakest true
 * sentence: what Atlas states, or that nothing says otherwise.
 */
export interface ChildFit {
  readonly ok: boolean;
  readonly stated: boolean;
  readonly reason?: string;
}

const GROWN_UPS =
  /\b(bar|pub|lounge|tavern|night ?club|brewery|brewing|taproom|distillery|winery|vineyard|cidery|casino|cannabis|dispensary|liquor|burlesque|cabaret|strip|hypno\w*|mentalist|comed(?:y|ian)|stand-?up|improv|jazz|blues|open mic|karaoke|drag|speed dating|singles|wine|beer|cocktails?|tasting|whisk(?:e)?y|sake|19\+|18\+|16\+|adults?|mature|late[- ]night|after[- ]?dark|dj)\b/i;
const FOR_KIDS =
  /\b(kids?|children'?s?|child|family|families|toddlers?|story ?time|puppets?|santa|elves?|grinch|polar express|storybook|nutcracker|petting|sledding|tubing|skating|ice cream|hot chocolate|arcade|trampoline|play ?(?:ground|land|place|centre|center)|splash|zoo|aquarium|farm|library|science|discovery|bowling|mini[- ]golf|rink|swim|pool|aquatic)\b/i;
const CHILD_PLACE =
  /\b(park|playground|library|museum|aquarium|zoo|farm|rink|skat\w*|pool|aquatic|recreation|rec centre|rec center|bowling|arcade|trampoline|indoor play|play ?(?:centre|center|place)|splash|trail|beach|lookout|viewpoint|garden|nature|wildlife|sledding|tubing|bakery|ice cream|gelato|chocolate|candy|caf[eé]|coffee|restaurant|pizza|diner|family|pancake|donut|doughnut|tea|market|farm|petting|science|observatory|train|railway)\b/i;

const textOf = (e: Experience): string =>
  `${e.title} ${e.subtype ?? ""}`.replace(/\s+/g, " ");

const audienceStates = (e: Experience, says: string): boolean =>
  (e.suitability?.statements ?? []).some(
    (s) => s.says === says && (s.scope ?? "subject") === "subject",
  );

/** `age` undefined means a child was mentioned and no age was: be most careful. */
export function childFit(e: Experience, age: number | undefined): ChildFit {
  const evidence = ageEvidence(e, age);
  const adultsRule = (e.suitability?.statements ?? []).some(
    (s) =>
      s.says === "adults-only" &&
      s.strength === "rule" &&
      (s.scope ?? "subject") === "subject",
  );
  if (adultsRule || evidence.verdict === "excluded")
    return { ok: false, stated: true };

  if (
    evidence.verdict === "welcome" ||
    evidence.verdict === "priced" ||
    evidence.verdict === "described"
  )
    return {
      ok: true,
      stated: true,
      reason:
        evidence.verdict === "welcome"
          ? `Atlas says it admits a ${evidence.age}-year-old`
          : evidence.verdict === "priced"
            ? `Atlas has a price for a ${evidence.age}-year-old`
            : "Atlas describes it for families — no stated age rule",
    };
  if (audienceStates(e, "children") || audienceStates(e, "families"))
    return { ok: true, stated: true, reason: "Atlas says it's for families" };

  const text = textOf(e);
  if (GROWN_UPS.test(text) && !FOR_KIDS.test(text))
    return { ok: false, stated: false };
  if (roleOf(e) === "drink") return { ok: false, stated: false };

  const little = age === undefined || age < 9;
  if (e.kind === "Event") {
    if (FOR_KIDS.test(text))
      return {
        ok: true,
        stated: false,
        reason: "The name says it's for children or families",
      };
    return { ok: !little && !GROWN_UPS.test(text), stated: false };
  }

  const things = childEvidence(e);
  if (things.length)
    return {
      ok: true,
      stated: true,
      reason: `Atlas lists ${things.slice(0, 2).join(" and ").toLowerCase()}`,
    };
  if (CHILD_PLACE.test(text) || FOR_KIDS.test(text))
    return {
      ok: true,
      stated: false,
      reason: "Nothing Atlas holds says it isn't for children",
    };
  return { ok: false, stated: false };
}

/** The pool with only what a child could plausibly be taken to. */
export function forChild(
  pool: readonly Experience[],
  age: number | undefined,
): Experience[] {
  return pool.filter((e) => childFit(e, age).ok);
}
