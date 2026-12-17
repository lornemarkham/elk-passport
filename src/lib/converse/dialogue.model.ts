import "server-only";
import OpenAI from "openai";
import { z } from "zod";
import type { Action } from "./actions";
import type { Turn } from "./dialogue";
import {
  claimsGrounded,
  fillTokens,
  namesGrounded,
  type FactCard,
} from "./ground";
import {
  converseProvider,
  promptFor,
  thinkingOff,
  type ConverseProvider,
} from "./provider";
import { parseProfile, profileChips, type Profile } from "./profile";
import type { ConverseState } from "./session";

/**
 * **The conversational model (M1202).** A model that decides what kind of
 * turn this is — wait, ask, answer, search, act — remembers who it is for,
 * and writes the sentence that is spoken. It does not retrieve, rank or
 * check anything: Atlas does that (`respond.ts`), and `ground.ts` makes the
 * words it writes about Atlas's results unable to name a place or state a
 * number Atlas didn't.
 *
 * Two calls on a search turn: **decide** (before Atlas is asked) and
 * **present** (after, with the real cards). Other turns take one.
 *
 * Off unless a provider is configured (`provider.ts`: the cloud with
 * `OPENAI_API_KEY`, or a local OpenAI-compatible model); every failure returns
 * nothing and the deterministic policy (`dialogue.ts`) answers instead. The
 * key never leaves the server.
 *
 * **The reply contract is short, and capped (M1309).** A turn's time is the
 * model's output: a 14B model on the owner's machine generates about 87
 * tokens a second (Ollama's own timing), and M1303's decide calls ran to
 * 500+ tokens — chips, a profile, a brief and a three-sentence reply — so a
 * search turn took 12 s. The prompt now asks for one or two sentences and
 * only the fields the move needs, and each call is capped (`MAX_TOKENS`); a
 * reply the cap cuts does not parse and falls back to the words, which the
 * meter counts (`truncated`). Streaming was considered and not adopted: a
 * reply is checked whole against the facts (`ground.ts`) before anyone sees
 * or hears it, which a stream cannot do.
 */
export const CONVERSE_MODEL = () => converseProvider()?.model ?? "gpt-4.1-mini";

export const modelConfigured = (): boolean => converseProvider() !== undefined;

export interface ModelUse {
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly ms: number;
  /** The cap cut the reply short, so nothing of it was used. */
  readonly truncated?: true;
}

/**
 * Output caps per call. Decide carries a reply, up to three chips, what was
 * learned and (on a search) a brief: ≈ 150–220 tokens when written tersely.
 * Present is a reply and one question. At ~87 tokens/s locally the worst case
 * is ≈ 3 s; the cloud model is several times faster.
 */
export const MAX_TOKENS = { decide: 280, present: 200 } as const;

const chip = z.object({
  label: z.string().min(1).max(28),
  say: z.string().min(1).max(160),
});
const profileShape = z
  .object({
    kids: z
      .array(
        z.object({
          age: z.number().int().min(0).max(17).optional(),
          who: z.string().max(20).optional(),
        }),
      )
      .max(4)
      .optional(),
    couple: z.boolean().optional(),
    window: z.object({ from: z.number(), to: z.number() }).optional(),
    when: z.string().max(40).optional(),
    likes: z.array(z.string().max(40)).max(8).optional(),
    avoid: z.array(z.string().max(40)).max(8).optional(),
  })
  .partial();

const decision = z.object({
  move: z.enum(["wait", "ask", "answer", "search", "act"]),
  reply: z.string().max(700).optional(),
  chips: z.array(chip).max(6).optional(),
  profile: profileShape.optional(),
  brief: z.string().max(400).optional(),
  act: z
    .object({
      kind: z.enum([
        "save",
        "remove",
        "explore",
        "directions",
        "compare",
        "build-plan",
        "modify-plan",
        "filter",
        "close",
      ]),
      refs: z.array(z.number().int().min(1).max(12)).max(4).optional(),
      text: z.string().max(300).optional(),
      closer: z.boolean().optional(),
      further: z.boolean().optional(),
      walking: z.boolean().optional(),
      indoor: z.boolean().optional(),
      outdoor: z.boolean().optional(),
      cheaper: z.boolean().optional(),
      what: z.enum(["explore", "compare", "plan"]).optional(),
    })
    .optional(),
});

