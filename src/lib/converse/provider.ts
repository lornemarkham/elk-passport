import "server-only";

/**
 * **Which model the conversation uses, chosen by configuration (M1261).**
 *
 * Say It asks one model to decide a turn and write its sentence, and another
 * to read an ambiguous sentence against the cards on screen. Both go through
 * this seam, so the same code runs against the cloud or a model on the
 * owner's own machine, and nothing else in the Lab changes.
 *
 * - `CONVERSE_PROVIDER=cloud` — OpenAI, with `OPENAI_API_KEY` (server only).
 *   Model: `OPENAI_CONVERSE_MODEL`, default `gpt-4.1-mini`.
 * - `CONVERSE_PROVIDER=local` — any OpenAI-compatible endpoint on this
 *   machine. Default `CONVERSE_LOCAL_URL` is Ollama's
 *   `http://127.0.0.1:11434/v1`; model `CONVERSE_LOCAL_MODEL`, default
 *   `qwen3:14b`. Needs no key.
 * - Unset — the cloud when `OPENAI_API_KEY` is present (what it always did),
 *   otherwise nothing: the deterministic policy answers.
 * - `CONVERSE_PROVIDER=off` — nothing, whatever else is set.
 *
 * A provider that is named but unreachable fails the same way as no key: every
 * call returns nothing and the words-only reading stands.
 */
export type ConverseProvider = {
  readonly kind: "cloud" | "local";
  readonly baseURL?: string;
  readonly apiKey: string;
  readonly model: string;
};

export function converseProvider(
  env: NodeJS.ProcessEnv = process.env,
): ConverseProvider | undefined {
  const choice = env.CONVERSE_PROVIDER?.trim().toLowerCase();
  if (choice === "off") return undefined;
  if (choice === "local") {
    return {
      kind: "local",
      baseURL: env.CONVERSE_LOCAL_URL?.trim() || "http://127.0.0.1:11434/v1",
      apiKey: "local",
      model: env.CONVERSE_LOCAL_MODEL?.trim() || "qwen3:14b",
    };
  }
  if (choice === "cloud" || (!choice && env.OPENAI_API_KEY)) {
    if (!env.OPENAI_API_KEY) return undefined;
    return {
      kind: "cloud",
      apiKey: env.OPENAI_API_KEY,
      model: env.OPENAI_CONVERSE_MODEL?.trim() || "gpt-4.1-mini",
    };
  }
  return undefined;
}

/**
 * Qwen 3 models think before they answer, which costs seconds on a turn that
 * must feel quick. The `/no_think` switch in the prompt is the model's own
 * soft switch, honoured by servers that leave the chat template to the model
 * (llama.cpp, vLLM).
 */
export function promptFor(provider: ConverseProvider, user: string): string {
  return provider.kind === "local" && thinks(provider)
    ? `/no_think\n${user}`
    : user;
}

/** Local model families that think unless told not to. */
const THINKING = /^(qwen3|deepseek-r1|gpt-oss|qwq|magistral)/i;
const thinks = (provider: ConverseProvider): boolean =>
  THINKING.test(provider.model);

/**
 * **Thinking off, as a request parameter (M1309).** Ollama 0.34 decides
 * thinking from the request, not the prompt: with `/no_think` alone,
 * `qwen3:14b` still thought for 250–280 tokens a call — three seconds at
 * 87 tokens/s, every token of it invisible in the reply and counted against
 * the output cap, so "she is five" spent the whole cap thinking and said
 * nothing. `reasoning_effort: "none"` on its OpenAI-compatible endpoint
 * turns it off: the same call answered in 0.48 s with 36 tokens (measured).
 * Only for a local thinking model; the cloud's non-reasoning models refuse
 * the parameter.
 */
export function thinkingOff(provider: ConverseProvider): {
  reasoning_effort?: "none";
} {
  return provider.kind === "local" && thinks(provider)
    ? { reasoning_effort: "none" }
    : {};
}
