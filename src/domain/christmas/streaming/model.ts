/**
 * **Where to watch a Christmas film in Canada** — the shapes, and the rules
 * about what Passport may say.
 *
 * Passport owns no streaming feed. Canadian availability comes from TMDB's
 * watch-provider data (JustWatch's, region `CA` only — see `tmdb.ts`), is
 * read when someone looks, and carries the moment it was checked. The rules
 * that keep it honest live here, as pure functions, so they can be tested
 * without a network:
 *
 * - every offer is one of five kinds, and each kind has its own words: a
 *   subscription is never "free", a rental is never "included";
 * - a film we could not check is `unknown`, which is a different thing from
 *   `none` ("checked, and nothing Canadian was listed");
 * - data ages: fresh, then "may have changed", then no longer a claim.
 */
export type OfferKind = "subscription" | "free-ads" | "free" | "rent" | "buy";

export interface Offer {
  readonly kind: OfferKind;
  readonly providerId: number;
  readonly provider: string;
  /** A TMDB-hosted logo path (`/abc.jpg`), shown only where permitted. */
  readonly logoPath?: string;
}

/**
 * - `offers`: checked; at least one Canadian offer was listed.
 * - `none`: checked; the Canadian listing was empty or absent.
 * - `unknown`: not checked or could not be (no key, no match, network).
 */
export type AvailabilityStatus = "offers" | "none" | "unknown";

export interface Availability {
  readonly filmId: string;
  readonly status: AvailabilityStatus;
  /** When Passport last asked, ISO 8601. Absent only when never checked. */
  readonly checkedAt?: string;
  /** The title-specific page listing every Canadian option, when given. */
  readonly link?: string;
  readonly offers: readonly Offer[];
}

export const KIND_ORDER: readonly OfferKind[] = [
  "subscription",
  "free-ads",
  "free",
  "rent",
  "buy",
];

/** The words each kind is allowed. Nothing here says "included" about a rental. */
export const KIND_LABEL: Readonly<
  Record<OfferKind, { heading: string; short: string }>
> = {
  subscription: {
    heading: "Included with a subscription",
    short: "Subscription",
  },
  "free-ads": { heading: "Free with ads", short: "Free with ads" },
  free: { heading: "Free", short: "Free" },
  rent: { heading: "Rent", short: "Rent" },
  buy: { heading: "Buy", short: "Buy" },
};

const DAY = 86_400_000;
/** After this the listing "may have changed". */
export const FRESH_DAYS = 3;
/** After this it is not shown as a fact at all. */
export const EXPIRES_DAYS = 14;

export type Freshness = "fresh" | "stale" | "expired" | "never";

export function freshness(a: Availability | undefined, now: Date): Freshness {
  if (!a?.checkedAt) return "never";
  const t = Date.parse(a.checkedAt);
  if (Number.isNaN(t)) return "never";
  const age = now.getTime() - t;
  if (age > EXPIRES_DAYS * DAY) return "expired";
  if (age > FRESH_DAYS * DAY) return "stale";
  return "fresh";
}

/**
 * What the page may rely on: the availability itself when it is fresh or
 * merely stale, an `unknown` when it is expired or never existed. An expired
 * listing keeps its `checkedAt` so the page can say when it last knew.
 */
export function usable(
  a: Availability | undefined,
  filmId: string,
  now: Date,
): Availability {
  const f = freshness(a, now);
  if (!a || f === "never") return { filmId, status: "unknown", offers: [] };
  if (f === "expired")
    return {
      filmId,
      status: "unknown",
      checkedAt: a.checkedAt!,
      offers: [],
    };
  return a;
}

export const offersOf = (a: Availability, kind: OfferKind): Offer[] =>
  a.offers.filter((o) => o.kind === kind);

/** Can it be watched tonight without paying per title? */
export function streamsTonight(a: Availability): boolean {
  return (
    a.status === "offers" &&
    a.offers.some(
      (o) =>
        o.kind === "subscription" || o.kind === "free-ads" || o.kind === "free",
    )
  );
}

/** The best single sentence about a film, for a card. Never claims more than is known. */
export function headline(a: Availability): string {
  if (a.status === "unknown") return "Availability not confirmed";
  if (a.status === "none")
    return "No Canadian streaming, rental or purchase listed";
  const names = (kind: OfferKind) => [
    ...new Set(offersOf(a, kind).map((o) => o.provider)),
  ];
  const list = (xs: string[]) =>
    xs.length > 3
      ? `${xs.slice(0, 3).join(", ")} +${xs.length - 3}`
      : xs.join(", ");
  const sub = names("subscription");
  if (sub.length) return `Included with ${list(sub)}`;
  const ads = names("free-ads");
  if (ads.length) return `Free with ads on ${list(ads)}`;
  const free = names("free");
  if (free.length) return `Free on ${list(free)}`;
  const rent = offersOf(a, "rent").length > 0;
  const buy = offersOf(a, "buy").length > 0;
  if (rent && buy) return "Rent or buy only";
  return rent ? "Rent only" : "Buy only";
}

/** Well-known Canadian services first, then alphabetical. */
const KNOWN = [
  "netflix",
  "amazon prime video",
  "prime video",
  "disney plus",
  "disney+",
  "crave",
  "apple tv",
  "paramount",
  "cbc gem",
  "tubi",
  "pluto",
  "youtube",
];
export function providerRank(name: string): number {
  const n = name.toLowerCase();
  const i = KNOWN.findIndex((k) => n.includes(k));
  return i === -1 ? KNOWN.length : i;
}
