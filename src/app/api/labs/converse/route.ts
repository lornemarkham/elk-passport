import { readAskWithModel } from "@/lib/ai/ask/model";
import { parseAction, type Action } from "@/lib/converse/actions";
import { forReader, pointsAtScreen } from "@/lib/converse/interpret";
import { chooseWithModel, costOf, type ModelUse } from "@/lib/converse/model";
import { conversationPool } from "@/lib/converse/pool.server";
import { readTurn, respond } from "@/lib/converse/respond";
import { parseState } from "@/lib/converse/session";
import { roleOf } from "@/domain/occasion/occasion";
import { zoneDay } from "@/domain/discovery/hygiene";
import { ZONE } from "@/domain/experience/eventTime";
import {
  clientKey,
  rateLimiter,
  tooManyRequests,
} from "@/lib/server/rateLimit";
import { crossSiteRefused, isSameOrigin } from "@/lib/server/sameOrigin";

/**
 * **One turn of a conversational discovery session** (Passport Lab, M1183).
 *
 * `POST { state, said? | action? }` — the session as the browser holds it,
 * and either the words of the turn (typed or spoken) or one action from a tap.
 * Answers `{ state, view, meter }`: the next session, the screen to draw, and
 * what the turn took.
 *
 * Words are read deterministically first (`interpret.ts`). Where
 * `OPENAI_API_KEY` is configured, a model may then fill gaps in a search
 * sentence (`readAskWithModel`, Discovery's own) or choose which card a
 * pointing sentence meant (`chooseWithModel`) — never a place of its own.
 * Without a key, everything works on the words alone and says so.
 *
 * Bounded like `/api/discovery/ask`: same origin, a per-client limit, and a
 * body small enough that a session cannot be used to ship anything else.
 * Nothing said is stored or logged.
 */
const limiter = rateLimiter({
  limits: [
    { max: 40, windowMs: 60_000 },
    { max: 400, windowMs: 60 * 60_000 },
  ],
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return crossSiteRefused();
  const raw = await request.text().catch(() => "");
  if (raw.length > 40_000)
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
    typeof body.said === "string" && body.said.trim().length > 0
      ? body.said.trim().slice(0, 600)
      : undefined;
  const action =
    body.action === undefined ? undefined : parseAction(body.action);
  const refresh = body.refresh === true && !said && !action;
  if (!said && !action && body.action !== undefined)
    return Response.json({ error: "action" }, { status: 400 });

  const decision = limiter.take(clientKey(request.headers));
  if (!decision.ok) return tooManyRequests(decision.retryAfterSeconds);

  const started = performance.now();
  const now = new Date();
  const today = zoneDay(now);
  const nowMinutes = minutesIn(now);
  const state = parseState(body.state);

  let pool;
  const atlasStarted = performance.now();
  try {
    pool = await conversationPool(today, now);
  } catch (error) {
    console.error(
      `[atlas] /api/labs/converse could not read the corpus: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return Response.json({ error: "atlas" }, { status: 503 });
  }
  const atlasMs = Math.round(performance.now() - atlasStarted);

  // ---- the words, then (only where configured) a model
  let actions: Action[] | undefined = action ? [action] : undefined;
  let by: "words" | "model" | "tap" = action ? "tap" : "words";
  const uses: ModelUse[] = [];
  let modelMs = 0;
  let modelReading;
  if (said) {
    const byId = new Map(pool.map((e) => [e.id, e]));
    const lookup = (id: string) => {
      const e = byId.get(id);
      return e
        ? {
            title: e.title,
            ...(e.subtype ? { subtype: e.subtype } : {}),
            role: roleOf(e),
          }
        : undefined;
    };
    actions = readTurn({ state, said, pool, today, nowMinutes });
    const onlySearch = actions.length === 1 && actions[0]!.kind === "search";
    if (process.env.OPENAI_API_KEY) {
      const modelStarted = performance.now();
      if (onlySearch && pointsAtScreen(said) && state.shown.length > 0) {
        const shown = state.shown.flatMap((id) => {
          const known = lookup(id);
          return known ? [{ id, known }] : [];
        });
        const chosen = await chooseWithModel(said, shown);
        if (chosen.use) uses.push(chosen.use);
        if (chosen.action) {
          actions = [chosen.action];
          by = "model";
        }
      }
      const search = actions.find((a) => a.kind === "search");
      if (search && search.kind === "search") {
        const reading = await readAskWithModel(
          forReader(search.said),
          { today },
          state.said.slice(-6).map(forReader),
        );
        if (reading.by === "model") {
          by = "model";
          modelReading = { ...reading.ask, said: search.said };
          // `readAskWithModel` does not report usage: estimate it from the
          // prompt it sends (~900 tokens with its activity list) and its reply.
          uses.push({
            model: process.env.OPENAI_DISCOVERY_MODEL ?? "gpt-4o-mini",
            inputTokens: 900,
            outputTokens: 60,
          });
        }
      }
      modelMs = Math.round(performance.now() - modelStarted);
    }
  }

  const out = respond({
    state,
    ...(actions ? { actions } : {}),
    pool,
    today,
    nowMinutes,
    ...(modelReading ? { modelReading } : {}),
    ...(refresh ? { refresh } : {}),
  });

  const meter = {
    by,
    model: process.env.OPENAI_API_KEY
      ? (process.env.OPENAI_DISCOVERY_MODEL ?? "gpt-4o-mini")
      : null,
    atlasMs,
    modelMs,
    totalMs: Math.round(performance.now() - started),
    costUsd: uses.reduce((sum, u) => sum + costOf(u), 0),
    poolSize: pool.length,
  };
  return Response.json(
    { state: out.state, view: out.view, meter },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Minutes after midnight in Vancouver, for plans that start now. */
function minutesIn(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: ZONE,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}
