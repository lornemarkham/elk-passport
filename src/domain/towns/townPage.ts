import type { Experience } from "@/domain/experience/types";
import { MUNICIPALITIES, type DiscoveryTown } from "@/domain/discovery/towns";
import { INTENTS, intentOf, type IntentKey } from "@/domain/discovery/intents";
import { destinationFor } from "@/domain/experience/destination";
import { distanceKm } from "@/lib/environment/geo";
import { MIN_DESCRIPTION_CHARS } from "@/lib/seo/indexable";
import { TOWN_EDITORIAL, type TownEditorial } from "./editorial";

/**
 * **One reusable page per town, from what Atlas says is there.**
 *
 * `/places/in/vernon` is built from the same corpus Discovery reads, for
 * every town in `MUNICIPALITIES`: nothing is hand-listed per town except an
 * optional editorial lead. Three rules keep it from being the thin,
 * name-swapped landing page search engines punish:
 *
 * 1. **Atlas decides which town a thing is in.** Membership is Atlas's own
 *    `geography.locality` (observed or derived), never a Passport radius, so
 *    a place sits on one town page and the next town's page does not repeat
 *    it. An `unknown` or `conflicting` claim is left out, not placed.
 * 2. **Only things with something real to say are listed**: a Place or an
 *    Organization whose description is at least `MIN_DESCRIPTION_CHARS`, the
 *    sitemap's own bar for a place page. Dated things are not (they expire;
 *    Discovery and the experiences carry them), nor are beds (doctrine §12:
 *    a bed is asked for, never offered).
 * 3. **A page earns a search index entry** (`townIsIndexable`): enough real
 *    things across enough kinds of day, *and* a written lead with sources.
 *    Without both it still works for a person and says `noindex`.
 *
 * The page is a door into Discovery, not a directory: it leads into
 * `/discovery?at=<town>`, where the day is actually shaped.
 */
export const MIN_TOWN_SUBJECTS = 12;
export const MIN_TOWN_SHELVES = 3;
/** Other towns offered as "nearby" from a town page. */
export const NEARBY_KM = 40;

const LISTED_KINDS = new Set<Experience["kind"]>(["Place", "Organization"]);

export interface TownSubject {
  readonly id: string;
  readonly kind: Experience["kind"];
  readonly name: string;
  readonly subtype?: string;
  readonly description: string;
  readonly href: string;
  readonly picture?: { readonly src: string; readonly alt: string };
}

export interface TownShelf {
  /** An intent's key, or `more` for what no intent claims. */
  readonly key: IntentKey | "more";
  readonly heading: string;
  readonly note?: string;
  readonly subjects: readonly TownSubject[];
}

export interface TownPage {
  readonly town: DiscoveryTown;
  /** "Vernon", from "Vernon, BC". */
  readonly shortName: string;
  readonly editorial?: TownEditorial;
  readonly shelves: readonly TownShelf[];
  readonly count: number;
  readonly indexable: boolean;
}

/** "Vernon, BC" → "Vernon". */
export const shortTownName = (town: DiscoveryTown): string =>
  town.name.replace(/,\s*BC$/, "");

/**
 * Towns that already have a richer page of their own, where a town page
 * would only repeat it. SilverStar's village guide is that page.
 */
export const TOWN_ELSEWHERE: Readonly<Record<string, string>> = {
  silverstar: "/snow/silverstar/explore",
};

/** `vernon` → the town, only for a town a page can be made for. */
export function townForPage(id: string): DiscoveryTown | undefined {
  if (TOWN_ELSEWHERE[id]) return undefined;
  return MUNICIPALITIES.find((town) => town.id === id);
}

/** Where a town's page lives: its own, or the page that stands in for it. */
export const townHref = (town: DiscoveryTown): string =>
  TOWN_ELSEWHERE[town.id] ?? `/places/in/${town.id}`;

const norm = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * The Atlas locality names that mean this town: its own name, its aliases,
 * and Atlas's "Silver Star Mountain" for the village. Compared normalised.
 */
function localityNames(town: DiscoveryTown): ReadonlySet<string> {
  return new Set(
    [shortTownName(town), ...(town.aliases ?? [])].map(norm).filter(Boolean),
  );
}

/** Whether Atlas says this subject is in this town. */
export function isInTown(experience: Experience, town: DiscoveryTown): boolean {
  const geography = experience.geography;
  if (!geography?.locality) return false;
  if (geography.state !== "observed" && geography.state !== "derived")
    return false;
  return localityNames(town).has(norm(geography.locality));
}

/** A Place or Organization with a description worth a listing, not a bed. */
export function isListable(experience: Experience): boolean {
  if (!LISTED_KINDS.has(experience.kind)) return false;
  if (!experience.title?.trim()) return false;
  if ((experience.description ?? "").trim().length < MIN_DESCRIPTION_CHARS)
    return false;
  if (intentOf(experience) === "stay") return false;
  // An RV park is a bed with a hookup; Discovery's stay list has no word for it.
  // Atlas files some under `park`, so the name is read too.
  return !RV_PARK.test(`${experience.subtype ?? ""} ${experience.title}`);
}

