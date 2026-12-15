import "server-only";
import { visitorDb } from "@/lib/adventures/server";
import { withDeadline } from "./mountain";
import { seshReady } from "./sesh";

/**
 * **Is the real Sesh Wars switched on?** Asked of the database itself
 * (`seshReady`: the competition's own table is there), so a page that points at
 * Sesh Wars points at the real one the moment its migration is applied, and at
 * the demo until then, with no code edit and no flag to remember (M1898; the
 * same idea as `sharedDaysReady`).
 *
 * Remembered briefly so a busy front page is not a probe per visitor, and
 * bounded so a slow database never holds the page: no answer in time is "not
 * yet", which is the safe door (the demo always works).
 */
const TTL_READY_MS = 60_000;
const TTL_NOT_READY_MS = 15_000;
const DEADLINE_MS = 1_500;

let remembered: { at: number; live: boolean } | null = null;

export async function seshLive(now: () => number = Date.now): Promise<boolean> {
  const t = now();
  if (remembered) {
    const ttl = remembered.live ? TTL_READY_MS : TTL_NOT_READY_MS;
    if (t - remembered.at < ttl) return remembered.live;
  }
  const live = await withDeadline(
    visitorDb()
      .then(seshReady)
      .catch(() => false),
    DEADLINE_MS,
    () => false,
  );
  remembered = { at: t, live };
  return live;
}
