import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Clapperboard, Dices, Search } from "lucide-react";
import { ThemeProvider } from "@/components/ghad/theme";
import { Trailer } from "@/components/christmas/movies/Trailer";
import {
  FilmCard,
  FilmStill,
  Meta,
  filmHref,
} from "@/components/christmas/movies/FilmCard";
import movies from "@/components/christmas/movies/movies.module.css";
import styles from "@/components/christmas/christmas.module.css";
import { readAsk, writeAsk } from "@/domain/christmas/discover";
import {
  FILMS,
  KINDS,
  WATCHING,
  isKind,
  isWatching,
  shelf,
  suits,
  threeFor,
  type ChristmasFilm,
  type Kind,
  type Watching,
} from "@/domain/christmas/movies";
import { ageLine, factsFor } from "@/domain/christmas/movieFacts";
import {
  EVENINGS,
  eveningFilms,
  eveningHref,
  eveningMinutes,
} from "@/domain/christmas/movieNights";
import { featuredFilm } from "@/domain/christmas/posters";
import { availabilityFor } from "@/domain/christmas/streaming/service";
import {
  streamsTonight,
  usable,
  type Availability,
} from "@/domain/christmas/streaming/model";
import { TMDB_ATTRIBUTION } from "@/domain/christmas/streaming/tmdb";

export const metadata: Metadata = {
  title: "Christmas movie nights — Go Have a Christmas",
  description:
    "Christmas movies and whole evenings built around them: trailers, snacks, drinks, baking, lights and where to watch in Canada.",
};

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

/**
 * **Christmas movie nights** (owner brief M1267) — October's idea, a night and
 * not a title, brought to Christmas.
 *
 * The front is curated: today's feature with its trailer, evenings ready to
 * save, three picks for whoever is watching, and a few named collections. The
 * whole catalogue is still here for anyone who wants it, behind a search and
 * filters. Every film opens its own page in Go Have A Day; no card sends a
 * visitor anywhere else.
 */
