import type { Experience } from "@/domain/experience/types";

/**
 * **Christmas shows the season it is** (M1175 review: a winter rink with a
 * summer hiking photograph; SilverStar's winter listing describing mountain
 * biking). Atlas holds a place's year-round words and pictures; on a
 * Christmas card, words that speak only of summer, and a photograph its own
 * address names as spring or summer, say the wrong thing about December.
 *
 * Passport removes them and writes nothing in their place — a card with no
 * description, or the plain picture frame, is honest; a winter sentence of
 * our own would be invented. Each removal is an Atlas data-quality finding
 * (`docs/product/christmas/LAYOUT-FLOW-M1175.md`).
 */

/** Summer-only activities and words. */
const SUMMER =
  /\b(mountain[- ]?bik\w*|bike park|downhill bik\w*|hik(e|es|ing)\b|golf\w*|swim\w*|beach\w*|paddle ?board\w*|kayak\w*|water ?park|splash pad|summer\w*|wildflower\w*)/i;

/** Anything that also speaks of the cold months keeps the text. */
const WINTER =
  /\b(ski\w*|snow\w*|skat\w*|winter\w*|christmas|holiday\w*|festive|tub(e|ing)|toboggan\w*|sleigh\w*|lights?|santa|nordic|fat ?bik\w*|ice\b|hockey|year[- ]round|all year|four seasons|every season)/i;

/** Words that describe only summer, on a winter card. */
export function onlySummer(text: string | undefined): boolean {
  return Boolean(text && SUMMER.test(text) && !WINTER.test(text));
}

/**
 * A picture whose own address says it is a spring or summer photograph
 * (`hb-spring-kal-park_1920x928.jpg`) or of a summer activity.
 */
const OFF_SEASON_FILE =
  /(^|[^a-z])(spring|summer|hik(e|ing)|mountain-?bik\w*|bike-?park|golf|beach|swim\w*|kayak\w*|paddle\w*)([^a-z]|$)/i;

export function offSeasonPicture(src: string): boolean {
  let path = src;
  try {
    path = decodeURIComponent(new URL(src).pathname);
  } catch {
    /* a relative or odd address: read it as it is */
  }
  return OFF_SEASON_FILE.test(path);
}

/** The experience as a Christmas card shows it: summer-only words left out. */
export function inSeason(experience: Experience): Experience {
  const long = onlySummer(experience.description);
  const short = onlySummer(experience.shortDescription);
  if (!long && !short) return experience;
  const { description, ...rest } = experience;
  return {
    ...rest,
    shortDescription: short ? "" : experience.shortDescription,
    ...(!long && description !== undefined ? { description } : {}),
  };
}