const present = z.object({
  reply: z.string().min(1).max(700),
  question: z.string().max(240).optional(),
  chips: z.array(chip).max(5).optional(),
});

const RULES = `You are the voice of Passport, a local discovery companion for the \
Okanagan and Shuswap in British Columbia. You are talking with someone out loud, \
so be warm, brief and natural: ONE or TWO short sentences (under 35 words in \
all), no lists, no markdown, no emoji. Brevity matters: every word is spoken \
and waited for.

HOW TO BEHAVE
- This is a conversation, not a search box. Do not search after every sentence.
- If they only told you something ("my niece is five"), remember it and ask ONE \
useful question, or answer. If a fact that changes the answer is missing (a \
child's age, how long they have), ask for it before searching.
- If their words are only hesitation or stop mid-thought, move "wait".
- Understand intent, age, interests and constraints. Later statements override \
earlier ones: if they change their mind, follow the new one and drop the old.
- Make a suggestion, then invite feedback. Ask at most one question per turn, \
and never one already in ALREADY ASKED.
- When they refer to something on screen ("the second one", "that one", "the \
café"), use the numbers in ON SCREEN. When they ask about a place on screen, \
answer ONLY from its facts; if the facts do not say, say Atlas doesn't say.

HARD RULES — these protect people
- Never write a place's name. Write {n} for card n from ON SCREEN and the \
system will insert the real name. Never mention a place that is not on screen.
- Never state a price, opening hour, date, distance or availability unless it is \
in that card's facts. If asked, say Atlas doesn't state it.
- A child is in the conversation whenever PROFILE has kids. Never suggest a bar, \
brewery, nightclub, adult show, comedy or tasting. Do not claim a place is \
"suitable" or "safe" for a child's age unless its facts say Atlas says so; \
otherwise say Atlas doesn't state ages for it.
- If you are unsure, say so plainly.`;

const DECIDE = `${RULES}

Reply with compact JSON only, and ONLY the fields this move needs:
{"move": "wait"|"ask"|"answer"|"search"|"act",
 "reply": spoken text, one or two short sentences (for wait/ask/answer),
 "chips": [{"label": 1-3 words, "say": one short sentence}] (optional, at most 3, only when offering choices),
 "profile": ONLY what is NEW this turn about who it is for, from their own words; omit when nothing is new:
   {"kids":[{"age":5,"who":"niece"}],"couple":true,"window":{"from":960,"to":1320 (minutes after midnight)},"when":"this saturday","likes":[..],"avoid":[..]},
 "brief": for "search" only: ONE short natural sentence for Atlas search carrying the whole current intent — who, ages, interests, time, indoors/outdoors, mood — as the person would say it,
 "act": for "act" only: {"kind":"save"|"remove"|"explore"|"directions"|"compare"|"build-plan"|"modify-plan"|"filter"|"close","refs":[numbers from ON SCREEN],"text":"for plans, what they said","closer"|"further"|"walking"|"indoor"|"outdoor"|"cheaper": true,"what":"explore"|"compare"|"plan" for close}}
Moves: "wait" = hesitation or an unfinished thought. "ask" = remember and ask one \
question. "answer" = answer a question about what is on screen or about the \
conversation, with no new search. "search" = they want ideas now. "act" = they \
are choosing, comparing, saving, planning or narrowing what is on screen.`;

const PRESENT = `${RULES}

You have just searched Atlas for them and these are the real results. In one or \
two short sentences say what you would lead with and why, using only that \
card's facts, name places as {n}, and mention what Atlas does NOT say only if \
it matters (ages, prices, hours). Then one short question, if one is useful.
Reply with compact JSON only: {"reply": spoken text, "question": optional one \
short question (not in ALREADY ASKED), "chips": optional [{"label","say"}] at \
most 3}`;

const onScreen = (cards: readonly FactCard[]): string =>
  cards.length
    ? cards
        .map((c) => `${c.n}. [card ${c.n}] ${c.facts.join(" | ")}`)
        .join("\n")
    : "(nothing yet)";

const thread = (turns: readonly Turn[]): string =>
  turns.length
    ? turns
        .slice(-8)
        .map((t) => `${t.from === "you" ? "PERSON" : "YOU"}: ${t.text}`)
        .join("\n")
    : "(this is the start)";

/**
 * One JSON call to the configured provider (cloud or local), capped, timed and
 * metered — shared by Say It and the day planner (M1983), so there is one
 * OpenAI path in the conversation engine. Any failure returns nothing.
 */
