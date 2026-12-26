import { validMark, weightedTotal, missingMarks } from "./scoring";
import type { RailEvent, ScoreEntry } from "./types";

/**
 * **Offline scoring and reliable sync.** A judge's phone writes every score to a
 * local outbox first, then tries to send it. The rules that make that safe:
 *
 * - every entry has a unique `opId`, so delivering it twice does nothing;
 * - the table is derived from the log (`currentScores`: latest entry per judge,
 *   rider and run), so arrival order does not matter;
 * - a correction is a new entry that names the one it replaces and why, so
 *   nothing is overwritten or lost;
 * - an entry the server refuses is removed from the queue with its reason, so
 *   one bad entry can never block the ones behind it;
 * - a transport failure leaves the whole outbox in place for the next attempt.
 */

export interface Transport {
  /** Send entries; resolve with the verdict on each. Reject if unreachable. */
  push(entries: readonly ScoreEntry[]): Promise<Verdict[]>;
}

export type Verdict =
  { opId: string; ok: true } | { opId: string; ok: false; reason: string };

/** Why the server would refuse an entry (the same checks the judge's phone makes). */
export function checkEntry(event: RailEvent, e: ScoreEntry): string | null {
  const heat = event.heats.find((h) => h.id === e.heatId);
  if (!heat) return "That heat no longer exists.";
  if (!heat.riderIds.includes(e.riderId))
    return "That rider isn't in that heat.";
  if (!heat.judgeIds.includes(e.judgeId))
    return "That judge isn't on this heat's panel.";
  if (!Number.isInteger(e.run) || e.run < 1 || e.run > event.runs)
    return "No such run.";
  if (
    event.criteria.some(
      (c) => e.marks[c.id] !== undefined && !validMark(e.marks[c.id]!),
    )
  )
    return "A mark is outside 0–10.";
  if (missingMarks(event.criteria, e.marks).length)
    return "Every criterion needs a mark.";
  if (e.supersedes && !e.reason?.trim()) return "A correction needs a reason.";
  return null;
}

export function mergeLog(
  log: readonly ScoreEntry[],
  incoming: readonly ScoreEntry[],
): ScoreEntry[] {
  const seen = new Set(log.map((s) => s.opId));
  const add = incoming.filter((s) => {
    if (seen.has(s.opId)) return false;
    seen.add(s.opId);
    return true;
  });
  return add.length ? [...log, ...add] : (log as ScoreEntry[]);
}

export interface FlushResult {
  readonly remaining: readonly ScoreEntry[];
  readonly delivered: number;
  readonly rejected: readonly { entry: ScoreEntry; reason: string }[];
  readonly error?: string;
}

export async function flush(
  outbox: readonly ScoreEntry[],
  t: Transport,
): Promise<FlushResult> {
  if (outbox.length === 0) return { remaining: [], delivered: 0, rejected: [] };
  let verdicts: Verdict[];
  try {
    verdicts = await t.push(outbox);
  } catch (err) {
    return {
      remaining: outbox,
      delivered: 0,
      rejected: [],
      error: err instanceof Error ? err.message : "Couldn't reach the event",
    };
  }
  const by = new Map(verdicts.map((v) => [v.opId, v]));
  const remaining: ScoreEntry[] = [];
  const rejected: { entry: ScoreEntry; reason: string }[] = [];
  let delivered = 0;
  for (const e of outbox) {
    const v = by.get(e.opId);
    if (!v)
      remaining.push(e); // no verdict: keep and retry
    else if (v.ok) delivered++;
    else rejected.push({ entry: e, reason: v.reason });
  }
  return { remaining, delivered, rejected };
}

/** Wait before retry `n` (0-based): 1.5 s, 3 s, 6 s … capped at 30 s. */
export const retryDelayMs = (attempt: number) =>
  Math.min(30_000, 1500 * 2 ** Math.max(0, attempt));

export function makeEntry(
  event: RailEvent,
  a: {
    opId: string;
    heatId: string;
    riderId: string;
    run: number;
    judgeId: string;
    marks: Record<string, number>;
    at: string;
    deviceId: string;
    supersedes?: string;
    reason?: string;
  },
): { ok: true; entry: ScoreEntry } | { ok: false; error: string } {
  const entry: ScoreEntry = {
    ...a,
    eventId: event.id,
    reason: a.reason?.trim() || undefined,
    total: weightedTotal(event.criteria, a.marks),
  };
  const why = checkEntry(event, entry);
  return why ? { ok: false, error: why } : { ok: true, entry };
}
