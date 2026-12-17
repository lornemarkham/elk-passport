import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";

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
  readonly kind: "cloud" | "local" | "gateway";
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

/**
 * **The day planner's model: Vercel AI Gateway (M2011).**
 *
 * The same pattern Good Enough? uses (`liveResearch.ts`): one OpenAI-compatible
 * endpoint, authenticated by the deployment's own identity (Vercel OIDC, sent
 * on every request as `x-vercel-oidc-token`), so there is no key to keep and
 * the spend is the team's gateway balance. `AI_GATEWAY_API_KEY` overrides it
 * (local runs, tests). The model is configuration, not code:
 * `PLAN_AI_MODEL`, default Gemini 2.5 Flash.
 *
 * Which provider the *planner* uses (Say It keeps `converseProvider`):
 * - `PLAN_PROVIDER=off` — none, the rules plan.
 * - `PLAN_PROVIDER=gateway`, or a gateway key/identity present — the gateway.
 * - otherwise whatever `converseProvider` says (OpenAI key, a local model).
 */
export const GATEWAY_URL = "https://ai-gateway.vercel.sh/v1";
export const DEFAULT_PLAN_MODEL = "google/gemini-2.5-flash";

const identity = new AsyncLocalStorage<string | undefined>();

/** Run `fn` with the request's Vercel identity in reach of the gateway call. */
export function withGatewayIdentity<T>(
  request: Request,
  fn: () => Promise<T>,
): Promise<T> {
  return identity.run(
    request.headers.get("x-vercel-oidc-token") || undefined,
    fn,
  );
}

export function planProvider(
  env: NodeJS.ProcessEnv = process.env,
): ConverseProvider | undefined {
  const choice = env.PLAN_PROVIDER?.trim().toLowerCase();
  if (choice === "off") return undefined;
  const token =
    env.AI_GATEWAY_API_KEY?.trim() ||
    identity.getStore() ||
    env.VERCEL_OIDC_TOKEN?.trim() ||
    undefined;
  if (token && choice !== "converse") {
    return {
      kind: "gateway",
      baseURL: GATEWAY_URL,
      apiKey: token,
      model: env.PLAN_AI_MODEL?.trim() || DEFAULT_PLAN_MODEL,
    };
  }
  return converseProvider(env);
}
