import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Cookie, Gamepad2, Popcorn, Soup, Wine } from "lucide-react";
import { ThemeProvider } from "@/components/ghad/theme";
import { Poster } from "@/components/christmas/movies/Poster";
import { Trailer } from "@/components/christmas/movies/Trailer";
import { SaveNight } from "@/components/christmas/movies/SaveNight";
import { WatchPanel } from "@/components/christmas/movies/WatchPanel";
import { checkedText } from "@/components/christmas/movies/Where";
import {
  FilmCard,
  FilmStill,
  Meta,
  filmHref,
} from "@/components/christmas/movies/FilmCard";
import movies from "@/components/christmas/movies/movies.module.css";
import styles from "@/components/christmas/christmas.module.css";
import { readAsk, writeAsk } from "@/domain/christmas/discover";
import { FILMS, KINDS, filmFor } from "@/domain/christmas/movies";
import { ageLine, factsFor } from "@/domain/christmas/movieFacts";
import { eveningHref, nightsWith } from "@/domain/christmas/movieNights";
import { posterFor } from "@/domain/christmas/posters";
import { availabilityFor } from "@/domain/christmas/streaming/service";
import { usable } from "@/domain/christmas/streaming/model";
import { TMDB_ATTRIBUTION } from "@/domain/christmas/streaming/tmdb";

type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const film = filmFor((await params).id);
  if (!film) return { title: "Christmas movies — Go Have a Christmas" };
  return {
    title: `${film.title} (${film.year}) — Christmas movies`,
    description: factsFor(film).synopsis.slice(0, 200),
  };
}

/**
 * **A Christmas film's own page** (owner brief M1267): the picture, the
 * trailer playing here, the synopsis, runtime, who it suits, the mood — and
 * where to watch in Canada, with the date it was checked, and the evenings it
 * belongs to. Nothing on it sends a visitor away except the one button they
 * choose under "Your services".
 */
