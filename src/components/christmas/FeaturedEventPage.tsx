import Link from "next/link";
import { ArrowLeft, CalendarDays, MapPin, Navigation } from "lucide-react";
import { ThemeProvider } from "@/components/ghad/theme";
import styles from "@/components/christmas/christmas.module.css";
import type { FeaturedEvent } from "@/domain/christmas/featured";

/**
 * **A featured event's own page** — for the hand-checked events that are not in
 * Atlas yet (`FEATURED`). Only what we read from the organiser is printed.
 */
export function FeaturedEventPage({
  event: e,
}: {
  readonly event: FeaturedEvent;
}) {
  return (
    <ThemeProvider className="block">
      <main className={`${styles.page} min-h-screen pb-28`}>
        <div className="mx-auto max-w-3xl px-4 pt-4 sm:px-6 sm:pt-6">
          <Link
            href="/christmas"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/80 px-4 text-sm font-semibold ring-1 ring-black/10 hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to Christmas
          </Link>
          <article className="mt-3" data-testid="event-page">
            <header className="overflow-hidden rounded-[28px] bg-[#071a3d] p-5 text-white sm:p-8">
              {e.image && (
                <figure className="mb-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- organiser's own artwork, outside the Next image pipeline */}
                  <img
                    src={e.image.src}
                    alt={e.image.alt}
                    width={462}
                    height={313}
                    className="mx-auto h-auto w-full max-w-xl rounded-2xl"
                  />
                  <figcaption className="mt-2 text-center text-xs text-white/80">
                    Artwork: {e.image.credit}
                  </figcaption>
                </figure>
              )}
              <h1 className="ghad-display text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
                {e.title}
              </h1>
            </header>
            <div className="mt-4 rounded-[24px] bg-white p-5 ring-1 ring-black/5 sm:p-7">
              <p className="text-base">{e.blurb}</p>
              <ul
                className="mt-4 space-y-3 text-base"
                data-testid="event-facts"
              >
                <li className="flex gap-3">
                  <CalendarDays
                    className="mt-1 h-5 w-5 shrink-0 text-[#b3242f]"
                    aria-hidden
                  />
                  <span>
                    {e.dayLabel} · <strong>{e.timeLabel}</strong>
                  </span>
                </li>
                <li className="flex gap-3">
                  <MapPin
                    className="mt-1 h-5 w-5 shrink-0 text-[#b3242f]"
                    aria-hidden
                  />
                  <span>{e.place}</span>
                </li>
                {e.details.map((d) => (
                  <li key={d} className="text-sm text-black/70">
                    {d}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.directionsQuery)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#0f3b2b] px-5 font-bold text-white"
                >
                  <Navigation className="h-4 w-4" aria-hidden /> Directions
                </a>
                <a
                  href={e.source.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center underline underline-offset-4"
                >
                  Details: {e.source.label}
                </a>
              </div>
            </div>
          </article>
        </div>
      </main>
    </ThemeProvider>
  );
}