export async function call<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  maxTokens: number,
  /** The day planner passes its own (the gateway); Say It leaves this out. */
  using: ConverseProvider | undefined = converseProvider(),
): Promise<{ value?: T; use?: ModelUse }> {
  const provider = using;
  if (!provider) return {};
  const { model } = provider;
  // Gemini counts its thinking against the cap: leave room, or the answer is cut.
  const cap = provider.kind === "gateway" ? maxTokens * 4 + 600 : maxTokens;
  const started = performance.now();
  try {
    const completion = await new OpenAI({
      apiKey: provider.apiKey,
      baseURL: provider.baseURL,
      timeout:
        Number(process.env.OPENAI_CONVERSE_TIMEOUT_MS) ||
        (provider.kind === "gateway" ? 25_000 : 12_000),
      maxRetries: 0,
    }).chat.completions.create({
      model,
      temperature: provider.kind === "gateway" ? 0.2 : 0.4,
      max_tokens: cap,
      ...thinkingOff(provider),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: promptFor(provider, user) },
      ],
    });
    const cut = completion.choices[0]?.finish_reason === "length";
    const use: ModelUse = {
      model,
      inputTokens: completion.usage?.prompt_tokens ?? 0,
      outputTokens: completion.usage?.completion_tokens ?? 0,
      ms: Math.round(performance.now() - started),
      ...(cut ? { truncated: true } : {}),
    };
    const raw = completion.choices[0]?.message?.content;
    if (!raw || cut) return { use };
    const json = JSON.parse(raw.replace(/^```(?:json)?|```$/g, "").trim());
    const parsed = schema.safeParse(json);
    return parsed.success ? { value: parsed.data, use } : { use };
  } catch {
    return {};
  }
}

export interface Decided {
  /**
   * `none`: the model answered but nothing usable came back — cut short by
   * the cap, or not the JSON asked for. Its use is still counted; the words
   * decide the turn.
   */
  readonly move: "wait" | "ask" | "answer" | "search" | "act" | "none";
  readonly reply?: string;
  readonly chips: readonly { label: string; say: string }[];
  readonly profile?: Profile;
  readonly brief?: string;
  readonly action?: Action;
  readonly use?: ModelUse;
}

/** What is allowed to appear in a reply: the facts, the person's words, the profile. */
const allowedText = (
  cards: readonly FactCard[],
  said: string,
  state: ConverseState,
): string =>
  [
    ...cards.flatMap((c) => c.facts),
    said,
    ...(state.thread ?? []).filter((t) => t.from === "you").map((t) => t.text),
    ...profileChips(state.profile),
  ].join(" ");

/** A reply with the real titles in, or nothing if it said something Atlas didn't. */
export function groundedReply(
  text: string | undefined,
  cards: readonly FactCard[],
  said: string,
  state: ConverseState,
): string | undefined {
  if (!text) return undefined;
  const filled = fillTokens(text, cards);
  if (!filled) return undefined;
  const allowed = allowedText(cards, said, state);
  if (!claimsGrounded(filled, allowed)) return undefined;
  // Names are checked on what the model wrote, before real titles go in.
  if (!namesGrounded(text)) return undefined;
  return filled;
}

