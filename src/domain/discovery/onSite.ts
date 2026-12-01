import type { Experience } from "@/domain/experience/types";
import type { DiscoveryTown } from "@/domain/discovery/towns";
import { measuredWithin, placedBeyond } from "@/domain/discovery/proximity";
import { distanceKm } from "@/lib/environment/geo";

/**
 * **"Without leaving the mountain" is a radius, not a mood.**
 *
 * A sentence that names a town and a day is asking about *that* place. The
 * page used to take the town as its origin and then draw every section from
 * the whole area it sits in (Okanagan), so Vernon and Kelowna led a Saturday
 * on the hill. A town listed here holds the page to the same Atlas-measured
 * radius a *within N km* row uses, and the radius is per town: the village is
 * a few kilometres across.
 *
 * Only towns listed here. A city named in a sentence (Vancouver) keeps the
 * area-wide page it always had; a 15 km circle around a city is nearly empty
 * in the corpus and would hide the answer. Adding a town is one line, and is a
 * product decision (doctrine §12), not a tuning knob.
 */
export const ON_SITE_KM: Readonly<Record<string, number>> = {
  silverstar: 8,
};

/** The radius a named town holds the page to, or `undefined` for a town that does not. */
export const onSiteKm = (town: DiscoveryTown): number | undefined =>
  ON_SITE_KM[town.id];

/** Letters and digits only, so "Silver Star" and "SilverStar" meet. */
const squash = (text: string): string => text.toLowerCase().replace(/\W+/g, "");

/**
 * **Whether Atlas's own words put this at the town.** Only used where Atlas
 * has not measured the subject: a café with no geography whose description
 * says *at Silver Star* is on the mountain, and a subject Atlas measured
 * elsewhere is not, however its name reads.
 */
export function namesTheTown(
  experience: Experience,
  town: DiscoveryTown,
): boolean {
  const needles = [town.name, ...(town.aliases ?? [])]
    .map((name) => squash(name.replace(/,?\s*BC$/, "")))
    .filter((needle) => needle.length > 0);
  const said = squash(
    [
      experience.title,
      experience.description ?? "",
      ...(experience.aliases ?? []),
    ].join(" "),
  );
  return needles.some((needle) => said.includes(needle));
}

/**
 * **Is this on the site?** Atlas's measurement wins wherever it has one. With
 * no measurement, a stated position inside the radius counts, and a subject
 * with nothing placing it is on the site only when its own words say so.
 * Silence never puts anything on the mountain by itself.
 */
export function onTheSite(
  experience: Experience,
  town: DiscoveryTown,
  km: number,
): boolean {
  if (measuredWithin(experience)) return true;
  if (placedBeyond(experience)) return false;
  const c = experience.geography?.coordinates;
  if (c && experience.distance?.state !== "measured") {
    return distanceKm({ latitude: c[1], longitude: c[0] }, town) <= km;
  }
  return namesTheTown(experience, town);
}

/** Words that name a kind of place, not which place it is. */
const GENERIC = new Set([
  "the",
  "at",
  "of",
  "and",
  "a",
  "an",
  "ltd",
  "inc",
  "co",
  "company",
  "corporation",
  "silver",
  "star",
  "silverstar",
  "mountain",
  "resort",
  "ski",
]);

const nameKey = (experience: Experience): string =>
  experience.title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word.length > 0 && !GENERIC.has(word))
    .join(" ");

const point = (experience: Experience) => {
  const c = experience.geography?.coordinates;
  return c ? { latitude: c[1], longitude: c[0] } : undefined;
};

/**
 * **Two records for one thing, shown once.** Atlas holds *Silver Star
 * Resort*, *Silver Star Mountain Resort* and *SilverStar Ski Resort* on the
 * same few metres. Two records count as one only when they sit on the same
 * spot (about 600 m, since Atlas places one event several hundred metres off its
 * venue) and their distinctive words agree, so a *Silver Star
 * Foothills* trail a kilometre away stays its own entry. The first in
 * preference order wins.
 */
export function withoutSpotRepeats(
  experiences: readonly Experience[],
): Experience[] {
  const kept: Experience[] = [];
  for (const experience of experiences) {
    const here = point(experience);
    const key = nameKey(experience);
    const repeat = kept.some((other) => {
      const there = point(other);
      const otherKey = nameKey(other);
      // **Unplaced, one name is still one thing** — Atlas holds the SilverStar
      // Light Up with no coordinates and the Silver Star one measured.
      if (!here || !there) return key !== "" && key === otherKey;
      if (distanceKm(here, there) > 0.6) return false;
      return key === otherKey || (key !== "" && otherKey.startsWith(key));
    });
    if (!repeat) kept.push(experience);
  }
  return kept;
}