export default async function FilmPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams?: Search;
}) {
  const film = filmFor((await params).id);
  if (!film) notFound();
  const q = (await searchParams) ?? {};
  const at = readAsk(q).at;
  const place = writeAsk(at ? { at } : {});
  const now = new Date();
  const raw = await availabilityFor([film]);
  const a = usable(raw.get(film.id), film.id, now);
  const f = factsFor(film);
  const nights = nightsWith(film);
  const lead = nights[0];
  const poster = posterFor(film.id);
  const kinds = film.kinds.map(
    (k) => KINDS.find((x) => x.id === k)?.label ?? k,
  );
  const more = FILMS.filter(
    (x) => x.id !== film.id && x.kinds.some((k) => film.kinds.includes(k)),
  ).slice(0, 3);
  const moreAvail = await availabilityFor(more);

  return (
    <ThemeProvider className="block">
      <main
        className={`${styles.page} min-h-screen pb-28`}
        data-testid="film-page"
        data-film={film.id}
      >
        <header className={styles.night}>
          <div className="mx-auto max-w-5xl px-4 pt-4 pb-6 sm:px-6 sm:pt-8">
            <Link
              href={`/christmas/movies${place ? `?${place}` : ""}`}
              className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-bold text-white/90 hover:text-white"
              data-testid="back-to-movies"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              All Christmas movies
            </Link>
            <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center">
              <div>
                {f.trailerId ? (
                  <Trailer
                    id={f.trailerId}
                    title={film.title}
                    kind={f.trailerKind ?? "trailer"}
                  />
                ) : (
                  <FilmStill film={film} eager />
                )}
                {!f.trailerId && (
                  <p
                    className="mt-2 text-xs text-white/75"
                    data-testid="no-trailer"
                  >
                    There&apos;s no trailer we can play here for this one.
                  </p>
                )}
              </div>
              <div className="text-white">
                <p className="text-xs font-bold tracking-[0.18em] text-[#ffd98a] uppercase">
                  {kinds.join(" · ")}
                </p>
                <h1 className="ghad-display mt-1 text-4xl leading-[0.98] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl">
                  {film.title}
                </h1>
                <div className="mt-2 text-white/90">
                  <Meta film={film} />
                </div>
                {f.moods.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2" data-testid="moods">
                    {f.moods.map((m) => (
                      <li
                        key={m}
                        className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold ring-1 ring-white/25"
                      >
                        {m}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <SaveNight
                    tone="dark"
                    night={{
                      id: film.id,
                      kind: "film",
                      title: film.title,
                      href: filmHref(film.id),
                      emoji: "🎬",
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className={movies.snowfall} aria-hidden />
          <div className={styles.lights} aria-hidden />
        </header>

        <div className="mx-auto max-w-5xl space-y-8 overflow-x-clip px-4 pt-6 sm:px-6">
          <section className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <div className="rounded-[26px] bg-white p-5 ring-1 ring-black/5 sm:p-6">
              <h2 className="ghad-display text-2xl font-extrabold">
                The story
              </h2>
              <p
                className="mt-2 text-lg leading-relaxed"
                data-testid="synopsis"
              >
                {f.synopsis}
              </p>
              <dl
                className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"
                data-testid="facts"
              >
                <Fact
                  label="Runtime"
                  value={`About ${film.runtimeMinutes} min`}
                />
                <Fact label="Suits" value={ageLine(film)} testId="age" />
                <Fact label="Year" value={String(film.year)} />
                <Fact
                  label="Rated"
                  value={
                    film.certification
                      ? `${film.certification.code} (MPA)`
                      : "Not rated — made for television"
                  }
                />
              </dl>
            </div>
            {poster && (
              <div className="hidden sm:block">
                <Poster film={film} />
              </div>
            )}
          </section>

          <WatchPanel
            title={film.title}
            status={a.status}
            offers={a.offers.map((o) => ({
              kind: o.kind,
              provider: o.provider,
            }))}
            checked={checkedText(a, now)}
          />

          {lead && (
            <section aria-labelledby="make-night" data-testid="make-a-night">
              <h2
                id="make-night"
                className="ghad-display text-2xl font-extrabold"
              >
                Make it a night
              </h2>
              <p className="text-base text-[var(--gh-ink-soft)]">
                {film.title} is part of{" "}
                {nights.length === 1
                  ? "an evening"
                  : `${nights.length} evenings`}{" "}
                we&apos;ve put together.
              </p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { icon: Popcorn, label: "Snack", text: lead.snack },
                  { icon: Wine, label: "Drink", text: lead.drink },
                  { icon: Soup, label: "Dinner", text: lead.dinner },
                  { icon: Cookie, label: "Bake", text: lead.bake },
                  { icon: Gamepad2, label: "Play", text: lead.game },
                ].map(({ icon: Icon, label, text }) => (
                  <li
                    key={label}
                    className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-black/5"
                  >
                    <Icon
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#b3242f]"
                      aria-hidden
                    />
                    <span>
                      <span className="block text-xs font-bold tracking-wide text-[var(--gh-ink-soft)] uppercase">
                        {label}
                      </span>
                      {text}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {nights.map((n) => (
                  <Link
                    key={n.id}
                    href={`${eveningHref(n.id)}${place ? `?${place}` : ""}`}
                    data-testid="night-link"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0f3b2b] px-5 font-bold text-white hover:brightness-110"
                  >
                    <span aria-hidden>{n.emoji}</span> {n.title}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {more.length > 0 && (
            <section aria-labelledby="more-like" data-testid="more-like">
              <h2
                id="more-like"
                className="ghad-display text-2xl font-extrabold"
              >
                If you like this
              </h2>
              <ul className={`${movies.shelf} mt-3`}>
                {more.map((m) => (
                  <li key={m.id}>
                    <FilmCard
                      film={m}
                      a={usable(moreAvail.get(m.id), m.id, now)}
                      now={now}
                      place={place}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="max-w-3xl text-sm text-[var(--gh-ink-soft)]">
            Synopses are written by Go Have A Day. Stills and trailers are the
            studios&apos; own, shown through YouTube&apos;s player. Canadian
            availability only, with the date it was checked; a service we
            couldn&apos;t check says &ldquo;not confirmed&rdquo; and we
            won&apos;t guess. {TMDB_ATTRIBUTION}
          </p>
        </div>
      </main>
    </ThemeProvider>
  );
}

function Fact({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId?: string;
}) {
  return (
    <div>
      <dt className="text-xs font-bold tracking-wide text-[var(--gh-ink-soft)] uppercase">
        {label}
      </dt>
      <dd className="font-semibold" data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}
