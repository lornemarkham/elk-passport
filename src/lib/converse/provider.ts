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
 * must feel quick. Ollama honours the `/no_think` switch in the prompt.
 */
export function promptFor(provider: ConverseProvider, user: string): string {
  return provider.kind === "local" && /^qwen3/i.test(provider.model)
    ? `/no_think\n${user}`
    : user;
}
