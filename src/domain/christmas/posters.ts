import type { ChristmasFilm, Kind } from "@/domain/christmas/movies";

/**
 * **Posters and where to watch** for the Christmas movies page (owner brief
 * M1075).
 *
 * ## Posters — only what Passport may show
 *
 * A film poster is the studio's copyright. Passport has no licence and no
 * image-API key (TMDB and the studios both require an agreement), so it will
 * not hotlink or copy a modern poster. What it does have is the four classics
 * whose US posters are in the **public domain**, taken from Wikimedia Commons
 * and kept in `public/christmas/posters/` at 480px wide. Every other film gets
 * designed key art — its own colours, a snowfall, its title — which is
 * honest about being a stand-in, and which a licensed poster replaces by
 * adding one entry to {@link POSTERS}.
 *
 * ## Where to watch in Canada — a door, not a claim
 *
 * Passport has no reliable Canadian availability feed (the page used to say
 * so, and still does). What *is* reliable is a link: JustWatch's Canadian
 * search for the exact title shows what streams, rents or sells in Canada
 * today. The page never says "on Netflix" itself; when a licensed feed
 * exists, availability slots in beside this link rather than replacing it.
 */
export interface Poster {
  readonly src: string;
  /** Where the file came from, shown on the page. */
  readonly credit: string;
}

const COMMONS = "Public domain · Wikimedia Commons";

export const POSTERS: Readonly<Record<string, Poster>> = {
  "wonderful-life": {
    src: "/christmas/posters/wonderful-life.jpg",
    credit: COMMONS,
  },
  "miracle-on-34th-street": {
    src: "/christmas/posters/miracle-on-34th-street.jpg",
    credit: COMMONS,
  },
  "white-christmas": {
    src: "/christmas/posters/white-christmas.jpg",
    credit: COMMONS,
  },
  "holiday-inn": {
    src: "/christmas/posters/holiday-inn.jpg",
    credit: COMMONS,
  },
};

export const posterFor = (id: string): Poster | undefined => POSTERS[id];

/** Key-art colours: a deep top, a glowing bottom, and an ink for the title. */
export interface Art {
  readonly top: string;
  readonly bottom: string;
  readonly ink: string;
}

const BY_KIND: Readonly<Record<Kind, readonly Art[]>> = {
  family: [
    { top: "#0f3b2b", bottom: "#b3242f", ink: "#fff6df" },
    { top: "#12304f", bottom: "#e3a83b", ink: "#fff6df" },
  ],
  comedy: [
    { top: "#7a1722", bottom: "#e3a83b", ink: "#fff6df" },
    { top: "#0f3b2b", bottom: "#e3a83b", ink: "#fff6df" },
  ],
  romance: [
    { top: "#4a1230", bottom: "#d4586a", ink: "#fff0ef" },
    { top: "#2a1740", bottom: "#c44f7a", ink: "#fff0ef" },
  ],
  classic: [
    { top: "#1f1a14", bottom: "#8a6a2f", ink: "#f7ecd0" },
    { top: "#241713", bottom: "#a63a2a", ink: "#f7ecd0" },
  ],
  animated: [
    { top: "#12304f", bottom: "#5fb4d8", ink: "#ffffff" },
    { top: "#2b1d5c", bottom: "#47a8c9", ink: "#ffffff" },
  ],
  new: [
    { top: "#7a1722", bottom: "#0f3b2b", ink: "#fff6df" },
    { top: "#12304f", bottom: "#b3242f", ink: "#fff6df" },
  ],
};

/** Stable, so a film keeps its colours between visits. */
export function artFor(film: ChristmasFilm): Art {
  const options = BY_KIND[film.kinds[0] ?? "family"];
  let h = 0;
  for (const c of film.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return options[h % options.length]!;
}

/** The exact title and year, searched on JustWatch Canada. */
export function whereToWatchUrl(film: ChristmasFilm): string {
  return `https://www.justwatch.com/ca/search?q=${encodeURIComponent(`${film.title} ${film.year}`)}`;
}

export function trailerUrl(film: ChristmasFilm): string {
  return film.trailerId
    ? `https://www.youtube.com/watch?v=${film.trailerId}`
    : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.title} ${film.year} trailer`)}`;
}

/** One film a day, in a fixed order, so the front of the page changes. */
export function featuredFilm(
  films: readonly ChristmasFilm[],
  day: Date,
): ChristmasFilm {
  const n = Math.floor(day.getTime() / 86_400_000);
  return films[n % films.length]!;
}
