import "server-only";
import { costOf } from "@/lib/converse/model";
import type { ModelUse } from "@/lib/converse/dialogue.model";

/**
 * **What the planner's model calls cost, and a ceiling** (M1983).
 *
 * Every call is priced from list prices (`model.ts` `costOf`, the Lab's own
 * table) and written to the server log as one `[plan-ai]` line — model,
 * tokens, milliseconds, dollars, and the running total for the day — with no
 * words of the person's in it. A day's spend above `PLAN_AI_DAILY_USD`
 * (default $5) turns the model off until the next day: the planner keeps
 * answering, by rules, and says so.
 *
 * The total is per server instance (serverless instances do not share
 * memory), so the ceiling is a brake, not an accounting system; the log lines
 * are the record. OpenAI's own usage page is the bill.
 */
const ledger = { day: "", usd: 0, calls: 0 };

const ceiling = (): number => {
  const v = Number(process.env.PLAN_AI_DAILY_USD);
  return Number.isFinite(v) && v >= 0 ? v : 5;
};

function roll(day: string) {
  if (ledger.day !== day) {
    ledger.day = day;
    ledger.usd = 0;
    ledger.calls = 0;
  }
}

/** Whether today's spend has reached the ceiling on this instance. */
export function overCeiling(day: string): boolean {
  roll(day);
  return ledger.usd >= ceiling();
}

/** Record the turn's calls; returns the turn's estimated dollars. */
export function record(
  day: string,
  uses: readonly ModelUse[],
  route: string,
): number {
  roll(day);
  let usd = 0;
  for (const use of uses) {
    const cost = costOf(use);
    usd += cost;
    ledger.usd += cost;
    ledger.calls += 1;
    console.info(
      `[plan-ai] ${JSON.stringify({
        route,
        model: use.model,
        in: use.inputTokens,
        out: use.outputTokens,
        ms: use.ms,
        usd: Math.round(cost * 1e6) / 1e6,
        dayUsd: Math.round(ledger.usd * 1e4) / 1e4,
        dayCalls: ledger.calls,
        ...(use.truncated ? { truncated: true } : {}),
      })}`,
    );
  }
  return usd;
}

/** For tests: forget the day's spend. */
export function resetLedger(): void {
  ledger.day = "";
  ledger.usd = 0;
  ledger.calls = 0;
}
