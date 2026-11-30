import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ThemeProvider } from "@/components/ghad/theme";
import { SaveNight } from "@/components/christmas/movies/SaveNight";
import { ShareLink } from "@/components/christmas/movies/ShareLink";
import { FilmCard, filmHref } from "@/components/christmas/movies/FilmCard";
import movies from "@/components/christmas/movies/movies.module.css";
import styles from "@/components/christmas/christmas.module.css";
import { readAsk, writeAsk } from "@/domain/christmas/discover";
import {
  eveningById,
  eveningFilms,
  eveningHref,
  eveningMinutes,
} from "@/domain/christmas/movieNights";
import { availabilityFor } from "@/domain/christmas/streaming/service";
import { usable } from "@/domain/christmas/streaming/model";

type Params = Promise<{ night: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const e = eveningById((await params).night);
  return {
    title: e ? `${e.title} — Go Have a Christmas` : "Christmas movie night",
    ...(e ? { description: e.line } : {}),
  };
}

const hours = (m: number) =>
  `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;

/**
 * **A whole Christmas evening** (owner brief M1267): the films in the order to
 * watch them, then everything around them — something to eat, something to
 * drink, something to bake, a game, a tradition, and the doors to lights and
 * events nearby. Saving it keeps all of it as one thing on My Christmas.
 */
export default async function EveningPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const e = eveningById((await params).night);
  if (!e) notFound();
  const at = readAsk((await searchParams) ?? {}).at;
  const place = writeAsk(at ? { at } : {});
  const q = place ? `?${place}` : "";
  const now = new Date();
  const films = eveningFilms(e);
  const raw = await availabilityFor(films);
  const steps: { when: string; items: [string, string][] }[] = [
    {
      when: "Before",
      items: [
        ["Dinner", e.dinner],
        ["Bake", e.bake],
      ],
    },
    {
      when: "During",
      items: [
        ["Snack", e.snack],
        ["Drink", e.drink],
      ],
    },
    {
      when: "Between",
      items: [
        ["Play", e.game],
        ...(e.couples
          ? ([["Just the two of you", e.couples]] as [string, string][])
          : []),
      ],
    },
    { when: "After", items: [["Tradition", e.tradition]] },
  ];
  return (
    <ThemeProvider className="block">
      <main
        className={`${styles.page} min-h-screen pb-28`}
        data-testid="night-page"
        data-night={e.id}
      >
        <header
          className={styles.night}
          style={{
            background: `linear-gradient(165deg, ${e.art[0]}, ${e.art[1]})`,
          }}
        >
          <div className="mx-auto max-w-5xl px-4 pt-4 pb-8 sm:px-6 sm:pt-8">
            <Link
              href={`/christmas/movies${q}#evenings`}
              className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-bold text-white/90 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              All Christmas movies
            </Link>
            <p className="mt-2 text-xs font-bold tracking-[0.18em] text-[#ffd98a] uppercase">
              {e.who} · {films.length} {films.length === 1 ? "film" : "films"} ·
              about {hours(eveningMinutes(e))}
            </p>
            <h1 className="ghad-display mt-1 text-4xl leading-[0.98] font-extrabold tracking-[-0.03em] text-balance text-white sm:text-6xl">
              <span aria-hidden>{e.emoji}</span> {e.title}
            </h1>
            <p className="mt-2 max-w-xl text-lg text-white/90">{e.line}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <SaveNight
                tone="dark"
                night={{
                  id: e.id,
                  kind: "night",
                  title: e.title,
                  href: eveningHref(e.id),
                  emoji: e.emoji,
                }}
                label={undefined}
              />
              <ShareLink
                title={e.title}
                text={`${e.title}: ${e.line}`}
                testId="share-night"
                tone="dark"
              />
            </div>
          </div>
          <div className={movies.snowfall} aria-hidden />
          <div className={styles.lights} aria-hidden />
        </header>

        <div className="mx-auto max-w-5xl space-y-10 overflow-x-clip px-4 pt-6 sm:px-6">
          <section aria-labelledby="night-films">
            <h2
              id="night-films"
              className="ghad-display text-2xl font-extrabold"
            >
              What to watch, in order
            </h2>
            <ol className={`${movies.shelf} mt-3`} data-testid="night-films">
              {films.map((f) => (
                <li key={f.id}>
                  <FilmCard
                    film={f}
                    a={usable(raw.get(f.id), f.id, now)}
                    now={now}
                    place={place}
                  />
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="night-plan" data-testid="night-plan">
            <h2
              id="night-plan"
              className="ghad-display text-2xl font-extrabold"
            >
              The rest of the evening
            </h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {steps.map((s) => (
                <div
                  key={s.when}
                  className="rounded-[22px] bg-white p-5 ring-1 ring-black/5"
                  data-testid={`step-${s.when.toLowerCase()}`}
                >
                  <p className="text-xs font-bold tracking-[0.16em] text-[#b3242f] uppercase">
                    {s.when}
                  </p>
                  <ul className="mt-2 space-y-2">
                    {s.items.map(([k, v]) => (
                      <li key={k}>
                        <span className="block text-xs font-bold tracking-wide text-[var(--gh-ink-soft)] uppercase">
                          {k}
                        </span>
                        {v}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="night-out">
            <h2 id="night-out" className="ghad-display text-2xl font-extrabold">
              Go out for a bit
            </h2>
            <p className="text-base text-[var(--gh-ink-soft)]">
              Real places and this year&apos;s events, found for where you are.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {e.doors.map((d) => (
                <Link
                  key={d.href}
                  href={`${d.href}${d.href.includes("?") ? (place ? `&${place}` : "") : q}`}
                  data-testid="night-door"
                  className="inline-flex min-h-12 items-center rounded-full bg-[#0f3b2b] px-5 font-bold text-white hover:brightness-110"
                >
                  {d.label}
                </Link>
              ))}
              <Link
                href={filmHref(films[0]?.id ?? "", place)}
                className="inline-flex min-h-12 items-center rounded-full px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
              >
                Start with {films[0]?.title}
              </Link>
            </div>
          </section>
          <p className="max-w-3xl text-sm text-[var(--gh-ink-soft)]">
            These are ideas, not listings: no venue, price or showtime is
            promised. Check what you plan to cook or bake against anyone&apos;s
            allergies.
          </p>
        </div>
      </main>
    </ThemeProvider>
  );
}
