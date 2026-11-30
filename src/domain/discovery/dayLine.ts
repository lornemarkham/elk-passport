import { ZONE } from "@/domain/experience/eventTime";
import { legalFormat } from "@/domain/experience/legalTime";

/**
 * **Today, written out where the subjects are** — `Thursday, October 15`.
 *
 * One function because three places say it and must agree: the page, its
 * loading state, and the view the page hands the same string to. `ZONE` keeps
 * "today" meaning the day it is in the Okanagan rather than wherever the
 * server or the reader happens to be — in its legal time (`legalFormat`), so
 * the runtime's tz database cannot move it either.
 */
export function dayLine(now: Date): string {
  return legalFormat(DAY_LINE, now, ZONE);
}

const DAY_LINE = new Intl.DateTimeFormat("en-CA", {
  weekday: "long",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
