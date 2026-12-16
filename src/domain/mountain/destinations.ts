import type { StopType } from "@/domain/silverstar/stops";

/**
 * **A mountain destination: one configuration, one shared template** (M1965,
 * Operation First Chair).
 *
 * Every mountain front page is the same composition
 * (`src/components/mountain/MountainHome.tsx`): welcome, the mountain today,
 * what's happening, things to do, eat & drink, off the beaten path, make it a
 * day, bring your crew, Sesh Wars. What differs is only what is written
 * here — the mountain's name, its photographs, its colour, the circle Atlas
 * is read inside, and which of Passport's shared capabilities exist for it
 * yet. Nothing here is a fact about today: snow, lifts, events and venues are
 * Atlas's, read live (doctrine §17).
 *
 * Go Have a Day is not the resort. A destination page says so, and nothing
 * here may name a resort as a partner (owner brief, M1965 §3).
 */
export interface MountainDestination {
  /** The Snow Day mountain id (`src/domain/snow/mountains.ts`). */
  readonly id: string;
  readonly name: string;
  /** "above Vernon, BC": where it is, in a visitor's words. */
  readonly where: string;
  /** This page. */
  readonly path: string;
  /** The village centre Atlas's records are measured from. */
  readonly centre: { readonly latitude: number; readonly longitude: number };
  /** Inside this is "on the mountain" (Atlas's own coordinates, straight line). */
  readonly withinKm: number;
  /** Openly licensed photographs of this mountain (mood only, never a find). */
  readonly hero: MountainPhotoId;
  readonly second?: MountainPhotoId;
  /** The mountain's own accent, on a warm-white page. */
  readonly accent: string;
  /** The accent, bright enough to read on the hero photograph. */
  readonly glow: string;
  /** Text on the accent. */
  readonly onAccent: string;
  /** One line under the headline. */
  readonly line: string;
  /**
   * The village guide (filters, a timed day built by hand), where it is built.
   * Without one, "+ My day" is not offered and Plan a Day starts a Snow Day.
   */
  readonly guide?: string;
  /** Discovery's named-place id (`onSite.ts`), when Discovery holds the page to it. */
  readonly discoveryAt?: string;
  /** Christmas's own place id for `/christmas?at=`. */
  readonly christmasAt?: string;
  /** Activities this mountain offers, in the order the page lists them. */
  readonly activities: readonly ActivityId[];
  /** Pubs and venues Passport features editorially (`locals.ts`), by mountain id. */
  readonly favourites: boolean;
}

/** Photo ids in `src/components/silverstar/photos` (the mountain photo registry). */
export type MountainPhotoId =
  | "alpenglow"
  | "village"
  | "mainStreet"
  | "chalet"
  | "bigWhiteGhosts"
  | "bigWhiteGemLake";

/**
 * **What a visitor can do on a mountain, named the way they'd say it.** Each
 * is evidenced by Atlas: a group shows only when Atlas holds a record on the
 * mountain whose kind or words say so (`thingsToDo` in `home.ts`). A
 * destination lists the ones the mountain is known to offer; the page still
 * drops any Atlas holds nothing for, and never claims one Atlas does not.
 */
export type ActivityId =
  | "ski"
  | "nordic"
  | "tubing"
  | "skating"
  | "pond-hockey"
  | "lessons"
  | "programs"
  | "non-skier";

export interface Activity {
  readonly id: ActivityId;
  readonly label: string;
  readonly emoji: string;
  /** Passport's groups (`StopType`) whose records belong here. */
  readonly types: readonly StopType[];
  /** Words in Atlas's title, subtype or description that also place a record here. */
  readonly words?: RegExp;
  /** Words that keep a record out (a ski *lesson* is not "Skiing & riding"). */
  readonly not?: RegExp;
}

const LESSON = /\b(lessons?|ski school|snow school|coaching|clinic|instruct)/i;
const PROGRAM =
  /\b(camps?|programs?|programmes?|club|race|racing|league|avalanche|ast\b|backcountry|guid(e|ed|ing)|tour)\b/i;

export const ACTIVITIES: Record<ActivityId, Activity> = {
  ski: {
    id: "ski",
    label: "Skiing & snowboarding",
    emoji: "🎿",
    types: ["skiing", "mountain"],
    not: LESSON,
  },
  nordic: {
    id: "nordic",
    label: "Nordic & snowshoeing",
    emoji: "🥾",
    types: ["snowshoe"],
    words: /\b(nordic|cross[- ]country|snowshoe|fat ?bike)/i,
  },
  tubing: {
    id: "tubing",
    label: "Tubing",
    emoji: "🛷",
    types: ["tubing"],
    words: /\btub(e|ing)\b/i,
  },
  skating: {
    id: "skating",
    label: "Skating",
    emoji: "⛸️",
    types: ["skating"],
    words: /\bskat(e|ing)\b/i,
    not: /\bhockey\b/i,
  },
  "pond-hockey": {
    id: "pond-hockey",
    label: "Pond hockey",
    emoji: "🏒",
    types: [],
    words: /\bpond hockey|shinny\b/i,
  },
  lessons: {
    id: "lessons",
    label: "Lessons",
    emoji: "🧑‍🏫",
    types: [],
    words: LESSON,
  },
  programs: {
    id: "programs",
    label: "Specialty programs",
    emoji: "🏔️",
    types: [],
    words: PROGRAM,
    not: /\bdinner|snowcat dinner\b/i,
  },
  "non-skier": {
    id: "non-skier",
    label: "Not skiing today",
    emoji: "☕",
    types: ["spa", "art", "shop", "music"],
  },
};

export const DESTINATIONS: readonly MountainDestination[] = [
  {
    id: "silverstar",
    name: "SilverStar",
    where: "above Vernon, BC",
    path: "/snow/silverstar",
    centre: { latitude: 50.359, longitude: -119.061 },
    withinKm: 3.5,
    hero: "alpenglow",
    second: "village",
    accent: "#e2572b",
    glow: "#ff8a4d",
    onAccent: "#ffffff",
    line: "A painted village on top of the Monashees. Go shred. Bring your crew. Go have a day.",
    guide: "/snow/silverstar/explore",
    discoveryAt: "silverstar",
    christmasAt: "silverstar",
    activities: [
      "ski",
      "nordic",
      "tubing",
      "skating",
      "pond-hockey",
      "lessons",
      "programs",
      "non-skier",
    ],
    favourites: true,
  },
  {
    id: "big-white",
    name: "Big White",
    where: "above Kelowna, BC",
    path: "/snow/big-white",
    centre: { latitude: 49.7183, longitude: -118.9306 },
    withinKm: 3.5,
    hero: "bigWhiteGhosts",
    second: "bigWhiteGemLake",
    accent: "#1f6fb2",
    glow: "#8fd8ff",
    onAccent: "#ffffff",
    line: "Snow ghosts, champagne powder and a village you ski right through. Bring your crew. Go have a day.",
    christmasAt: "big-white",
    activities: [
      "ski",
      "nordic",
      "tubing",
      "skating",
      "lessons",
      "programs",
      "non-skier",
    ],
    favourites: false,
  },
];

export const destinationById = (
  id: string | undefined,
): MountainDestination | undefined => DESTINATIONS.find((d) => d.id === id);
