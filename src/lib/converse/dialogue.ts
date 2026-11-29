import type { Action } from "./actions";
import { childAgeOf, hasKids, kidPhrase, type Profile } from "./profile";
import type { Card, Suggestion } from "./respond";

/**
 * **Whether to search at all, and what to say first (M1202).**
 *
 * M1183 searched after every utterance: "my niece is five" and "um, so" each
 * produced a result list. A conversation does not do that. This is the policy
 * for a turn — **wait**, **ask**, or **go** — decided from the words, the
 * profile and what is already on screen, deterministically, so that it works
 * with no model at all and so that a model (`dialogue.model.ts`) is only ever
 * choosing among the same three moves.
 *
 * - **wait**: the words are filler, or end mid-thought ("…and she likes").
 *   Nothing is stored and nothing is searched; the box keeps what was said.
 * - **ask**: they told us something, not asked for something, or the one
 *   thing that changes everything is missing (a child's age). Remember it,
 *   say it back, ask one question, offer taps.
 * - **go**: run the actions the words asked for.
 *
 * One question at a time, never the same one twice (`profile.asked`).
 */
export interface Turn {
  readonly from: "you" | "it";
  readonly text: string;
}

export type Move =
  | { readonly kind: "wait"; readonly reply: string }
  | {
      readonly kind: "ask";
      readonly topic: string;
      readonly reply: string;
      readonly chips: readonly Suggestion[];
    }
  /** Answer a question about what is on screen. Changes nothing on it. */
  | {
      readonly kind: "say";
      readonly reply: string;
      readonly chips: readonly Suggestion[];
    }
  | { readonly kind: "go" };

const FILLER_WORDS = new Set(
  (
    "um umm uh uhh er erm ah hmm hm mm mmm like you know i mean sort of kind of well so okay ok " +
    "yeah yes right anyway basically actually and but or then the a an i it is its it's that this " +
    "just maybe probably uh-huh oh"
  ).split(" "),
);

/** Only hesitation: "um, so, yeah…". */
export function isFiller(said: string): boolean {
  const words = said
    .toLowerCase()
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return words.every((w) => FILLER_WORDS.has(w));
}

const DANGLING =
  /(?:,|…|\.\.\.|--|\b(?:and|but|so|or|because|with|for|to|the|a|an|um+|uh+|er+|erm|like|then|if|my|her|his|their|of|about)\s*)$/i;

/** Said as if there is more to come. */
export function looksUnfinished(said: string): boolean {
  const t = said.trim();
  return t.length > 0 && !/[.!?]$/.test(t) && DANGLING.test(t);
}