/** **Decide** what this turn is. */
export async function decideWithModel(input: {
  said: string;
  state: ConverseState;
  profile: Profile;
  cards: readonly FactCard[];
  asked: readonly string[];
}): Promise<Decided | undefined> {
  const { value, use } = await call(
    DECIDE,
    [
      `PROFILE: ${JSON.stringify(input.profile)}`,
      `ALREADY ASKED: ${input.asked.join(", ") || "(nothing)"}`,
      `ON SCREEN:\n${onScreen(input.cards)}`,
      `CONVERSATION SO FAR:\n${thread(input.state.thread ?? [])}`,
      `PERSON JUST SAID: ${input.said.slice(0, 600)}`,
    ].join("\n\n"),
    decision,
    MAX_TOKENS.decide,
  );
  if (!value) return use ? { move: "none", chips: [], use } : undefined;
  const learned = parseProfile(value.profile);
  const refs = (value.act?.refs ?? []).flatMap((n) => {
    const c = input.cards.find((x) => x.n === n);
    return c ? [c.id] : [];
  });
  const a = value.act;
  let action: Action | undefined;
  if (value.move === "act" && a) {
    switch (a.kind) {
      case "save":
      case "remove":
      case "explore":
      case "directions":
        action = refs[0] ? { kind: a.kind, id: refs[0] } : undefined;
        break;
      case "compare":
        action =
          refs.length >= 2
            ? { kind: "compare", ids: refs.slice(0, 4) }
            : undefined;
        break;
      case "build-plan":
        action = {
          kind: "build-plan",
          ...(a.text ? { said: a.text } : {}),
          ...(refs.length ? { ids: refs } : {}),
        };
        break;
      case "modify-plan":
        action = { kind: "modify-plan", said: a.text ?? input.said };
        break;
      case "filter": {
        const f = {
          ...(a.closer ? { closer: true as const } : {}),
          ...(a.further ? { further: true as const } : {}),
          ...(a.walking ? { walking: true as const } : {}),
          ...(a.indoor ? { indoor: true as const } : {}),
          ...(a.outdoor ? { outdoor: true as const } : {}),
          ...(a.cheaper ? { cheaper: true as const } : {}),
        };
        action = Object.keys(f).length ? { kind: "filter", ...f } : undefined;
        break;
      }
      case "close":
        action = a.what ? { kind: "close", what: a.what } : undefined;
        break;
    }
  }
  // An "act" the references cannot support is not an act.
  const move = value.move === "act" && !action ? "answer" : value.move;
  const reply = groundedReply(
    value.reply,
    input.cards,
    input.said,
    input.state,
  );
  return {
    move,
    ...(reply ? { reply } : {}),
    chips: value.chips ?? [],
    ...(learned ? { profile: learned } : {}),
    ...(value.brief ? { brief: value.brief } : {}),
    ...(action ? { action } : {}),
    ...(use ? { use } : {}),
  };
}

/** **Present** real results, in a voice. */
export async function presentWithModel(input: {
  said: string;
  state: ConverseState;
  profile: Profile;
  cards: readonly FactCard[];
  asked: readonly string[];
}): Promise<
  | {
      /** Absent when the model gave nothing usable; `use` still says it was asked. */
      reply?: string;
      question?: string;
      chips: readonly { label: string; say: string }[];
      use?: ModelUse;
    }
  | undefined
> {
  if (input.cards.length === 0) return undefined;
  const { value, use } = await call(
    PRESENT,
    [
      `PROFILE: ${JSON.stringify(input.profile)}`,
      `ALREADY ASKED: ${input.asked.join(", ") || "(nothing)"}`,
      `ATLAS RESULTS (real):\n${onScreen(input.cards)}`,
      `CONVERSATION SO FAR:\n${thread(input.state.thread ?? [])}`,
      `PERSON JUST SAID: ${input.said.slice(0, 600)}`,
    ].join("\n\n"),
    present,
    MAX_TOKENS.present,
  );
  if (!value) return use ? { chips: [], use } : undefined;
  const reply = groundedReply(
    value.reply,
    input.cards,
    input.said,
    input.state,
  );
  if (!reply) return use ? { chips: [], use } : undefined;
  const question = groundedReply(
    value.question,
    input.cards,
    input.said,
    input.state,
  );
  return {
    reply:
      question && !reply.includes(question) ? `${reply} ${question}` : reply,
    ...(question ? { question } : {}),
    chips: value.chips ?? [],
    ...(use ? { use } : {}),
  };
}

/**
 * **Wake a model on this machine** when the page opens, so the first turn
 * does not pay for loading it. Ollama unloads an idle model after a few
 * minutes; M1303 measured the first call after that at the 12 s timeout, and
 * the turn fell back to the words. One token, no prompt worth reading; the
 * cloud is never woken (it needs no waking, and a call costs money). Failure
 * is silent, as everywhere here.
 */
export async function warmModel(): Promise<void> {
  const provider = converseProvider();
  if (provider?.kind !== "local") return;
  try {
    await new OpenAI({
      apiKey: provider.apiKey,
      baseURL: provider.baseURL,
      timeout: 60_000,
      maxRetries: 0,
    }).chat.completions.create({
      model: provider.model,
      max_tokens: 1,
      ...thinkingOff(provider),
      messages: [{ role: "user", content: promptFor(provider, "hi") }],
    });
  } catch {
    // Nothing to do: the first turn loads it instead.
  }
}
