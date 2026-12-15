import { AVAWARE } from "./avaware";
import type { Experience, FeaturedExperience } from "./model";

export * from "./model";

/** Add the next featured experience here; the page, card, sitemap and mounts follow. */
export const OFF_BEATEN_PATH: readonly FeaturedExperience[] = [AVAWARE];

export const offBeatenBySlug = (slug: string) =>
  OFF_BEATEN_PATH.find((f) => f.slug === slug);

export const offBeatenIn = (experience: Experience) =>
  OFF_BEATEN_PATH.filter((f) => f.in.includes(experience));
