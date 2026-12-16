import type { Card, CardDetail } from "./respond";

/**
 * **Keeping a model's sentences tied to Atlas (M1202).**
 *
 * A model writing the spoken reply is the one place a place could be
 * invented, so it is never allowed to type one. It writes `{2}` and the
 * server substitutes the title of card 2 from Atlas; a number outside the
 * cards on screen is a reply thrown away. Prices, clock times, distances and
 * durations it writes must already appear in the facts it was given, or in
 * the person's own words; otherwise the reply is thrown away and the
 * deterministic one stands.
 *
 * This does not make a model *right*. It makes the failure modes it cannot
 * commit: naming a venue Atlas does not hold, or stating a price, hour or
 * distance Atlas did not state. What it can still do is word a true fact
 * badly — which is why the Lab's meter says which sentences a model wrote.
 */
export interface FactCard {
  readonly n: number;
  readonly id: string;
  readonly title: string;
  /** Everything stated about it, as plain lines. */
  readonly facts: readonly string[];
}

const flat = (s: string) => s.toLowerCase().replace(/[\s,]+/g, "");

/** The facts a model may draw on for one card, from what the card already says. */
export function factsOf(card: Card | CardDetail, n: number): FactCard {
  const lines = [
    card.subtype ? `kind: ${card.subtype}` : `kind: ${card.kind}`,
    card.distance ? `distance: ${card.distance}` : undefined,
    card.where ? `where: ${card.where}` : undefined,
    card.when ? `when: ${card.when}` : undefined,
    card.free ? `price: ${card.free}` : undefined,
    card.visit ? `visit: ${card.visit}` : undefined,
    ...card.reasons.map((r) => `reason: ${r}`),
    card.caveat ? `caution: ${card.caveat}` : undefined,
    card.blurb ? `about: ${card.blurb}` : undefined,
    "description" in card && card.description
      ? `about: ${card.description.slice(0, 400)}`
      : undefined,
    ...("facts" in card ? card.facts.map((f) => `${f.label}: ${f.value}`) : []),
  ].filter((x): x is string => Boolean(x));
  return { n, id: card.id, title: card.title, facts: lines };
}

/** `{2}` → the second card's title. Undefined if any token names a card that is not there. */
export function fillTokens(
  text: string,
  cards: readonly { readonly n: number; readonly title: string }[],
): string | undefined {
  let bad = false;
  const out = text.replace(/\{(\d{1,2})\}/g, (_, d: string) => {
    const c = cards.find((x) => x.n === Number(d));
    if (!c) bad = true;
    return c?.title ?? "";
  });
  return bad || /[{}]/.test(out)
    ? undefined
    : out.replace(/\s{2,}/g, " ").trim();
}

const CLAIMS =
  /\$\s?\d[\d,.]*|\b\d{1,2}(?::\d{2})?\s?(?:a\.?m\.?|p\.?m\.?)\b|\b\d+(?:\.\d+)?\s?(?:km|kilomet(?:re|er)s?|minutes?|mins?|hours?|hrs?)\b/gi;

/** Every price, clock time, distance and duration in `text` is in `allowed`. */
export function claimsGrounded(text: string, allowed: string): boolean {
  const haystack = flat(allowed);
  for (const m of text.match(CLAIMS) ?? []) {
    const c = flat(m).replace(/\./g, "");
    if (!haystack.replace(/\./g, "").includes(c)) return false;
  }
  return true;
}

/**
 * A reply names places only through `{n}` tokens. Any other capitalised word
 * in the middle of a sentence that is not an ordinary one (a weekday, a town
 * Passport serves, "Atlas") is a name the model typed from memory, and the
 * whole reply is thrown away. `card 3` is not a name either: it is a leak.
 */
const ORDINARY = new Set(
  (
    "I I'm I'll I'd I've Atlas Saturday Sunday Monday Tuesday Wednesday Thursday Friday January February March April May June July August September October November December " +
    "Christmas Santa Vernon Kelowna Kamloops Salmon Arm Armstrong Coldstream Lumby Enderby Vancouver Okanagan Shuswap Silver Star SilverStar Sicamous Revelstoke Penticton BC Canada " +
    "Passport OK Okay"
  ).split(" "),
);

export function namesGrounded(
  text: string,
  /** Extra proper nouns a caller knows are not invented (the place being planned). */
  extra: readonly string[] = [],
): boolean {
  const known = new Set(extra.flatMap((x) => x.split(/\s+/)));
  if (/\bcards?\s*#?\d/i.test(text)) return false;
  const bare = text.replace(/\{\d{1,2}\}/g, "");
  for (const m of bare.matchAll(/[A-Za-z][A-Za-z’'&-]*/g)) {
    const word = m[0];
    if (!/^[A-Z]/.test(word) || ORDINARY.has(word) || known.has(word)) continue;
    const before = bare.slice(0, m.index).trimEnd();
    // The first word of a sentence is capitalised for being first.
    if (before === "" || /[.!?—:]$/.test(before)) continue;
    return false;
  }
  return true;
}
