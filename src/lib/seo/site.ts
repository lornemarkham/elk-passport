/**
 * **Where Go Have a Day lives on the web, in one place.**
 *
 * Canonical URLs, the sitemap and structured data are all written against one
 * origin. `SITE_ORIGIN` may override it per deployment (a preview must not
 * claim to be production); nothing reads it in the browser. Hockey keeps its
 * own origin (`HOCKEY_SITE`) because it is meant to have a domain of its own.
 */
export const SITE = {
  name: "Go Have a Day",
  origin: (process.env.SITE_ORIGIN ?? "https://gohaveaday.com").replace(
    /\/+$/,
    "",
  ),
} as const;

/** "/places/abc" → "https://gohaveaday.com/places/abc". Never carries a query. */
export function siteUrl(path = ""): string {
  const clean = path.split(/[?#]/)[0] ?? "";
  return `${SITE.origin}${clean.startsWith("/") || clean === "" ? clean : `/${clean}`}`;
}
