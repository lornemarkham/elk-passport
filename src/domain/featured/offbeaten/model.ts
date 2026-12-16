/**
 * **Off the Beaten Path featured experiences** — one business or person worth
 * a trip, told with their own words and their own pictures (owner brief
 * M1912, Avaware).
 *
 * Rules, enforced by `model.test.ts`:
 *
 * - Every fact carries the page it was read on and the day it was read.
 *   Nothing is invented: where the source is silent the page says so.
 * - **Personal footage is never public until a person approved it.** A media
 *   item is shown only when `approved` is true *and* it names who approved it
 *   and when *and* its file is in `public/`. The manifest ships empty.
 * - Atlas owns business knowledge. `atlasId` is filled when Atlas holds the
 *   entity; until then this file is the sourced stand-in, as
 *   `featured/locals.ts` is for the pubs.
 */

export interface Sourced<T> {
  readonly value: T;
  readonly source: string;
  /** `YYYY-MM-DD`: the day Passport read the source. */
  readonly checked: string;
}

export interface Course {
  readonly id: string;
  readonly title: string;
  readonly kind: "ski-board" | "sled" | "skills";
  /** First day, `YYYY-MM-DD`. The source prints no year; see `yearNote`. */
  readonly start: string;
  readonly where: string;
  /** Avaware's own "More info" / ticket page for the course. */
  readonly bookable: boolean;
}

export interface MediaItem {
  readonly id: string;
  readonly kind: "photo" | "video";
  /** File names under `public/off-the-beaten-path/<slug>/`. */
  readonly file: string;
  /** Video poster / photo thumbnail. */
  readonly thumb: string;
  /** Extra sizes for photos. */
  readonly large?: string;
  readonly alt: string;
  readonly caption?: string;
  /** Where the page uses it: the wide top picture, or the host's own portrait. */
  readonly role?: "hero" | "person";
  readonly width?: number;
  readonly height?: number;
  readonly approved: boolean;
  readonly approvedBy?: string;
  /** `YYYY-MM-DD` */
  readonly approvedOn?: string;
}

export interface Recommendation {
  /** The founder's own words, verbatim. */
  readonly text: string;
  readonly by: string;
  readonly approved: boolean;
  readonly approvedBy?: string;
  readonly approvedOn?: string;
}

export interface MediaManifest {
  readonly items: readonly MediaItem[];
  readonly recommendation?: Recommendation;
}

export type Experience = "go-have-a-day" | "snow" | "silverstar";

export interface FeaturedExperience {
  /** `/off-the-beaten-path/<slug>` */
  readonly slug: string;
  readonly name: string;
  readonly tagline: string;
  readonly atlasId?: string;
  readonly website: string;
  readonly person: {
    readonly name: string;
    readonly role: string;
    readonly bio: Sourced<string>;
  };
  readonly contact: {
    readonly email: Sourced<string>;
    readonly phone: Sourced<string>;
  };
  readonly place: string;
  readonly at: { readonly latitude: number; readonly longitude: number };
  readonly offers: readonly {
    readonly label: string;
    readonly price: Sourced<string>;
    readonly line: string;
    readonly href: string;
  }[];
  readonly learn: readonly string[];
  readonly steps: Sourced<readonly string[]>;
  /** What the business has not published; said plainly, never filled in. */
  readonly unpublished: readonly string[];
  readonly courses: Sourced<readonly Course[]>;
  readonly yearNote: string;
  readonly bookingLinks: readonly { label: string; url: string }[];
  readonly in: readonly Experience[];
  readonly manifest: MediaManifest;
}

const nonEmpty = (s: string | undefined) => !!s && s.trim().length > 0;

export function mediaApproved(
  m: Pick<MediaItem, "approved" | "approvedBy" | "approvedOn">,
): boolean {
  return m.approved && nonEmpty(m.approvedBy) && nonEmpty(m.approvedOn);
}

/** What the public sees: approved items only, photos before nothing else reorders. */
export function publishedMedia(f: FeaturedExperience) {
  const items = f.manifest.items.filter(mediaApproved);
  return {
    videos: items.filter((i) => i.kind === "video"),
    photos: items.filter((i) => i.kind === "photo"),
  };
}

export function publishedRecommendation(f: FeaturedExperience) {
  const r = f.manifest.recommendation;
  return r && nonEmpty(r.text) && mediaApproved(r) ? r : undefined;
}

/** Courses starting today or later, soonest first. */
export function upcomingCourses(f: FeaturedExperience, today: string) {
  return f.courses.value
    .filter((c) => c.start >= today)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function mediaUrl(f: FeaturedExperience, file: string) {
  return `/off-the-beaten-path/${f.slug}/${file}`;
}

export function pagePath(f: Pick<FeaturedExperience, "slug">) {
  return `/off-the-beaten-path/${f.slug}`;
}
