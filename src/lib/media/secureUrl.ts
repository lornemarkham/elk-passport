/**
 * **A picture's address, over HTTPS.**
 *
 * Atlas repeats the address a publisher published, and some publishers
 * (Cloudinary-hosted tourism boards among them) still publish `http://`.
 * Every Passport page is served over HTTPS, where a browser refuses an
 * insecure image or quietly tries the `https://` address itself, and logs a
 * mixed-content error either way (the GoHaveADay front door, M1228). Asking
 * for `https://` outright is what the browser would do anyway, without the
 * error, and nothing else about the address changes — same host, same path,
 * same picture. A publisher that cannot serve HTTPS was never going to show on
 * an HTTPS page.
 *
 * Only `http:` is touched. A relative path, a data URL, or anything that is
 * not an address comes back exactly as it went in.
 */
export function secureUrl(url: string): string {
  return /^http:\/\//i.test(url) ? `https://${url.slice(7)}` : url;
}
