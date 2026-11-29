/**
 * **The one list of seasonal doors on the Go Have a Day homepage.**
 *
 * A season is a handful of real destinations (an Experience, or Discovery
 * already narrowed) that are worth a visitor's attention *right now*. The
 * homepage's `SeasonalShowcase` draws whichever season is active; adding
 * Valentine's Day in February means filling in its entry below and changing
 * `ACTIVE_SEASON` — no component work.
 *
 * ## The active season is chosen, never computed
 *
 * Doctrine §9 (Seasonal experiences are archived, never deleted): nothing
 * reactivates by a date check alone. The same holds for the homepage — a
 * person confirms the season's content is current and moves `ACTIVE_SEASON`.
 * Seasons whose `doors` are empty are named placeholders and cannot be made
 * active (a test refuses it).
 */
export type SeasonKey =
  "christmas" | "winter" | "valentines" | "spring" | "summer" | "halloween";

export interface SeasonalDoor {
  readonly href: string;
  readonly label: string;
  /** One short line: what you can do there. */
  readonly line: string;
  readonly emoji: string;
  /** Stable suffix for `data-testid="season-door-…"`. */
  readonly testId: string;
}

export interface Season {
  readonly key: SeasonKey;
  /** The small heading above the doors. */
  readonly heading: string;
  readonly doors: readonly SeasonalDoor[];
}

export const SEASONS: Readonly<Record<SeasonKey, Season>> = {
  christmas: {
    key: "christmas",
    heading: "In season",
    doors: [
      {
        href: "/christmas",
        label: "Go Have a Christmas",
        line: "Lights, markets, events and a plan for the season",
        emoji: "🎄",
        testId: "christmas",
      },
      {
        href: "/snow",
        label: "Snow Day",
        line: "Conditions, crews and a day on the mountain",
        emoji: "🎿",
        testId: "snow",
      },
      {
        href: "/snow/sesh-wars",
        label: "Sesh Wars",
        line: "Park video competition: film it, post it, win it",
        emoji: "🏂",
        testId: "sesh-wars",
      },
      {
        href: "/discovery?ask=winter",
        label: "Winter adventures",
        line: "Skiing, skating, snowshoeing and sledding near you",
        emoji: "❄️",
        testId: "winter-adventures",
      },
    ],
  },
  winter: { key: "winter", heading: "In season", doors: [] },
  valentines: { key: "valentines", heading: "In season", doors: [] },
  spring: { key: "spring", heading: "In season", doors: [] },
  summer: { key: "summer", heading: "In season", doors: [] },
  halloween: {
    key: "halloween",
    heading: "In season",
    doors: [
      {
        href: "/october",
        label: "I Am October",
        line: "What is on tonight and this weekend",
        emoji: "🎃",
        testId: "october",
      },
    ],
  },
};

/** Moved by a person when a season's content is confirmed current. */
export const ACTIVE_SEASON: SeasonKey = "christmas";
