/**
 * **Where a visit came from, without knowing who it was.**
 *
 * A partner's QR code, a printed card or a shared link can carry
 * `?src=<partner>&via=<channel>`. That is all Passport reads: two short,
 * validated labels, counted in aggregate. It is never joined to an account,
 * a coordinate, a board or an age, and the analytics script already strips
 * every other query parameter (see `Measurement`).
 *
 * `src` is an opaque slug the partner is given, not a name Passport looks up:
 * there is no partner registry here, so nothing is implied about who is or is
 * not a partner (see docs/product/COMMERCIAL-STRATEGY.md). Anything that does
 * not match the shape is dropped rather than recorded, so the parameter cannot
 * be used to push free text, an email address or a tracking id into analytics.
 */
export const CHANNELS = ["qr", "card", "share", "link", "email"] as const;
export type Channel = (typeof CHANNELS)[number];

export interface Attribution {
  src: string;
  via: Channel;
}

const SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/;

export function readAttribution(
  search: string | URLSearchParams,
): Attribution | null {
  const params =
    typeof search === "string" ? new URLSearchParams(search) : search;
  const src = params.get("src")?.trim().toLowerCase() ?? "";
  if (!SLUG.test(src)) return null;
  const asked = params.get("via")?.trim().toLowerCase() ?? "";
  const via = (CHANNELS as readonly string[]).includes(asked)
    ? (asked as Channel)
    : "link";
  return { src, via };
}

/** A link a partner can print or share: `/christmas?src=acme-tours&via=qr`. */
export function attributedPath(
  path: string,
  src: string,
  via: Channel = "link",
): string {
  const slug = src.trim().toLowerCase();
  if (!SLUG.test(slug)) throw new Error(`Not a valid partner slug: "${src}"`);
  const [base = "", existing = ""] = path.split("?");
  const params = new URLSearchParams(existing);
  params.set("src", slug);
  params.set("via", via);
  return `${base}?${params.toString()}`;
}
