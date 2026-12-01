import { after } from "next/server";
import { readAskWithModel } from "@/lib/ai/ask/model";
import { parseAction, type Action } from "@/lib/converse/actions";
import { forReader, pointsAtScreen } from "@/lib/converse/interpret";
import {
  chooseWithModel,
  costOf,
  discoveryModel,
  type ModelUse,
} from "@/lib/converse/model";
import {
  CONVERSE_MODEL,
  decideWithModel,
  modelConfigured,
  presentWithModel,
  warmModel,
  type ModelUse as DialogueUse,
} from "@/lib/converse/dialogue.model";
import { decide, type Move } from "@/lib/converse/dialogue";
import { factsOf, type FactCard } from "@/lib/converse/ground";
import {
  asking,
  childAgeOf,
  hasKids,
  readProfile,
  type Profile,
} from "@/lib/converse/profile";
import { conversationPool } from "@/lib/converse/pool.server";
import { readTurn, respond, type RespondOutput } from "@/lib/converse/respond";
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
 *
 * `POST { warm: true }` is the page opening: it starts the corpus read
 * (`conversationPool`, Atlas's whole candidate set, 10–18 s cold) and answers
 * `202` at once, so by the time somebody has read the starters and typed,
 * their first turn joins a read already under way instead of starting one
 * (M1228 measured the cold first turn; M1245). `after()` keeps the function
 * alive until the read lands. No age is sent — nobody has said one — and no
 * state is read or kept. A model on this machine is woken the same way
 * (`warmModel`, M1309): Ollama unloads an idle model, and M1303 measured the
 * first call after that hitting the 12 s timeout.
 *
 * **When a model is asked at all (ADR 028 §6, M1309).** Only on a
 * conversation turn: words that read as nothing but a search, or as nothing.
 * A command the words already read — save, explore, compare, directions,
 * build or change a plan, a filter — runs as read, with no model call: M1303
 * saw a local model answer "build me an evening with those" with "I can help
 * build an evening plan. Would you like…" where the words alone would have
 * built it, and every command turn paying 2–8 s for a sentence the engine
 * writes anyway. Likewise a turn the code's own rules hold (hesitation; a
 * child's age not yet asked) is not sent: whatever the model said would be
 * set aside.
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

  const now = new Date();
  const today = zoneDay(now);

  // **A warm-up is not a turn.** It costs no model, the corpus read behind it
  // is shared by every caller (`cached` hands one in-flight read to all), and
  // it must not spend the budget of the turns that follow it.
  if (body.warm === true && !said && !action) {
    const read = conversationPool(today, now).then(
      () => undefined,
      (error: unknown) => {
        console.warn(
          `[atlas] /api/labs/converse warm-up could not read the corpus: ${error instanceof Error ? error.message : "unknown error"}`,
        );
      },
    );
    keepAlive(read);
    keepAlive(warmModel());
    return Response.json(
      { warming: true },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  }

  const decision = limiter.take(clientKey(request.headers));
  if (!decision.ok) return tooManyRequests(decision.retryAfterSeconds);

  const started = performance.now();
  const nowMinutes = minutesIn(now);
  const state = parseState(body.state);

  // Who it is for, as of this sentence — Atlas is asked about that child's age.
  const profile: Profile = said
    ? readProfile(state.profile, [said])
    : (state.profile ?? {});
  const childAge = hasKids(profile) ? childAgeOf(profile) : undefined;

  let pool;
  const atlasStarted = performance.now();
  try {
    pool = await conversationPool(today, now, childAge);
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
  const dialogueUses: DialogueUse[] = [];
  let modelMs = 0;
  let modelReading;
  let move: Move | undefined;
  let profileUpdate: Profile | undefined;
  let narrate: { said: string; asked: readonly string[] } | undefined;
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
    // A definite command the words read holds; a model is not asked (ADR 028 §6).
    const command = actions.some((a) => a.kind !== "search");
    const policy = decide({
      said,
      actions,
      profile,
      hasScreen: state.shown.length > 0,
    });
    // Two rules the code keeps whatever a model says: hesitation is not
    // a turn, and a child's age is asked before anything is offered for one.
    // A model's answer to such a turn would be set aside, so it is not asked.
    const holds =
      policy.kind === "wait" ||
      (policy.kind === "ask" && policy.topic === "age");

    if (modelConfigured() && !command && !holds) {
      const modelStarted = performance.now();
      // What is on screen now, so "the second one" and "is it far?" have facts.
      const screen = respond({ state, actions: [], pool, today, nowMinutes });
      const cards: FactCard[] = screen.view.cards
        .slice(0, 8)
        .map((c, i) =>
          factsOf(
            screen.view.focus && screen.view.focus.id === c.id
              ? screen.view.focus
              : c,
            i + 1,
          ),
        );
      const asked = profile.asked ?? [];
      const decided = await decideWithModel({
        said,
        state,
        profile,
        cards,
        asked,
      });
      if (decided?.use) dialogueUses.push(decided.use);
      if (decided) {
        by = "model";
        if (decided.profile) profileUpdate = decided.profile;
        switch (decided.move) {
          case "wait":
            move = {
              kind: "wait",
              reply: decided.reply ?? "I'm listening — take your time.",
            };
            break;
          case "ask":
            if (decided.reply) {
              move = {
                kind: "ask",
                topic: `q:${decided.reply.slice(0, 24).toLowerCase()}`,
                reply: decided.reply,
                chips: decided.chips,
              };
            }
            break;
          case "answer":
            if (decided.reply)
              move = {
                kind: "say",
                reply: decided.reply,
                chips: decided.chips,
              };
            break;
          case "act":
            if (decided.action) {
              actions = [decided.action];
              move = { kind: "go" };
            }
            break;
          case "search":
            actions = [{ kind: "search", said: decided.brief ?? said }];
            move = { kind: "go" };
            narrate = { said, asked };
            break;
        }
      } else if (!decided && onlySearch) {
        // The model did not answer: Discovery's own readers may still help.
        by = "words";
      }
      modelMs = Math.round(performance.now() - modelStarted);
      if (decided && !move) by = "words";
    }
    if (
      !move &&
      modelConfigured() &&
      by !== "model" &&
      policy.kind === "go" &&
      !command
    ) {
      // Older, narrower help (M1183): choose a card, or fill a search's gaps.
      // Not on a turn the policy holds or a command: nothing it read is used.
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
      if (search && search.kind === "search" && policy.kind === "go") {
        const reading = await readAskWithModel(
          forReader(search.said),
          { today },
          state.said.slice(-6).map(forReader),
        );
        if (reading.by === "model") {
          by = "model";
          modelReading = { ...reading.ask, said: search.said };
          uses.push({
            model: discoveryModel(),
            inputTokens: 900,
            outputTokens: 60,
          });
        }
      }
      modelMs += Math.round(performance.now() - modelStarted);
    }
  }

  let out: RespondOutput = respond({
    state,
    ...(said ? { said } : {}),
    ...(actions ? { actions } : {}),
    pool,
    today,
    nowMinutes,
    ...(modelReading ? { modelReading } : {}),
    ...(refresh ? { refresh } : {}),
    ...(move ? { move } : {}),
    ...(profileUpdate ? { profileUpdate } : {}),
  });

  // ---- the voice for real results: a model says them, Atlas supplies them
  if (narrate && modelConfigured() && out.view.cards.length > 0) {
    const presentStarted = performance.now();
    const spoken: Awaited<ReturnType<typeof presentWithModel>> =
      await presentWithModel({
        said: narrate.said,
        state: out.state,
        profile: out.state.profile ?? profile,
        cards: out.view.cards.slice(0, 6).map((c, i) => factsOf(c, i + 1)),
        asked: narrate.asked,
      });
    modelMs += Math.round(performance.now() - presentStarted);
    if (spoken?.use) dialogueUses.push(spoken.use);
    if (spoken?.reply) {
      const thread = [...(out.state.thread ?? [])];
      if (thread.at(-1)?.from === "it")
        thread[thread.length - 1] = { from: "it", text: spoken.reply };
      out = {
        ...out,
        state: {
          ...out.state,
          thread,
          ...(spoken.question
            ? {
                profile: asking(
                  out.state.profile,
                  `q:${spoken.question.slice(0, 24).toLowerCase()}`,
                ),
              }
            : {}),
        },
        view: {
          ...out.view,
          reply: spoken.reply,
          suggestions: [...spoken.chips, ...out.view.suggestions].slice(0, 8),
        },
      };
    }
  }

  const usd =
    uses.reduce((sum, u) => sum + costOf(u), 0) +
    dialogueUses.reduce((sum, u) => sum + costOf(u), 0);
  const allUses = [...uses, ...dialogueUses];
  const tokensIn = allUses.reduce((sum, u) => sum + u.inputTokens, 0);
  const tokensOut = allUses.reduce((sum, u) => sum + u.outputTokens, 0);
  const modelCut = dialogueUses.filter((u) => u.truncated).length;
  const meter = {
    by,
    model: modelConfigured()
      ? dialogueUses.length
        ? CONVERSE_MODEL()
        : discoveryModel()
      : null,
    atlasMs,
    modelMs,
    modelCalls: dialogueUses.length + uses.length,
    tokensIn,
    tokensOut,
    ...(modelCut ? { modelCut } : {}),
    totalMs: Math.round(performance.now() - started),
    costUsd: usd,
    poolSize: pool.length,
    ...(childAge !== undefined ? { childAge } : {}),
  };
  return Response.json(
    {
      state: out.state,
      view: out.view,
      held: out.held,
      move: out.move,
      meter,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/** Minutes after midnight in Vancouver, for plans that start now. */
/**
 * Let a background read finish after the response has gone. `after()` is
 * Next's way to hold a serverless function open; outside a request scope (a
 * unit test) it throws, and the promise simply runs on its own.
 */
function keepAlive(work: Promise<void>): void {
  try {
    after(work);
  } catch {
    void work;
  }
}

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
