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

/**
 * **Search Console and Bing Webmaster ownership, without DNS.** Each tool
 * offers an HTML meta tag as an alternative to a DNS record. Whoever holds
 * the accounts copies the token into the deployment's environment
 * (`GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION`); nothing is
 * rendered until one is set. The tokens are public by design (they sit in
 * the page head) and grant nothing on their own.
 */
export function siteVerification(
  env: Record<string, string | undefined> = process.env,
): { google?: string; other?: Record<string, string> } | undefined {
  const google = env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = env.BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}
