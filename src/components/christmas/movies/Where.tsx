import { MonitorPlay } from "lucide-react";
import type { ChristmasFilm } from "@/domain/christmas/movies";
import { whereToWatchUrl } from "@/domain/christmas/posters";
import {
  KIND_LABEL,
  KIND_ORDER,
  freshness,
  headline,
  offersOf,
  streamsTonight,
  type Availability,
  type Offer,
} from "@/domain/christmas/streaming/model";
import { ProviderLogo } from "./ProviderLogo";
import { logoUrl } from "@/domain/christmas/streaming/tmdb";

const DAY = new Intl.DateTimeFormat("en-CA", {
  month: "short",
  day: "numeric",
  timeZone: "America/Vancouver",
});

/** "Nov 24", in the zone the season is lived in. */
export const checkedOn = (a: Availability) =>
  a.checkedAt ? DAY.format(new Date(a.checkedAt)) : undefined;

/** The title-specific page when we have one; otherwise a Canadian search. */
export const watchLink = (film: ChristmasFilm, a: Availability) =>
  a.link ?? whereToWatchUrl(film);

function Logo({ offer, size }: { offer: Offer; size: number }) {
  // Logos come from TMDB, where its terms allow them with JustWatch credited.
  return offer.logoPath ? (
    <ProviderLogo src={logoUrl(offer.logoPath)} size={size} />
  ) : null;
}

/** Why a listing is or is not being asserted, beside when it was checked. */
function Checked({ a, now }: { a: Availability; now: Date }) {
  const f = freshness(a, now);
  const on = checkedOn(a);
  if (!on) return null;
  return (
    <span data-testid="checked-at" data-fresh={f}>
      {f === "stale"
        ? `Last checked ${on} — this may have changed`
        : f === "expired"
          ? `Last checked ${on} — too old to rely on`
          : `Checked ${on}`}
    </span>
  );
}

/** One quiet line and the link, for a card or a feature. */
export function WhereCompact({
  film,
  a,
  now,
}: {
  readonly film: ChristmasFilm;
  readonly a: Availability;
  readonly now: Date;
}) {
  const shown = a.offers
    .filter((o) => o.kind !== "rent" && o.kind !== "buy")
    .filter(
      (o, i, all) => all.findIndex((x) => x.providerId === o.providerId) === i,
    )
    .slice(0, 3);
  return (
    <div
      className="mt-1 text-sm"
      data-testid="availability"
      data-status={a.status}
      data-streams={streamsTonight(a)}
    >
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-semibold">
        {shown.map((o) => (
          <Logo key={o.providerId} offer={o} size={22} />
        ))}
        <span data-testid="availability-headline">{headline(a)}</span>
      </p>
      <p className="text-xs opacity-75">
        <Checked a={a} now={now} />
      </p>
      <a
        href={watchLink(film, a)}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold underline underline-offset-4"
        data-testid="where-to-watch"
      >
        <MonitorPlay className="h-4 w-4" aria-hidden />
        Where to watch in Canada
      </a>
    </div>
  );
}

/** Tonight's answer: every Canadian way to watch, in words that don't blur. */
export function WhereFull({
  film,
  a,
  now,
}: {
  readonly film: ChristmasFilm;
  readonly a: Availability;
  readonly now: Date;
}) {
  const f = freshness(a, now);
  return (
    <div
      className="mt-4 rounded-2xl bg-[#f6f1e6] p-4"
      data-testid="tonight-where"
      data-status={a.status}
      data-streams={streamsTonight(a)}
    >
      <h3 className="font-extrabold">Where to watch in Canada</h3>
      <p
        className="mt-0.5 text-sm font-semibold"
        data-testid="tonight-headline"
      >
        {headline(a)}
      </p>
      {a.status === "offers" &&
        KIND_ORDER.map((kind) => {
          const offers = offersOf(a, kind);
          if (!offers.length) return null;
          return (
            <section
              key={kind}
              className="mt-3"
              data-testid={`offers-${kind}`}
              aria-label={KIND_LABEL[kind].heading}
            >
              <h4 className="text-xs font-bold tracking-wide text-[var(--gh-ink-soft)] uppercase">
                {KIND_LABEL[kind].heading}
              </h4>
              <ul className="mt-1 flex flex-wrap gap-2">
                {offers.map((o) => (
                  <li
                    key={o.providerId}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-3 text-sm font-semibold ring-1 ring-black/10"
                    data-testid="offer"
                  >
                    <Logo offer={o} size={28} />
                    {o.provider}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      {a.status === "offers" && !streamsTonight(a) && (
        <p className="mt-2 text-sm">
          Not streaming on a subscription in Canada right now — it can be rented
          or bought.
        </p>
      )}
      {a.status === "unknown" && (
        <p className="mt-2 text-sm" data-testid="unknown-note">
          We couldn&apos;t confirm where {film.title} is streaming in Canada, so
          we won&apos;t say. The Canadian listing below is live.
        </p>
      )}
      {f !== "never" && (
        <p className="mt-2 text-xs text-[var(--gh-ink-soft)]">
          <Checked a={a} now={now} />
        </p>
      )}
      <a
        href={watchLink(film, a)}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0f3b2b] px-5 font-bold text-white hover:brightness-110"
        data-testid="tonight-where-link"
      >
        <MonitorPlay className="h-5 w-5" aria-hidden />
        {a.link ? "Open the Canadian listing" : "Check Canadian listings"}
      </a>
      <p className="mt-2 text-xs text-[var(--gh-ink-soft)]">
        Subscription plans differ (some include ads, some are tiers); check
        yours before the popcorn.
      </p>
    </div>
  );
}
