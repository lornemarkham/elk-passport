import type { ChristmasFilm } from "../movies";
import {
  providerRank,
  type Availability,
  type Offer,
  type OfferKind,
} from "./model";

/**
 * **TMDB watch providers, region `CA` only.**
 *
 * TMDB's watch-provider endpoints are JustWatch's data, offered under TMDB's
 * terms: attribution to JustWatch is required, and a key is needed
 * (`TMDB_API_KEY`, a v3 key or a v4 read token). Nothing here reads any
 * region but Canada, so a United States listing can never be shown as
 * Canadian. The parser is pure and the fetcher takes `fetch` so both are
 * tested without a network.
 *
 * TMDB gives one title-specific link per region (its own watch page, which
 * hands off to JustWatch). It does not give a deep link into each service, so
 * Passport links there and nowhere else: a made-up Netflix URL would be a
 * dead end.
 */
const API = process.env.TMDB_API_BASE ?? "https://api.themoviedb.org/3";
const LOGO_BASE = "https://image.tmdb.org/t/p/w92";

export const TMDB_ATTRIBUTION =
  "Streaming data from TMDB, powered by JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.";

interface TmdbProvider {
  provider_id?: unknown;
  provider_name?: unknown;
  logo_path?: unknown;
}

const BUCKETS: readonly [keyof CaListing, OfferKind][] = [
  ["flatrate", "subscription"],
  ["ads", "free-ads"],
  ["free", "free"],
  ["rent", "rent"],
  ["buy", "buy"],
];

interface CaListing {
  link?: unknown;
  flatrate?: unknown;
  ads?: unknown;
  free?: unknown;
  rent?: unknown;
  buy?: unknown;
}

const safeLogo = (p: unknown): string | undefined =>
  typeof p === "string" && /^\/[A-Za-z0-9_-]{5,60}\.(jpg|png)$/.test(p)
    ? p
    : undefined;

const safeLink = (l: unknown): string | undefined =>
  typeof l === "string" && /^https:\/\/www\.themoviedb\.org\/[^\s]+$/.test(l)
    ? l
    : undefined;

/**
 * A `/movie/{id}/watch/providers` body → Passport's availability. Only
 * `results.CA` is read. An empty or missing Canadian listing is `none`.
 */
export function parseProviders(
  filmId: string,
  body: unknown,
  checkedAt: string,
): Availability {
  const ca = (body as { results?: { CA?: CaListing } } | null)?.results?.CA;
  const offers: Offer[] = [];
  const seen = new Set<string>();
  if (ca && typeof ca === "object") {
    for (const [bucket, kind] of BUCKETS) {
      const list = ca[bucket];
      if (!Array.isArray(list)) continue;
      for (const p of list as TmdbProvider[]) {
        if (
          typeof p?.provider_id !== "number" ||
          typeof p.provider_name !== "string" ||
          !p.provider_name
        )
          continue;
        const key = `${kind}:${p.provider_id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const logoPath = safeLogo(p.logo_path);
        offers.push({
          kind,
          providerId: p.provider_id,
          provider: p.provider_name,
          ...(logoPath ? { logoPath } : {}),
        });
      }
    }
  }
  offers.sort(
    (a, b) =>
      providerRank(a.provider) - providerRank(b.provider) ||
      a.provider.localeCompare(b.provider),
  );
  const link = safeLink(ca?.link);
  return {
    filmId,
    status: offers.length ? "offers" : "none",
    checkedAt,
    ...(link ? { link } : {}),
    offers,
  };
}

export const logoUrl = (path: string) => `${LOGO_BASE}${path}`;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * The search hit that *is* this film: same title, release year within one.
 * Anything looser could attach the wrong film's availability, so no match is
 * `unknown`, never a best guess.
 */
export function matchFilm(
  film: Pick<ChristmasFilm, "title" | "year">,
  results: unknown,
): number | undefined {
  if (!Array.isArray(results)) return undefined;
  const want = norm(film.title);
  const hit = (
    results as {
      id?: unknown;
      title?: unknown;
      original_title?: unknown;
      release_date?: unknown;
    }[]
  ).find((r) => {
    if (typeof r?.id !== "number") return false;
    const year = Number(String(r.release_date ?? "").slice(0, 4));
    if (!year || Math.abs(year - film.year) > 1) return false;
    return [r.title, r.original_title].some(
      (t) => typeof t === "string" && norm(t) === want,
    );
  });
  return hit?.id as number | undefined;
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

function auth(key: string): { url: (u: string) => string; init: RequestInit } {
  // A v4 read token is a long JWT; a v3 key is 32 hex characters.
  if (key.length > 40)
    return {
      url: (u) => u,
      init: { headers: { Authorization: `Bearer ${key}` } },
    };
  return {
    url: (u) => `${u}${u.includes("?") ? "&" : "?"}api_key=${key}`,
    init: {},
  };
}

/** Returns the TMDB id (looked up once by the caller) and the availability. */
export async function fetchAvailability(
  film: ChristmasFilm,
  key: string,
  now: Date,
  fetchImpl: Fetch,
  knownId?: number,
): Promise<{ tmdbId?: number; availability: Availability }> {
  const a = auth(key);
  const get = async (u: string) => {
    const res = await fetchImpl(a.url(u), {
      ...a.init,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`TMDB ${res.status}`);
    return res.json() as Promise<unknown>;
  };
  let tmdbId = knownId;
  if (tmdbId === undefined) {
    const found = (await get(
      `${API}/search/movie?${new URLSearchParams({
        query: film.title,
        year: String(film.year),
        include_adult: "false",
      })}`,
    )) as { results?: unknown };
    tmdbId = matchFilm(film, found.results);
    if (tmdbId === undefined)
      return {
        availability: { filmId: film.id, status: "unknown", offers: [] },
      };
  }
  const body = await get(`${API}/movie/${tmdbId}/watch/providers`);
  return {
    tmdbId,
    availability: parseProviders(film.id, body, now.toISOString()),
  };
}
