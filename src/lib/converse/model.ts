import "server-only";
import OpenAI from "openai";
import { z } from "zod";
import type { Action } from "./actions";
import type { Known } from "./interpret";
import { converseProvider, promptFor, thinkingOff } from "./provider";

/**
 * **A model, where one is configured, choosing between the same actions.**
 *
 * Used only when a provider is configured (`provider.ts`) and only when the words alone found
 * nothing but a search in a short sentence that points at the screen — "the
 * one with the board games", "ooh, that chocolate place". It is shown the
 * numbered titles on screen and may answer with one action kind and one of
 * those numbers. It cannot name a place: an index outside the list is
 * dropped, and so is anything that does not parse.
 *
 * Any failure returns nothing, and the deterministic reading stands.
 */
const choice = z.object({
  kind: z.enum(["save", "explore", "directions", "remove", "search", "none"]),
  index: z.number().int().min(1).max(12).optional(),
});

const SYSTEM = `Someone is looking at a numbered list of places in a local \
discovery app and said one short sentence. Decide whether the sentence is \
about ONE of the listed places, and what they want done with it. Reply as \
JSON: {"kind": "save"|"explore"|"directions"|"remove"|"search"|"none", \
"index": number}. "explore" is wanting to see or hear more about it. \
"search" means the sentence asks for something new, not a listed place. Use \
"none" if unsure. Never invent a place; index must be from the list.`;

export interface ModelUse {
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

/** The model that reads ambiguous sentences: the provider's own, or the cloud default. */
export function discoveryModel(): string {
  const provider = converseProvider();
  return provider?.kind === "local"
    ? provider.model
    : (process.env.OPENAI_DISCOVERY_MODEL ?? "gpt-4o-mini");
}

export async function chooseWithModel(
  said: string,
  shown: readonly { readonly id: string; readonly known: Known }[],
): Promise<{ action?: Action; use?: ModelUse }> {
  const provider = converseProvider();
  if (!provider || shown.length === 0) return {};
  const model = discoveryModel();
  try {
    const client = new OpenAI({
      apiKey: provider.apiKey,
      baseURL: provider.baseURL,
      timeout: 3_000,
      maxRetries: 0,
    });
    const list = shown
      .slice(0, 12)
      .map(
        (s, i) =>
          `${i + 1}. ${s.known.title}${s.known.subtype ? ` (${s.known.subtype})` : ""}`,
      )
      .join("\n");
    const completion = await client.chat.completions.create({
      model,
      temperature: 0,
      ...thinkingOff(provider),
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM },
        {
          role: "user",
          content: promptFor(
            provider,
            `List:\n${list}\nSentence: ${said.slice(0, 300)}`,
          ),
        },
      ],
    });
    const use: ModelUse = {
      model,
      inputTokens: completion.usage?.prompt_tokens ?? 0,
      outputTokens: completion.usage?.completion_tokens ?? 0,
    };
    const raw = completion.choices[0]?.message?.content;
    const parsed = raw ? choice.safeParse(JSON.parse(raw)) : undefined;
    if (!parsed?.success) return { use };
    const { kind, index } = parsed.data;
    const id = index !== undefined ? shown[index - 1]?.id : undefined;
    if (kind === "none" || kind === "search" || !id) return { use };
    return { action: { kind, id }, use };
  } catch {
    // Silent about the sentence: it goes nowhere but the model.
    return {};
  }
}

/**
 * **What a turn's model use costs, estimated** — from list prices per million
 * tokens and per minute of audio as recorded in the Lab report (M1183). An
 * estimate for the Lab meter, not a bill.
 */
const PRICES: Readonly<Record<string, { in: number; out: number }>> = {
  "gpt-4o-mini": { in: 0.15, out: 0.6 },
  "gpt-4.1-nano": { in: 0.1, out: 0.4 },
  "gpt-4.1-mini": { in: 0.4, out: 1.6 },
  "gpt-4.1": { in: 2, out: 8 },
  "gpt-4o": { in: 2.5, out: 10 },
  // Through Vercel AI Gateway (list prices, USD per million tokens).
  "google/gemini-2.5-flash": { in: 0.3, out: 2.5 },
  "google/gemini-2.5-flash-lite": { in: 0.1, out: 0.4 },
  "google/gemini-2.5-pro": { in: 1.25, out: 10 },
};
export const TRANSCRIBE_USD_PER_MINUTE = 0.003;

export function costOf(use: ModelUse | undefined): number {
  if (!use) return 0;
  // A model on this machine costs nothing to run.
  if (converseProvider()?.kind === "local") return 0;
  // A model not in the table is priced as the dearest here, never as free.
  const p = PRICES[use.model] ?? PRICES["gpt-4.1"]!;
  return (use.inputTokens * p.in + use.outputTokens * p.out) / 1_000_000;
}
