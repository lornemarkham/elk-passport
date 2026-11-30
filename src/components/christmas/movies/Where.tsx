import type { Availability } from "@/domain/christmas/streaming/model";
import {
  freshness,
  headline,
  streamsTonight,
} from "@/domain/christmas/streaming/model";
import { logoUrl } from "@/domain/christmas/streaming/tmdb";
import { ProviderLogo } from "./ProviderLogo";

const DAY = new Intl.DateTimeFormat("en-CA", {
  month: "short",
  day: "numeric",
  timeZone: "America/Vancouver",
});

/** "Nov 24", in the zone the season is lived in. */
export const checkedOn = (a: Availability) =>
  a.checkedAt ? DAY.format(new Date(a.checkedAt)) : undefined;

/** Why a listing is or is not being asserted, beside when it was checked. */
export function Checked({ a, now }: { a: Availability; now: Date }) {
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

/**
 * **One quiet line for a card: what is known, and when.** No link: a card
 * opens the film's page, and only that page lets someone leave for a service.
 */
export function WhereCompact({
  a,
  now,
}: {
  readonly a: Availability;
  readonly now: Date;
}) {
  const shown = a.offers
    .filter((o) => o.kind !== "rent" && o.kind !== "buy" && o.logoPath)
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
          <ProviderLogo
            key={o.providerId}
            src={logoUrl(o.logoPath!)}
            size={22}
          />
        ))}
        <span data-testid="availability-headline">{headline(a)}</span>
      </p>
      <p className="text-xs opacity-75">
        <Checked a={a} now={now} />
      </p>
    </div>
  );
}

/** The same words as {@link Checked}, as a string for the client panel. */
export function checkedText(a: Availability, now: Date): string | undefined {
  const f = freshness(a, now);
  const on = checkedOn(a);
  if (!on) return undefined;
  return f === "stale"
    ? `Last checked ${on} — this may have changed`
    : f === "expired"
      ? `Last checked ${on} — too old to rely on`
      : `Checked ${on}`;
}
