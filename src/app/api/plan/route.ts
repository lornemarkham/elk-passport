import { planTurn, type ModelHooks } from "@/lib/converse/plan/answer";
import { parseRequest } from "@/lib/converse/plan/request";
import { scopeFor, THEMES, type Theme } from "@/lib/converse/plan/scopes";
import {
  chooseWithModel,
  understandWithModel,
} from "@/lib/converse/plan/model.server";
import { planPool } from "@/lib/converse/plan/pool.server";
import { overCeiling, record } from "@/lib/converse/plan/usage.server";
import type { ModelUse } from "@/lib/converse/dialogue.model";
import { planProvider, withGatewayIdentity } from "@/lib/converse/provider";
import { HORIZON_DAYS } from "@/domain/mountain/plan";
import { addDays } from "@/domain/silverstar/filters";
import { localDay, ZONE } from "@/domain/experience/eventTime";
import { wallMinutes } from "@/domain/experience/legalTime";
import {
  clientKey,
  rateLimiter,
  tooManyRequests,
} from "@/lib/server/rateLimit";
import { crossSiteRefused, isSameOrigin } from "@/lib/server/sameOrigin";

/**
 * **Plan a day from what somebody says** (M1983) — Passport's shared
 * planning turn, for any experience: a mountain, a town, Christmas, Date
 * Night, a family day.
 *
 * `POST { said?, history?, prior?, at, theme?, date?, exclude? }`
 *
 * - `said` — the latest words; `history` — what was said before (≤ 6);
 *   `prior` — the request so far, as the browser holds it (validated field by
 *   field, `parseRequest`). The conversation lives in the person's tab; the
 *   server keeps nothing and logs no words.
 * - `at` — a scope id (a mountain or a Discovery town); `theme` — what the
 *   experience leans towards; `date` — the day the page is showing, used when
 *   the words name none.
 * - `exclude` — an Atlas id the person turned down by tap: a turn with no
 *   words, no model and no spend.
 *
 * Answers `{ answer, meter }`. The model (where `OPENAI_API_KEY`, or a local
 * provider, is configured — `lib/converse/provider.ts`) reads the words and
 * chooses among Atlas's candidates; without one, or past the day's ceiling
 * (`PLAN_AI_DAILY_USD`), or when it fails, the rules answer and the meter
 * says so. Same origin only; 20 turns a minute and 150 an hour per client.
 */
const limiter = rateLimiter({
  limits: [
    { max: 20, windowMs: 60_000 },
    { max: 150, windowMs: 60 * 60_000 },
  ],
});

/** The resort clock pin the mountain pages use, so a spec's "Saturday" is one day. */
function today(now: Date, zone?: string): string {
  const pinned = process.env.SILVERSTAR_TODAY;
  return pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned)
    ? pinned
    : localDay(now, zone);
}

/** Gemini through the gateway can take longer than the default window. */
export const maxDuration = 60;

export function POST(request: Request) {
  // The deployment's own identity reaches the gateway call (Good Enough?'s pattern).
  return withGatewayIdentity(request, () => plan(request));
}

async function plan(request: Request) {
  if (!isSameOrigin(request)) return crossSiteRefused();
  const raw = await request.text().catch(() => "");
  if (raw.length > 20_000)
    return Response.json({ error: "too-large" }, { status: 413 });
  let body: Record<string, unknown> | null = null;
  try {
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object")
    return Response.json({ error: "question" }, { status: 400 });

  const said =
    typeof body.said === "string" && body.said.trim()
      ? body.said.trim().slice(0, 600)
      : undefined;
  const exclude =
    typeof body.exclude === "string" &&
    /^[0-9a-zA-Z_-]{4,64}$/.test(body.exclude)
      ? body.exclude
      : undefined;
  const history = Array.isArray(body.history)
    ? body.history
        .filter((h): h is string => typeof h === "string")
        .map((h) => h.slice(0, 300))
        .slice(-6)
    : [];
  const theme: Theme = THEMES.includes(body.theme as Theme)
    ? (body.theme as Theme)
    : "general";
  const scope = scopeFor(
    typeof body.at === "string" ? body.at : undefined,
    theme,
  );
  if (!scope) return Response.json({ error: "where" }, { status: 400 });
  if (!said && !exclude && body.prior === undefined)
    return Response.json({ error: "question" }, { status: 400 });

  const decision = limiter.take(clientKey(request.headers));
  if (!decision.ok) return tooManyRequests(decision.retryAfterSeconds);

  const started = performance.now();
  const now = new Date();
  const day = today(now, scope.zone);
  const asked = typeof body.date === "string" ? body.date : "";
  const pageDate =
    /^\d{4}-\d{2}-\d{2}$/.test(asked) &&
    asked >= day &&
    asked <= addDays(day, HORIZON_DAYS)
      ? asked
      : day;
  let prior = parseRequest(body.prior);
  if (exclude)
    prior = {
      ...prior,
      exclude: [...(prior.exclude ?? []), exclude].slice(-40),
    };

  const atlasStarted = performance.now();
  let pool;
  try {
    pool = await planPool(day, now);
  } catch (error) {
    console.error(
      `[atlas] /api/plan could not read the corpus: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    pool = { pool: [], outage: true };
  }
  if (pool.outage)
    return Response.json(
      {
        error: "atlas",
        message: "Atlas isn't answering right now. Try again in a minute.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  const atlasMs = Math.round(performance.now() - atlasStarted);

  // ---- the model, only where configured, under the day's ceiling, and only for words
  const uses: ModelUse[] = [];
  const provider = planProvider();
  const capped = provider !== undefined && overCeiling(day);
  const hooks: ModelHooks =
    provider !== undefined && !capped && said
      ? {
          understand: async (input) => {
            const r = await understandWithModel(input);
            if (r.use) uses.push(r.use);
            return r;
          },
          choose: async (input) => {
            const r = await chooseWithModel(input);
            if (r?.use) uses.push(r.use);
            return r && Object.keys(r.picks).length + (r.summary ? 1 : 0) > 0
              ? r
              : undefined;
          },
        }
      : {};

  const answer = await planTurn(
    {
      ...(said ? { said } : {}),
      history,
      prior,
      scope,
      theme,
      today: day,
      pageDate,
      nowMinutes: wallMinutes(now, scope.zone ?? ZONE),
      pool: pool.pool,
    },
    hooks,
  );
  const usd = record(day, uses, "/api/plan");
  const meter = {
    by: answer.by,
    model: provider?.model ?? null,
    via: provider?.kind ?? null,
    ...(capped ? { paused: "daily ceiling reached" } : {}),
    modelCalls: uses.length,
    tokensIn: uses.reduce((s, u) => s + u.inputTokens, 0),
    tokensOut: uses.reduce((s, u) => s + u.outputTokens, 0),
    modelMs: uses.reduce((s, u) => s + u.ms, 0),
    costUsd: Math.round(usd * 1e6) / 1e6,
    atlasMs,
    totalMs: Math.round(performance.now() - started),
    poolSize: pool.pool.length,
  };
  return Response.json(
    { answer, meter },
    { headers: { "Cache-Control": "no-store" } },
  );
}
