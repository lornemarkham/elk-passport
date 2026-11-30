import type { Environment, HourlyConditions } from "@/domain/environment/types";
import { daylightAt } from "@/domain/environment/daylight";
import type { DateNight } from "./types";
import {
  legalOffset,
  runtimeOffset,
  wallMinutes,
} from "@/domain/experience/legalTime";

/**
 * **What the sky is doing on the day, said only as far as it is known.**
 *
 * Sunset is arithmetic and always true. The forecast is Environment Canada's
 * for the city it publishes nearest the night's area, named on the page, and
 * only for the hours it actually covers — a forecast issued tonight reaches
 * into tomorrow, but it may not reach tomorrow evening, and then the page
 * says nothing about tomorrow evening.
 */

/**
 * **Legal time** lives in `@/domain/experience/legalTime` now (M1245), so the
 * Discovery cards read the same calendar day on the server and in the
 * browser; the names are kept here for the callers that learnt them here.
 */
export { legalOffset, runtimeOffset, wallMinutes };

/** The instant a local wall-clock hour falls on, in an IANA zone. */
export function zonedInstant(on: string, hour: number, timeZone: string): Date {
  const [y, m, d] = on.split("-").map(Number);
  const guess = Date.UTC(y!, m! - 1, d!, hour);
  // Twice: the offset at the guess decides the instant, and the instant may
  // sit on the other side of a change from the guess.
  const first = guess - legalOffset(new Date(guess), timeZone) * 60_000;
  return new Date(guess - legalOffset(new Date(first), timeZone) * 60_000);
}

/** "5:33 pm", on the wall in `timeZone`. */
export function clockTime(at: Date, timeZone: string): string {
  const minutes = wallMinutes(at, timeZone);
  const h = Math.floor(minutes / 60);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(minutes % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export interface Sunlight {
  readonly sunrise: string;
  readonly sunset: string;
}

export function sunlightFor(night: DateNight): Sunlight | undefined {
  const light = daylightAt(
    night.area.latitude,
    night.area.longitude,
    zonedInstant(night.on, 12, night.timeZone),
  );
  if (!light) return undefined;
  return {
    sunrise: clockTime(light.sunrise, night.timeZone),
    sunset: clockTime(light.sunset, night.timeZone),
  };
}

export interface DayForecast {
  /** "Environment Canada" — attribution the licence requires. */
  readonly source: string;
  /** The city it is published for. */
  readonly city?: string;
  readonly issuedAt: string;
  /** Local hours covered, e.g. "9 am – 5 pm". */
  readonly covers: string;
  readonly lowC?: number;
  readonly highC?: number;
  /** Highest chance of precipitation in those hours, percent. */
  readonly wettestChance?: number;
  /** The forecaster's own words, in order, without repeats. */
  readonly words: readonly string[];
  readonly windKph?: number;
}

/** Daytime, as Date Night reads it: 9 am to 6 pm on the day. */
const FROM_HOUR = 9;
const TO_HOUR = 18;

export function dayForecast(
  environment: Environment | undefined,
  night: Pick<DateNight, "on" | "timeZone">,
): DayForecast | undefined {
  if (!environment) return undefined;
  const from = zonedInstant(night.on, FROM_HOUR, night.timeZone).getTime();
  const to = zonedInstant(night.on, TO_HOUR, night.timeZone).getTime();
  const hours: HourlyConditions[] = environment.hourly
    .filter((h) => {
      const at = Date.parse(h.at);
      return at >= from && at < to;
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (hours.length === 0) return undefined;

  const temps = hours
    .map((h) => h.temperatureC)
    .filter((t): t is number => typeof t === "number");
  const chances = hours
    .map((h) => h.precipitationChance)
    .filter((c): c is number => typeof c === "number");
  const winds = hours
    .map((h) => h.windKph)
    .filter((w): w is number => typeof w === "number");
  const words: string[] = [];
  for (const h of hours)
    if (h.description && !words.includes(h.description))
      words.push(h.description);

  const first = new Date(hours[0]!.at);
  const last = new Date(Date.parse(hours[hours.length - 1]!.at) + 3_600_000);
  return {
    source: environment.provenance.source,
    ...(environment.provenance.stationName
      ? { city: environment.provenance.stationName }
      : {}),
    issuedAt: environment.provenance.issuedAt,
    covers: `${clockTime(first, night.timeZone)} – ${clockTime(last, night.timeZone)}`,
    ...(temps.length
      ? { lowC: Math.min(...temps), highC: Math.max(...temps) }
      : {}),
    ...(chances.length ? { wettestChance: Math.max(...chances) } : {}),
    ...(winds.length ? { windKph: Math.max(...winds) } : {}),
    words: words.slice(0, 3),
  };
}
