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
  Record<
    string,
    { readonly from: number; readonly offset: number; readonly abbr: string }
  >
> = {
  // 2026-11-01 02:00 PDT, the moment BC would otherwise have fallen back.
  // tzdata 2026c keeps calling the year-round offset PDT.
  "America/Vancouver": {
    from: Date.UTC(2026, 10, 1, 9),
    offset: -7 * 60,
    abbr: "PDT",
  },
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

/**
 * **The zone's name at `at`**, as `timeZoneName: "short"` (or `"shortOffset"`)
 * would print it: the rule's own label once a rule applies, else whatever the
 * runtime says. `Intl` can't be asked for the name alone once the instant has
 * been shifted (it would answer "UTC"), so the formatters below ask here.
 */
export function legalZoneName(
  at: Date,
  timeZone: string,
  style: "short" | "shortOffset" = "short",
): string {
  const rule = STAYS_PUT[timeZone];
  if (rule && at.getTime() >= rule.from) {
    if (style === "short") return rule.abbr;
    const h = rule.offset / 60;
    return `GMT${h < 0 ? "-" : "+"}${Math.abs(h)}`;
  }
  return (
    new Intl.DateTimeFormat("en-CA", { timeZone, timeZoneName: style })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")?.value ?? ""
  );
}

/** What `legalFormatter` returns: the two `Intl.DateTimeFormat` methods used here. */
export interface LegalFormatter {
  format(at: Date): string;
  formatToParts(at: Date): Intl.DateTimeFormatPart[];
}

type ZoneName = "short" | "shortOffset";

/**
 * **`new Intl.DateTimeFormat(locale, options)`, read in legal time.** The
 * `timeZone` option names the zone whose *legal* wall clock is wanted; the
 * formatter itself is built on UTC and fed `legalInstant`, so the runtime's tz
 * database never decides a day or an hour. A `timeZoneName` is honoured by
 * appending `legalZoneName`, the way `en-CA` prints it (`7:00 p.m. PDT`).
 */
export function legalFormatter(
  locale: string | readonly string[],
  options: Intl.DateTimeFormatOptions & { readonly timeZone: string },
): LegalFormatter {
  const { timeZone, timeZoneName, ...rest } = options;
  const fmt = new Intl.DateTimeFormat(
    [...(Array.isArray(locale) ? locale : [locale])],
    {
      ...rest,
      timeZone: "UTC",
    },
  );
  const name: ZoneName | undefined =
    timeZoneName === "short" || timeZoneName === "shortOffset"
      ? timeZoneName
      : timeZoneName
        ? "short"
        : undefined;
  return {
    format: (at) => {
      const text = fmt.format(legalInstant(at, timeZone));
      return name ? `${text} ${legalZoneName(at, timeZone, name)}` : text;
    },
    formatToParts: (at) => {
      const parts = fmt.formatToParts(legalInstant(at, timeZone));
      return name
        ? [
            ...parts,
            { type: "literal", value: " " },
            { type: "timeZoneName", value: legalZoneName(at, timeZone, name) },
          ]
        : parts;
    },
  };
}

/** The fields `toLocaleDateString` shows when no date field is asked for. */
const DATE_DEFAULTS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
};
/** The fields `toLocaleTimeString` shows when no time field is asked for. */
const TIME_DEFAULTS: Intl.DateTimeFormatOptions = {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
};
const hasDate = (o: Intl.DateTimeFormatOptions) =>
  o.weekday || o.year || o.month || o.day || o.dateStyle;
const hasTime = (o: Intl.DateTimeFormatOptions) =>
  o.hour || o.minute || o.second || o.dayPeriod || o.timeStyle;

/** `at.toLocaleDateString(locale, { ...options, timeZone })`, in legal time. */
export function legalDateString(
  at: Date,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const o = hasDate(options) ? options : { ...DATE_DEFAULTS, ...options };
  return legalFormatter(locale, { ...o, timeZone }).format(at);
}

/** `at.toLocaleTimeString(locale, { ...options, timeZone })`, in legal time. */
export function legalTimeString(
  at: Date,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const o = hasTime(options) ? options : { ...TIME_DEFAULTS, ...options };
  return legalFormatter(locale, { ...o, timeZone }).format(at);
}

/** `at.toLocaleString(locale, { ...options, timeZone })`, in legal time. */
export function legalDateTimeString(
  at: Date,
  timeZone: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const o =
    hasDate(options) || hasTime(options)
      ? options
      : { ...DATE_DEFAULTS, ...TIME_DEFAULTS, ...options };
  return legalFormatter(locale, { ...o, timeZone }).format(at);
}
