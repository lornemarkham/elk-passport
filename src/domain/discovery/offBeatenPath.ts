import type { Experience } from "@/domain/experience/types";
import {
  areaLabel,
  comingUp,
  hasOwnPicture,
  onToday,
  whenLine,
  whereLine,
} from "@/domain/discovery/compose";
import { isIllustrative } from "@/domain/discovery/illustrations";
import { destinationFor } from "@/domain/experience/destination";
import { distanceTo } from "@/domain/discovery/proximity";
import type { Point } from "@/domain/discovery/situation";
import type { PublicListing } from "@/domain/insiders/model";
import { matchesSaid } from "@/domain/insiders/model";
import { whenLine as insiderWhen } from "@/components/insiders/words";
import {
  mediaUrl,
  pagePath,
  publishedMedia,
  upcomingCourses,
  type FeaturedExperience,
} from "@/domain/featured/offbeaten";

/**
 * **One "Off the beaten path" section for the homepage** (owner brief P0,
 * 2026-12-15). It used to be two: a locals shelf and a wide banner for one
 * business. This turns every source into the same small card and chooses a few.
 *
 * ## Rules, each of them tested
 *
 * - **Nothing over.** An event whose last day has passed, a listing whose
 *   last edition was held and has no new date, a course already run: not
 *   offered. They stay in the directory; a confirmed new date brings them
 *   back, because eligibility is recomputed from the date every time.
 * - **Nothing without a real photograph.** No text-only card, and no
 *   stand-in picture of the *kind* of thing (doctrine §12, 2026-11-13). A
 *   venue's or organizer's picture is a picture of somebody else's thing, so
 *   only the thing's own is used.
 * - **Nothing without a date and a place.** A recurring club says its
 *   rhythm; a dated thing says its day.
 * - **Nobody dominates.** One card per business, and the choice rotates by
 *   the day, so no business holds a slot for good.
 */

export interface OffBeatenCardModel {
  readonly key: string;
  readonly href: string;
  readonly title: string;
  /** What kind of thing it is, in a word or two. */
  readonly label: string;
  readonly blurb?: string;
  readonly image: { readonly src: string; readonly alt: string };
  readonly credit?: string;
  readonly when: string;
  readonly where: string;
  /** One business or organizer: at most one card per group. */
  readonly group: string;
}

/** How far ahead a dated thing is still "timely". */
export const OFF_BEATEN_WINDOW_DAYS = 45;
/** Straight-line kilometres a card may be from the page's place. */
export const OFF_BEATEN_KM = 120;
/** Most cards held; the desktop row shows the first three. */
export const OFF_BEATEN_MAX = 6;

function plusDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const shortDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** A stable number from a string: the day's shuffle, not randomness. */
export function rotationKey(day: string, key: string): number {
  let h = 2166136261;
  for (const c of `${day}|${key}`) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// Sources

export function featuredCards(
  featured: readonly FeaturedExperience[],
  today: string,
): OffBeatenCardModel[] {
  const until = plusDays(today, OFF_BEATEN_WINDOW_DAYS);
  const out: OffBeatenCardModel[] = [];
  for (const f of featured) {
    const { slug } = f;
    const photo = publishedMedia(f).photos[0];
    const next = upcomingCourses(f, today).find((c) => c.start <= until);
    if (!photo || !next) continue;
    out.push({
      key: `featured:${slug}`,
      href: pagePath(f),
      title: f.name,
      label: "Featured · Off the beaten path",
      blurb: f.tagline,
      image: { src: mediaUrl(f, photo.large ?? photo.file), alt: photo.alt },
      when: `${shortDay(next.start)} · ${next.title}`,
      where: next.where,
      group: `featured:${slug}`,
    });
  }
  return out;
}

export function insiderCards(
  listings: readonly PublicListing[],
  said: readonly string[],
): OffBeatenCardModel[] {
  const out: OffBeatenCardModel[] = [];
  for (const l of listings) {
    if (l.when.state !== "upcoming" && l.when.state !== "ongoing") continue;
    if (!l.photo) continue;
    if (!matchesSaid(l, said)) continue;
    const where = [l.place.name, l.place.town].filter(Boolean).join(", ");
    if (!where) continue;
    out.push({
      key: `local:${l.id}`,
      href: `/local/${l.id}`,
      title: l.title,
      label: l.kind[0]!.toUpperCase() + l.kind.slice(1),
      blurb: l.description,
      image: { src: l.photo.url, alt: l.photo.alt },
      ...(l.photo.credit ? { credit: l.photo.credit } : {}),
      when: insiderWhen(l.when),
      where,
      group: `org:${(l.organizer ?? l.id).toLowerCase()}`,
    });
  }
  return out;
}

/** The thing's own picture, or nothing: never a stand-in, never the venue's. */
function ownPicture(e: Experience): { src: string; alt: string } | undefined {
  if (e.heroMedia?.type === "image" && e.heroMedia.src)
    return { src: e.heroMedia.src, alt: e.heroMedia.alt ?? e.title };
  const p = e.presentationImage;
  if (p && p.relationship === "exact" && !isIllustrative(p))
    return { src: p.url, alt: e.title };
  return undefined;
}

export function atlasCards(
  pool: readonly Experience[],
  opts: {
    today: string;
    origin?: Point | undefined;
    /** The area the page is about, as Atlas names it. */
    home?: string | undefined;
    /** Ids a shelf on the same page already shows. */
    exclude?: ReadonlySet<string>;
  },
): OffBeatenCardModel[] {
  const { today, origin, home, exclude } = opts;
  const dated = [
    ...onToday(pool, today),
    ...comingUp(pool, today, OFF_BEATEN_WINDOW_DAYS),
  ];
  const seen = new Set<string>();
  const out: OffBeatenCardModel[] = [];
  for (const e of dated) {
    if (seen.has(e.id) || exclude?.has(e.id)) continue;
    seen.add(e.id);
    if (e.kind !== "Event" || !hasOwnPicture(e)) continue;
    const image = ownPicture(e);
    const when = whenLine(e, today);
    const where = whereLine(e);
    const href = destinationFor(e);
    if (!image || !when || !where || !href) continue;
    const km = distanceTo(e, origin);
    // A measured distance decides; with none, the page's own area does.
    if (km !== undefined ? km > OFF_BEATEN_KM : !home || areaLabel(e) !== home)
      continue;
    out.push({
      key: `atlas:${e.id}`,
      href,
      title: e.title,
      label: e.subtype?.trim() || "Event",
      blurb: e.shortDescription,
      image,
      when,
      where,
      group: `atlas:${e.venue?.name?.toLowerCase() ?? e.id}`,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Choosing

/**
 * One card per business, in the day's rotation, at most `max`. The same day
 * gives the same answer (no flicker between server and browser); the next day
 * gives another.
 */
export function chooseOffBeaten(
  cards: readonly OffBeatenCardModel[],
  day: string,
  max: number = OFF_BEATEN_MAX,
): OffBeatenCardModel[] {
  const rotated = [...cards].sort(
    (a, b) => rotationKey(day, a.key) - rotationKey(day, b.key),
  );
  const groups = new Set<string>();
  const out: OffBeatenCardModel[] = [];
  for (const c of rotated) {
    if (groups.has(c.group)) continue;
    groups.add(c.group);
    out.push(c);
    if (out.length === max) break;
  }
  return out;
}
