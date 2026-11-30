/**
 * **Legal time, not whatever tz database the runtime happens to carry.**
 *
 * British Columbia stopped changing its clocks: the spring-forward of
 * 8 March 2026 was the last, and from 1 November 2026 the province stays on
 * UTC−7 all year (tzdata 2026c records it). A server with a current database
 * and a phone with an older one disagree by an hour on every instant after
 * that night — and so on which *day* an event an hour either side of midnight
 * falls. Rendered on the server and hydrated in the browser, the same card
 * then said "This Tuesday" in one and "Tomorrow" in the other, and React threw
 * the page's cards away and drew them again (hydration error #418 on the
 * GoHaveADay front door, M1245).
 *
 * So the rule is written down here, once (it began life in Date Night's
 * `conditions.ts`, which still re-exports it), and every Okanagan calendar
 * reading goes through it rather than through `Intl`'s `timeZone`.
 */
const STAYS_PUT: Readonly<
  Record<string, { readonly from: number; readonly offset: number }>
> = {
  // 2026-11-01 02:00 PDT, the moment BC would otherwise have fallen back.
  "America/Vancouver": { from: Date.UTC(2026, 10, 1, 9), offset: -7 * 60 },
};

/** What the runtime's Intl says the zone's offset is, in minutes from UTC. */
export function runtimeOffset(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  const shown = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
  );
  return Math.round(
    (shown - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000,
  );
}

/** The legal offset of `timeZone` at `at`, in minutes from UTC. */
export function legalOffset(
  at: Date,
  timeZone: string,
  runtime: (at: Date, timeZone: string) => number = runtimeOffset,
): number {
  const rule = STAYS_PUT[timeZone];
  if (rule && at.getTime() >= rule.from) return rule.offset;
  return runtime(at, timeZone);
}

/**
 * **`at`, shifted so its UTC fields read the zone's legal wall clock.** Format
 * the result with `timeZone: "UTC"` and the label is the zone's, whatever tz
 * database the runtime has: `legalFormat` below does exactly that.
 */
export function legalInstant(at: Date, timeZone: string): Date {
  return new Date(at.getTime() + legalOffset(at, timeZone) * 60_000);
}

/** `fmt` (built with `timeZone: "UTC"`) applied to `at` in the zone's legal time. */
export function legalFormat(
  fmt: Intl.DateTimeFormat,
  at: Date,
  timeZone: string,
): string {
  return fmt.format(legalInstant(at, timeZone));
}

/** Wall-clock minutes after local midnight at `at`. */
export function wallMinutes(at: Date, timeZone: string): number {
  const local = legalInstant(at, timeZone);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}
