import Link from "next/link";
import type { MarketEvent } from "@/domain/markets/markets";

/**
 * One event, as Atlas states it: a date (never a clock Atlas cannot vouch for),
 * a venue where it names one, and a picture only if it is the event's own.
 */
export function MarketEventList({
  events,
  empty,
}: {
  events: readonly MarketEvent[];
  empty: string;
}) {
  if (events.length === 0)
    return <p className="mt-3 text-sm text-black/60">{empty}</p>;
  return (
    <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {events.map((event) => (
        <li
          key={event.id}
          className="overflow-hidden rounded-2xl border border-black/10"
        >
          <Link href={event.href} className="block h-full">
            {event.picture && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={event.picture.src}
                alt={event.picture.alt}
                loading="lazy"
                className="aspect-video w-full object-cover"
              />
            )}
            <div className="p-4">
              <p className="text-xs font-semibold tracking-wide text-black/50 uppercase">
                {event.runs ? `Runs ${event.when}` : event.when}
              </p>
              <h3 className="mt-1 text-lg font-bold">{event.title}</h3>
              {event.venue && (
                <p className="text-sm text-black/60">
                  {event.venue}
                  {event.area ? ` · ${event.area}` : ""}
                </p>
              )}
              {event.description && (
                <p className="mt-2 line-clamp-3 text-sm text-black/70">
                  {event.description}
                </p>
              )}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