const RV_PARK = /\brv\s+(park|resort)\b/i;

/** "The Big Chief RV Park" and "Big Chief RV Park" are one thing on a page. */
const sameNameKey = (title: string): string =>
  norm(title).replace(/^the\s+/, "");

const hasPicture = (experience: Experience): boolean =>
  experience.heroMedia?.type === "image";

/** Of two records with one name, the pictured one, then the fuller one. */
const better = (a: Experience, b: Experience): Experience =>
  hasPicture(a) !== hasPicture(b)
    ? hasPicture(a)
      ? a
      : b
    : (b.description ?? "").length > (a.description ?? "").length
      ? b
      : a;

/** The opening sentences of a long description, so the card stays a card. */
export function opening(description: string, max = 260): string {
  const text = description.trim().replace(/\s+/g, " ");
  if (text.length <= max) return text;
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
  let out = "";
  for (const sentence of sentences) {
    if ((out + sentence).length > max) break;
    out += sentence;
  }
  return (out.trim() || `${text.slice(0, max - 1).trimEnd()}…`).trim();
}

function toSubject(experience: Experience): TownSubject {
  const hero =
    experience.heroMedia?.type === "image" ? experience.heroMedia : undefined;
  return {
    id: experience.id,
    kind: experience.kind,
    name: experience.title.trim(),
    ...(experience.subtype ? { subtype: experience.subtype } : {}),
    description: opening(experience.description ?? ""),
    href: destinationFor(experience) ?? `/passport/${experience.id}`,
    ...(hero
      ? { picture: { src: hero.src, alt: hero.alt ?? experience.title } }
      : {}),
  };
}

const SHELF_ORDER: readonly IntentKey[] = [
  "outside",
  "local",
  "culture",
  "eat",
];

/**
 * **A town's page, composed.** `pool` is Discovery's pool, already through
 * `forDiscoveryPool` (nothing over, no stand-in photographs). Pictured
 * subjects lead each shelf; otherwise Atlas's order is kept. One subject
 * appears once, and records Atlas holds twice under one name are shown once
 * (doctrine §12, "one thing, shown once").
 */
export function composeTownPage(
  town: DiscoveryTown,
  pool: readonly Experience[],
  editorial: TownEditorial | null = TOWN_EDITORIAL[town.id] ?? null,
): TownPage {
  const byName = new Map<string, Experience>();
  for (const experience of pool) {
    if (!isListable(experience) || !isInTown(experience, town)) continue;
    const key = sameNameKey(experience.title);
    const held = byName.get(key);
    byName.set(key, held ? better(held, experience) : experience);
  }
  const byShelf = new Map<IntentKey | "more", TownSubject[]>();
  for (const experience of byName.values()) {
    const intent = intentOf(experience);
    const key = intent && intent !== "stay" ? intent : "more";
    const list = byShelf.get(key) ?? [];
    list.push(toSubject(experience));
    byShelf.set(key, list);
  }

  const pictured = (list: TownSubject[]) => [
    ...list.filter((s) => s.picture),
    ...list.filter((s) => !s.picture),
  ];
  const shelves: TownShelf[] = [];
  for (const key of SHELF_ORDER) {
    const list = byShelf.get(key);
    if (!list?.length) continue;
    const intent = INTENTS.find((i) => i.key === key)!;
    shelves.push({
      key,
      heading: intent.section,
      note: intent.note,
      subjects: pictured(list),
    });
  }
  const more = byShelf.get("more");
  if (more?.length)
    shelves.push({
      key: "more",
      heading: "More to explore",
      subjects: pictured(more),
    });

  const count = shelves.reduce((n, shelf) => n + shelf.subjects.length, 0);
  const page = {
    town,
    shortName: shortTownName(town),
    ...(editorial ? { editorial } : {}),
    shelves,
    count,
  };
  return { ...page, indexable: townIsIndexable(page) };
}

/**
 * **A town page earns its place in a search index.** Enough real things
 * (`MIN_TOWN_SUBJECTS`) across enough kinds of day (`MIN_TOWN_SHELVES`
 * shelves, "More to explore" not counted) and a written, sourced lead. One
 * predicate for the page's `robots` and the sitemap, so they cannot disagree.
 */
export function townIsIndexable(
  page: Pick<TownPage, "editorial" | "shelves" | "count">,
): boolean {
  if (!page.editorial?.lead.trim() || !page.editorial.sources.length)
    return false;
  if (page.count < MIN_TOWN_SUBJECTS) return false;
  const kinds = page.shelves.filter((shelf) => shelf.key !== "more").length;
  return kinds >= MIN_TOWN_SHELVES;
}

/** Other towns in the same Atlas area within `NEARBY_KM`, nearest first. */
export function nearbyTowns(town: DiscoveryTown): readonly DiscoveryTown[] {
  return MUNICIPALITIES.filter(
    (other) =>
      other.id !== town.id &&
      other.area === town.area &&
      distanceKm(town, other) <= NEARBY_KM,
  ).sort((a, b) => distanceKm(town, a) - distanceKm(town, b));
}