const REQUEST =
  /\b(find|show|suggest|recommend|looking for|look for|ideas?|what (?:can|should|could|is|are|do)|where (?:can|should|could|do|to)|any(?:thing| ideas| suggestions)?|something|somewhere|plan|build|take|bring|need|want|wanna|would like|i'd like|thinking of|help|surprise|options|places?|things? to do|out|go|get)\b|\?$/i;

/** Words that ask for something, as opposed to telling us something. */
export const hasRequest = (said: string): boolean => REQUEST.test(said);

const AGES: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const asked = (p: Profile | undefined, topic: string) =>
  p?.asked?.includes(topic) === true;

/** What to call the child in a question: "your niece", "your son", "the little one". */
const thePerson = (p: Profile): string => {
  const k = p.kids?.[0];
  return p.kids && p.kids.length > 1
    ? "the kids"
    : k?.who
      ? `your ${k.who}`
      : "the little one";
};

const pronoun = (p: Profile): string => {
  const who = p.kids?.[0]?.who;
  if (p.kids && p.kids.length > 1) return "they";
  if (who && /niece|daughter|granddaughter|goddaughter|stepdaughter/.test(who))
    return "she";
  if (who && /nephew|son|grandson|godson|stepson/.test(who)) return "he";
  return "they";
};

export function decide(input: {
  said: string;
  actions: readonly Action[];
  /** The profile after reading what was just said. */
  profile: Profile;
  /** Whether anything is on screen already. */
  hasScreen: boolean;
  /** Whether an earlier sentence in this conversation already asked for something. */
  pending?: boolean;
}): Move {
  const { said, actions, profile } = input;
  const onlySearch = actions.length === 1 && actions[0]!.kind === "search";
  if (!onlySearch && actions.length > 0) return { kind: "go" };

  if (isFiller(said))
    return {
      kind: "wait",
      reply: "I'm listening — go on whenever you're ready.",
    };
  if (looksUnfinished(said))
    return {
      kind: "wait",
      reply: "Take your time — I'll wait for the rest.",
    };

  if (!onlySearch) return { kind: "go" };

  if (hasKids(profile) && childAgeOf(profile) === undefined) {
    if (!asked(profile, "age")) {
      const who = thePerson(profile);
      return {
        kind: "ask",
        topic: "age",
        reply: `Happy to help with ${who}. How old ${who === "the kids" ? "are they" : `is ${pronoun(profile) === "they" ? "the little one" : pronoun(profile)}`}? It changes what I'd suggest.`,
        chips: AGES.map((n) => ({
          label: `${n}`,
          say: `${n} years old`,
        })),
      };
    }
  }

  if (!hasRequest(said) && !input.hasScreen && !input.pending) {
    const known = kidPhrase(profile);
    if (known && !asked(profile, "likes") && !profile.likes?.length)
      return {
        kind: "ask",
        topic: "likes",
        reply: `${capital(known)} — got it. What's ${pronoun(profile) === "they" ? "their" : pronoun(profile) === "she" ? "her" : "his"} thing: animals, making stuff, or burning off energy?`,
        chips: LIKE_CHIPS,
      };
    if (!asked(profile, "when") && !profile.when && !profile.window)
      return {
        kind: "ask",
        topic: "when",
        reply: known
          ? `${capital(known)} — got it. When are you thinking?`
          : "Got it. When are you thinking, and about how long do you have?",
        chips: WHEN_CHIPS,
      };
  }
  return { kind: "go" };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const LIKE_CHIPS: readonly Suggestion[] = [
  { label: "Animals", say: "They love animals" },
  { label: "Making things", say: "They love making things and crafts" },
  { label: "Running around", say: "They need to burn off energy indoors" },
  {
    label: "Something sweet",
    say: "A treat like hot chocolate would be perfect",
  },
];
const WHEN_CHIPS: readonly Suggestion[] = [
  { label: "This afternoon", say: "This afternoon, for a few hours" },
  { label: "Tonight", say: "Tonight, for a few hours" },
  { label: "This weekend", say: "This weekend" },
];

/**
 * **One question to leave them with, after the answer.** Invites feedback
 * rather than interrogating: it is asked at most once per topic, and only when
 * the answer would change what comes next.
 */
export function followUp(
  profile: Profile,
  cards: readonly Card[],
):
  | { topic: string; question: string; chips: readonly Suggestion[] }
  | undefined {
  if (cards.length === 0) return undefined;
  if (hasKids(profile)) {
    if (!asked(profile, "likes") && !profile.likes?.length)
      return {
        topic: "likes",
        question: `${pronoun(profile) === "they" ? "Are they" : `Is ${pronoun(profile)}`} more into animals, making things, or running around?`,
        chips: LIKE_CHIPS,
      };
    if (!asked(profile, "when") && !profile.when && !profile.window)
      return {
        topic: "when",
        question: "When are you thinking of going?",
        chips: WHEN_CHIPS,
      };
    return undefined;
  }
  if (profile.couple && !profile.window && !asked(profile, "window"))
    return {
      topic: "window",
      question: "What time are you starting, and when do you need to be home?",
      chips: [
        { label: "4 to 10", say: "From 4pm until 10pm" },
        { label: "6 to 11", say: "From 6pm until 11pm" },
      ],
    };
  return undefined;
}

/**
 * **A spoken-length answer for a child's outing, without a model** — what was
 * understood, the one place to lead with and why, the honest limit, and one
 * question. Uses only fields the cards already hold.
 */
export function childReply(
  profile: Profile,
  cards: readonly Card[],
  follow: { question: string } | undefined,
): string {
  const who = kidPhrase(profile) ?? "a child";
  if (cards.length === 0)
    return `I couldn't find anything in Atlas near you that I'd take ${who} to — Atlas rarely states ages, so I only keep places a child can plainly enjoy. Try “further out”, or tell me more about what ${pronoun(profile) === "they" ? "they like" : `${pronoun(profile)} likes`}.`;
  const [lead, second] = cards;
  const why = lead!.reasons[0]?.split(/;| — /)[0]?.replace(/\.$/, "").trim();
  const stated = lead!.reasons.some((r) => /admits|families|children/i.test(r));
  return [
    `For ${who}, I'd start with ${lead!.title}${why ? ` — ${/^(?:Atlas|Nothing|The name)\b/.test(why) ? why : `${why.charAt(0).toLowerCase()}${why.slice(1)}`}` : ""}.`,
    second ? `${second.title} is another to look at.` : undefined,
    stated
      ? undefined
      : "Atlas doesn't state ages for most places, so I've kept to ones where nothing says otherwise — worth a quick check before you go.",
    follow?.question,
  ]
    .filter(Boolean)
    .join(" ");
}

const QUESTION =
  /^\s*(?:is|are|isn'?t|does|do|can|could|will|would|how|what|when|where|which|who|any|tell me|is there)\b|\?\s*$/i;
/** A question rather than an instruction. */
export const isQuestion = (said: string): boolean => QUESTION.test(said);

/**
 * **A plain answer to a question about one card on screen, from what Atlas
 * states about it** — and an honest "Atlas doesn't say" for the rest. Used
 * with no model; a model's answer is held to the same facts (`ground.ts`).
 */
export function aboutReply(card: Card, said: string, from: string): string {
  const lower = said.toLowerCase();
  const t = card.title;
  const say: string[] = [];
  const asks = {
    far: /\b(far|close|near|distance|drive|walk|away|long way)\b/.test(lower),
    when: /\b(open|hours?|when|time|close[sd]?|today|tonight|schedule|day)\b/.test(
      lower,
    ),
    price:
      /\b(cost|price|pay|free|expensive|cheap|how much|ticket|admission)\b/.test(
        lower,
      ),
    age: /\b(kids?|child|children|age|old|niece|nephew|suitable|safe|toddler|baby|family)\b/.test(
      lower,
    ),
  };
  if (asks.far)
    say.push(
      card.distance
        ? `${t} is ${card.distance} — a straight line from ${from.replace(/^around |^near /, "")}, not the drive.`
        : `Atlas doesn't place ${t} exactly, so I can't measure how far it is.`,
    );
  if (asks.when)
    say.push(
      card.when
        ? `Atlas says: ${card.when}.`
        : `Atlas doesn't state hours for ${t} — worth checking before you go.`,
    );
  if (asks.price)
    say.push(
      card.free
        ? `${capital(card.free.replace(/\.$/, ""))}.`
        : `Atlas doesn't state a price for ${t}.`,
    );
  if (asks.age) {
    const r = card.reasons.find((x) =>
      /admits|families|children|price for a|lists/i.test(x),
    );
    say.push(
      r
        ? `${r.replace(/\.$/, "")}.`
        : `Atlas doesn't state an age rule for ${t}.`,
    );
  }
  if (say.length === 0) {
    const bits = [card.blurb, card.distance, card.when, card.free].filter(
      Boolean,
    );
    say.push(
      bits.length
        ? `${t}: ${bits.join(" · ")}.`
        : `Atlas doesn't say much more about ${t}.`,
    );
  }
  say.push("Want me to save it, or compare it with another?");
  return say.join(" ");
}