export default async function ChristmasMoviesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const at = readAsk(params).at;
  const place = writeAsk(at ? { at } : {});
  const who: Watching | undefined = isWatching(one(params.who))
    ? (one(params.who) as Watching)
    : undefined;
  const kind: Kind | undefined = isKind(one(params.kind))
    ? (one(params.kind) as Kind)
    : undefined;
  const text = (one(params.q) ?? "").trim().slice(0, 60);
  const round = Math.max(0, Math.min(99, Number(one(params.r)) || 0));
  const searching =
    one(params.all) === "1" || Boolean(text) || Boolean(kind && one(params.f));
  const now = new Date();
  const raw = await availabilityFor(FILMS);
  const avail = (f: ChristmasFilm): Availability =>
    usable(raw.get(f.id), f.id, now);
  const streaming = FILMS.filter((f) => streamsTonight(avail(f)));
  const wantStream = one(params.stream) === "1";
  const stream = wantStream && streaming.length > 0;
  const href = (
    q: Record<string, string | number | undefined>,
    hash = "tonight",
  ) => {
    const u = new URLSearchParams(place);
    for (const [k, v] of Object.entries(q))
      if (v !== undefined && v !== "") u.set(k, String(v));
    const s = u.toString();
    return `/christmas/movies${s ? `?${s}` : ""}#${hash}`;
  };
  const three = who
    ? threeFor(
        who,
        kind,
        round,
        stream ? new Set(streaming.map((f) => f.id)) : undefined,
      )
    : null;
  const feature = featuredFilm(FILMS, now);
  const ff = factsFor(feature);
  const needle = text.toLowerCase();
  const found = FILMS.filter(
    (f) =>
      (!kind || f.kinds.includes(kind)) &&
      (!who || suits(f, who)) &&
      (!stream || streamsTonight(avail(f))) &&
      (!needle ||
        `${f.title} ${f.year} ${f.line} ${factsFor(f).moods.join(" ")}`
          .toLowerCase()
          .includes(needle)),
  );

  return (
    <ThemeProvider className="block">
      <main className={`${styles.page} min-h-screen pb-28`}>
        <header className={styles.night}>
          <div className="mx-auto max-w-5xl px-4 pt-4 pb-5 sm:px-6 sm:pt-8">
            <Link
              href={`/christmas${place ? `?${place}` : ""}`}
              className="-ml-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-bold text-white/90 hover:text-white"
              data-testid="back-to-christmas"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              All of Christmas
            </Link>
            <p className="mt-2 text-xs font-bold tracking-[0.18em] text-[#ffd98a] uppercase">
              A cozy night in
            </p>
            <h1 className="ghad-display mt-1 text-[2.4rem] leading-[0.95] font-extrabold tracking-[-0.04em] sm:text-6xl">
              Christmas movie nights
            </h1>
            <p className="mt-2 max-w-xl text-base text-white/90">
              Not just a film: the snacks, the cocoa, the lights and the
              traditions that make it an evening. Save the whole night to My
              Christmas.
            </p>
          </div>
          <div className={movies.snowfall} aria-hidden />
          <section
            aria-label="Tonight's feature"
            className="mx-auto grid max-w-5xl gap-5 px-4 pb-8 sm:px-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center"
            data-testid="featured"
            data-film={feature.id}
          >
            {ff.trailerId ? (
              <Trailer
                id={ff.trailerId}
                title={feature.title}
                kind={ff.trailerKind ?? "trailer"}
              />
            ) : (
              <FilmStill film={feature} eager />
            )}
            <div className="text-white">
              <p className="text-xs font-bold tracking-[0.18em] text-[#ffd98a] uppercase">
                Tonight&apos;s feature
              </p>
              <h2 className="ghad-display mt-1 text-3xl leading-[1] font-extrabold tracking-[-0.03em] text-balance sm:text-4xl">
                {feature.title}
              </h2>
              <div className="mt-2 text-white/90">
                <Meta film={feature} />
              </div>
              <p className="mt-2 text-base text-white/90">{feature.line}</p>
              <p className="mt-1 text-sm font-semibold text-[#ffd98a]">
                {ageLine(feature)}
              </p>
              <Link
                href={filmHref(feature.id, place)}
                data-testid="choose-featured"
                className="mt-3 inline-flex min-h-12 items-center rounded-full bg-[#ffd98a] px-5 font-bold text-[#082319] hover:brightness-105"
              >
                Open the film &amp; where to watch
              </Link>
            </div>
          </section>
          <div className={styles.lights} aria-hidden />
        </header>

        <div className="mx-auto max-w-5xl space-y-10 overflow-x-clip px-4 pt-6 sm:px-6">
          <section
            id="evenings"
            aria-labelledby="evenings-title"
            className="scroll-mt-20"
            data-testid="evenings"
          >
            <h2
              id="evenings-title"
              className="ghad-display text-2xl leading-tight font-extrabold"
            >
              Whole evenings, ready to go
            </h2>
            <p className="text-base text-[var(--gh-ink-soft)]">
              Films in the right order, with the food, the drinks and something
              to do around them.
            </p>
            <ul className={`${movies.evenings} mt-3`}>
              {EVENINGS.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`${eveningHref(e.id)}${place ? `?${place}` : ""}`}
                    className={movies.evening}
                    style={
                      {
                        "--a": e.art[0],
                        "--b": e.art[1],
                      } as React.CSSProperties
                    }
                    data-testid="evening"
                    data-evening={e.id}
                  >
                    <span className="text-3xl" aria-hidden>
                      {e.emoji}
                    </span>
                    <span className="ghad-display mt-1 text-2xl leading-tight font-extrabold text-balance">
                      {e.title}
                    </span>
                    <span className="mt-1 text-sm text-white/90">{e.line}</span>
                    <span className="mt-2 text-xs font-bold tracking-wide text-[#ffd98a] uppercase">
                      {eveningFilms(e)
                        .map((f) => f.title)
                        .join(" · ")}
                    </span>
                    <span className="text-xs text-white/80">
                      {e.who} · about {Math.round(eveningMinutes(e) / 15) / 4}{" "}
                      hours
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section
            id="tonight"
            className="scroll-mt-20 rounded-[26px] bg-white p-5 ring-1 ring-black/5 sm:p-6"
            data-testid="movie-night"
          >
            <h2 className="ghad-display flex items-center gap-2 text-2xl font-extrabold">
              <Clapperboard className="h-6 w-6 text-[#b3242f]" aria-hidden />
              Pick for tonight
            </h2>
            <p className="mt-1 text-base font-semibold">Who&apos;s watching?</p>
            <div
              className="mt-2 flex flex-wrap gap-2"
              data-testid="who"
              role="group"
              aria-label="Who's watching"
            >
              {WATCHING.map((w) => (
                <Chip
                  key={w.id}
                  href={href({ who: w.id, kind })}
                  on={who === w.id}
                  testId={`who-${w.id}`}
                >
                  {w.label}
                </Chip>
              ))}
            </div>
            {who && (
              <>
                <p className="mt-4 text-base font-semibold">
                  Any kind in mind?{" "}
                  <span className="font-normal text-[var(--gh-ink-soft)]">
                    Optional
                  </span>
                </p>
                <div
                  className="mt-2 flex flex-wrap gap-2"
                  role="group"
                  aria-label="Kind of film"
                >
                  <Chip href={href({ who })} on={!kind} testId="kind-any">
                    Any
                  </Chip>
                  {KINDS.map((k) => (
                    <Chip
                      key={k.id}
                      href={href({ who, kind: k.id })}
                      on={kind === k.id}
                      testId={`kind-${k.id}`}
                    >
                      {k.emoji} {k.label}
                    </Chip>
                  ))}
                </div>
              </>
            )}
            {who && streaming.length > 0 && (
              <div className="mt-4">
                <Chip
                  href={href({ who, kind, stream: stream ? "" : "1" })}
                  on={stream}
                  testId="only-streaming"
                >
                  📺 Only films I can stream or watch free
                </Chip>
              </div>
            )}
            {wantStream && !stream && who && (
              <p className="mt-3 text-sm" data-testid="stream-unconfirmed">
                We can&apos;t confirm what&apos;s streaming in Canada right now,
                so these picks aren&apos;t filtered by service.
              </p>
            )}
            {three && (
              <div className="mt-5" data-testid="three">
                {three.films.length === 0 ? (
                  <p className="text-base">
                    Nothing on our list is that kind for this crowd — try Any.
                  </p>
                ) : (
                  <ul className={movies.shelf}>
                    {three.films.map((f) => (
                      <li key={f.id}>
                        <FilmCard
                          film={f}
                          a={avail(f)}
                          now={now}
                          place={place}
                        />
                      </li>
                    ))}
                  </ul>
                )}
                {three.of > 3 && (
                  <Link
                    href={href({ who, kind, r: round + 1 })}
                    scroll={false}
                    className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
                    data-testid="three-more"
                  >
                    <Dices className="h-5 w-5" aria-hidden />
                    Three more
                  </Link>
                )}
              </div>
            )}
          </section>

          {streaming.length > 0 && (
            <Row
              id="streaming"
              title="📺 Streaming in Canada now"
              line="On a subscription or free right now, as of the last check."
              films={streaming.slice(0, 6)}
              avail={avail}
              now={now}
              place={place}
            />
          )}

          {KINDS.map((k) => (
            <Row
              key={k.id}
              id={k.id}
              title={`${k.emoji} ${k.label}`}
              line={k.line}
              films={shelf(k.id).slice(0, 6)}
              avail={avail}
              now={now}
              place={place}
              all={{
                href: href({ kind: k.id, f: 1, all: 1 }, "catalogue"),
                n: shelf(k.id).length,
              }}
            />
          ))}

          <section
            id="catalogue"
            aria-labelledby="catalogue-title"
            className="scroll-mt-20"
            data-testid="catalogue"
          >
            <h2
              id="catalogue-title"
              className="ghad-display text-2xl leading-tight font-extrabold"
            >
              Every Christmas film
            </h2>
            <form
              action="/christmas/movies#catalogue"
              method="get"
              role="search"
              className="mt-2 flex flex-col gap-2 sm:flex-row"
            >
              {at && <input type="hidden" name="at" value={at} />}
              <input type="hidden" name="all" value="1" />
              <label className="sr-only" htmlFor="movie-q">
                Search Christmas films
              </label>
              <input
                id="movie-q"
                name="q"
                defaultValue={text}
                placeholder="Search a title, a mood, a feeling"
                maxLength={60}
                data-testid="movie-search"
                className="min-h-12 flex-1 rounded-full bg-white px-5 text-base ring-1 ring-black/15 focus:ring-2 focus:ring-[#0f3b2b] focus:outline-none"
              />
              <select
                name="kind"
                defaultValue={kind ?? ""}
                aria-label="Kind of film"
                data-testid="movie-kind"
                className="min-h-12 rounded-full bg-white px-4 text-base ring-1 ring-black/15"
              >
                <option value="">Any kind</option>
                {KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
              <select
                name="who"
                defaultValue={who ?? ""}
                aria-label="Who's watching"
                data-testid="movie-who"
                className="min-h-12 rounded-full bg-white px-4 text-base ring-1 ring-black/15"
              >
                <option value="">Anyone</option>
                {WATCHING.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
              <input type="hidden" name="f" value="1" />
              <button
                type="submit"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#0f3b2b] px-6 font-bold text-white hover:brightness-110"
                data-testid="movie-search-go"
              >
                <Search className="h-5 w-5" aria-hidden />
                Search
              </button>
            </form>
            {searching ? (
              <div className="mt-4" data-testid="catalogue-results">
                <p className="text-sm text-[var(--gh-ink-soft)]" role="status">
                  {found.length === 0
                    ? "No Christmas film matches that. Try fewer words."
                    : `${found.length} ${found.length === 1 ? "film" : "films"}`}
                </p>
                <ul className={`${movies.shelf} mt-2`}>
                  {found.map((f) => (
                    <li key={f.id}>
                      <FilmCard film={f} a={avail(f)} now={now} place={place} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-3">
                <Link
                  href={href({ all: 1 }, "catalogue")}
                  data-testid="browse-all"
                  className="inline-flex min-h-12 items-center rounded-full px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
                >
                  Browse all {FILMS.length} films
                </Link>
              </p>
            )}
          </section>

          <p
            className="max-w-3xl text-sm text-[var(--gh-ink-soft)]"
            data-testid="no-streaming"
          >
            Where to watch: Canadian availability only, with the date we last
            checked, and &ldquo;not confirmed&rdquo; when we couldn&apos;t — we
            won&apos;t guess. Subscription means a plan you already pay for;
            rent and buy cost extra. {TMDB_ATTRIBUTION} Stills and trailers are
            the studios&apos; own, shown through YouTube&apos;s player. Synopses
            are ours. Ratings are the US MPA&apos;s where it rated the film (NR:
            made for television, or not rated); runtimes are about.
          </p>
        </div>
      </main>
    </ThemeProvider>
  );
}

function Row({
  id,
  title,
  line,
  films,
  avail,
  now,
  place,
  all,
}: {
  readonly id: string;
  readonly title: string;
  readonly line: string;
  readonly films: readonly ChristmasFilm[];
  readonly avail: (f: ChristmasFilm) => Availability;
  readonly now: Date;
  readonly place: string;
  readonly all?: { href: string; n: number };
}) {
  return (
    <section
      aria-labelledby={`shelf-${id}`}
      data-testid={`shelf-${id}`}
      className="scroll-mt-16"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2
          id={`shelf-${id}`}
          className="ghad-display text-2xl leading-tight font-extrabold"
        >
          {title}
        </h2>
        {all && all.n > films.length && (
          <Link
            href={all.href}
            className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
          >
            See all {all.n}
          </Link>
        )}
      </div>
      <p className="text-base text-[var(--gh-ink-soft)]">{line}</p>
      <ul className={`${movies.shelf} mt-3`}>
        {films.map((f) => (
          <li key={f.id}>
            <FilmCard film={f} a={avail(f)} now={now} place={place} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Chip({
  href,
  on,
  testId,
  children,
}: {
  readonly href: string;
  readonly on: boolean;
  readonly testId: string;
  readonly children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "true" : undefined}
      data-testid={testId}
      className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ${
        on
          ? "bg-[#0f3b2b] text-white"
          : "bg-[#f6f1e6] text-[#082319] ring-1 ring-black/10 hover:ring-black/30"
      }`}
    >
      {children}
    </Link>
  );
}
