import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Clapperboard, Clock, Dices, Play } from "lucide-react";
import { ThemeProvider } from "@/components/ghad/theme";
import { Poster } from "@/components/christmas/movies/Poster";
import { ShareLink } from "@/components/christmas/movies/ShareLink";
import movies from "@/components/christmas/movies/movies.module.css";
import styles from "@/components/christmas/christmas.module.css";
import { readAsk, writeAsk } from "@/domain/christmas/discover";
import {
  FILMS,
  KINDS,
  NIGHT_IN,
  WATCHING,
  filmFor,
  isKind,
  isWatching,
  shelf,
  threeFor,
  type ChristmasFilm,
  type Kind,
  type Watching,
} from "@/domain/christmas/movies";
import {
  featuredFilm,
  posterFor,
  trailerUrl,
} from "@/domain/christmas/posters";
import { availabilityFor } from "@/domain/christmas/streaming/service";
import {
  streamsTonight,
  usable,
  type Availability,
} from "@/domain/christmas/streaming/model";
import { TMDB_ATTRIBUTION } from "@/domain/christmas/streaming/tmdb";
import { WhereCompact, WhereFull } from "@/components/christmas/movies/Where";

export const metadata: Metadata = {
  title: "Christmas movies — Go Have a Christmas",
  description:
    "Family films, comedies, romance, classics and animated Christmas movies, and three picks for tonight's movie night.",
};

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

/**
 * **Christmas movies** (owner brief M1064) — a cozy night in, chosen fast.
 *
 * Movie Night asks who is watching and, if anybody cares, what kind; it
 * offers three films, three more on request, and a film once chosen becomes
 * tonight's plan with a few ideas around it. Every choice is in the address,
 * so the plan is shared as a link and reopened from it — no account.
 *
 * Below it, the shelves the brief names. Every film says where it can be
 * watched **in Canada**, in the words it is allowed (included with a
 * subscription, free with ads, rent, buy), with the date it was checked and
 * "not confirmed" when it was not (`streaming/`). A night out goes to the
 * planner, which finds a real cinema through Atlas and says showtimes are
 * the cinema's own.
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
  const round = Math.max(0, Math.min(99, Number(one(params.r)) || 0));
  const now = new Date();
  const raw = await availabilityFor(FILMS);
  const avail = (f: ChristmasFilm): Availability =>
    usable(raw.get(f.id), f.id, now);
  const streaming = FILMS.filter((f) => streamsTonight(avail(f)));
  const wantStream = one(params.stream) === "1";
  // "Only what I can stream" needs something confirmed to filter by.
  const stream = wantStream && streaming.length > 0;
  const chosen = filmFor(one(params.film));
  const href = (q: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams(place);
    if (stream) u.set("stream", "1");
    for (const [k, v] of Object.entries(q))
      if (v !== undefined && v !== "") u.set(k, String(v));
    if (q.stream === "") u.delete("stream");
    const s = u.toString();
    return `/christmas/movies${s ? `?${s}` : ""}#movie-night`;
  };
  const three = who
    ? threeFor(
        who,
        kind,
        round,
        stream ? new Set(streaming.map((f) => f.id)) : undefined,
      )
    : null;
  const nightOut = `/christmas/itinerary?${new URLSearchParams({
    say: "dinner and a movie",
    ...(at ? { at } : {}),
  }).toString()}`;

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
              Christmas movies
            </h1>
            <p className="mt-2 max-w-xl text-base text-white/90">
              Blankets, cocoa and the right film. Tell us who&apos;s watching
              and we&apos;ll pick three.
            </p>
          </div>
          <div className={movies.snowfall} aria-hidden />
          {(() => {
            const film = featuredFilm(FILMS, now);
            return (
              <Featured
                film={film}
                a={avail(film)}
                now={now}
                href={href}
                who={who}
              />
            );
          })()}
          <div className={styles.lights} aria-hidden />
        </header>

        <div className="mx-auto max-w-5xl space-y-10 overflow-x-clip px-4 pt-6 sm:px-6">
          <section
            id="movie-night"
            className="scroll-mt-20 rounded-[26px] bg-white p-5 ring-1 ring-black/5 sm:p-6"
            data-testid="movie-night"
          >
            {chosen ? (
              <Tonight
                film={chosen}
                a={avail(chosen)}
                now={now}
                again={href({ who, kind, r: round })}
                nightOut={nightOut}
              />
            ) : (
              <>
                <h2 className="ghad-display flex items-center gap-2 text-2xl font-extrabold">
                  <Clapperboard
                    className="h-6 w-6 text-[#b3242f]"
                    aria-hidden
                  />
                  Movie night
                </h2>
                <p className="mt-1 text-base font-semibold">
                  Who&apos;s watching?
                </p>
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
                    We can&apos;t confirm what&apos;s streaming in Canada right
                    now, so these picks aren&apos;t filtered by service.
                  </p>
                )}
                {three && (
                  <div className="mt-5" data-testid="three">
                    {three.films.length === 0 ? (
                      <p className="text-base">
                        Nothing on our list is that kind for this crowd — try
                        Any.
                      </p>
                    ) : (
                      <ul className={movies.shelf}>
                        {three.films.map((f) => (
                          <li key={f.id}>
                            <FilmCard
                              film={f}
                              a={avail(f)}
                              now={now}
                              choose={href({ who, kind, r: round, film: f.id })}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                    {three.of > 3 && (
                      <Link
                        href={href({ who, kind, r: round + 1 })}
                        className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
                        data-testid="three-more"
                      >
                        <Dices className="h-5 w-5" aria-hidden />
                        Three more
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </section>

          {streaming.length > 0 && (
            <section
              aria-labelledby="shelf-streaming"
              data-testid="shelf-streaming"
              className="scroll-mt-16"
            >
              <h2
                id="shelf-streaming"
                className="ghad-display text-2xl leading-tight font-extrabold"
              >
                <span aria-hidden>📺</span> Streaming in Canada now
              </h2>
              <p className="text-base text-[var(--gh-ink-soft)]">
                On a subscription or free right now, as of the last check.
              </p>
              <ul className={`${movies.shelf} mt-3`}>
                {streaming.slice(0, 10).map((f) => (
                  <li key={f.id}>
                    <FilmCard
                      film={f}
                      a={avail(f)}
                      now={now}
                      choose={href({ who: who ?? "grownups", film: f.id })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <nav
            aria-label="Kinds of Christmas film"
            className={`${movies.chips} sticky top-0 z-10 -mt-4 bg-[#fbf6ec]/95 backdrop-blur`}
            data-testid="kind-nav"
          >
            {KINDS.map((k) => (
              <a
                key={k.id}
                href={`#shelf-${k.id}`}
                className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/10 hover:ring-black/30"
                data-testid={`jump-${k.id}`}
              >
                <span aria-hidden className="mr-1.5">
                  {k.emoji}
                </span>
                {k.label.replace(" movies", "")}
              </a>
            ))}
          </nav>

          {KINDS.map((k) => (
            <section
              key={k.id}
              aria-labelledby={`shelf-${k.id}`}
              data-testid={`shelf-${k.id}`}
              className="scroll-mt-16"
            >
              <h2
                id={`shelf-${k.id}`}
                className="ghad-display text-2xl leading-tight font-extrabold"
              >
                <span aria-hidden>{k.emoji}</span> {k.label}
              </h2>
              <p className="text-base text-[var(--gh-ink-soft)]">{k.line}</p>
              <ul className={`${movies.shelf} mt-3`}>
                {shelf(k.id).map((f) => (
                  <li key={f.id}>
                    <FilmCard
                      film={f}
                      a={avail(f)}
                      now={now}
                      choose={href({ who: who ?? "grownups", film: f.id })}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <p
            className="max-w-3xl text-sm text-[var(--gh-ink-soft)]"
            data-testid="no-streaming"
          >
            Where to watch: Canadian availability only, with the date we last
            checked. Services change what they carry every season, so a film we
            couldn&apos;t check says &ldquo;not confirmed&rdquo; and we
            won&apos;t guess. Subscription means a plan you already pay for;
            rent and buy cost extra. {TMDB_ATTRIBUTION} You can also borrow a
            film from the library, or{" "}
            <Link
              href={nightOut}
              className="font-semibold underline underline-offset-4"
            >
              make it a night out at the cinema
            </Link>
            . Ratings are the US MPA&apos;s where it rated the film (NR: made
            for television, or not rated); runtimes are about. Posters of{" "}
            {FILMS.filter((f) => posterFor(f.id))
              .map((f) => f.title)
              .join(", ")}{" "}
            are public domain, from Wikimedia Commons; other films wear designed
            key art until a poster can be licensed.
          </p>
        </div>
      </main>
    </ThemeProvider>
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

function Rating({ film }: { readonly film: ChristmasFilm }) {
  return (
    <span
      className="inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-extrabold ring-1 ring-current/40"
      title={
        film.certification
          ? `Rated ${film.certification.code} by the MPA`
          : "Not rated by the MPA (made for television, or unrated)"
      }
      data-testid="rating"
    >
      {film.certification ? film.certification.code : "NR"}
    </span>
  );
}

function Meta({ film }: { readonly film: ChristmasFilm }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--gh-ink-soft)]">
      <span>{film.year}</span>
      <span aria-hidden>·</span>
      <span className="inline-flex items-center gap-1">
        <Clock className="h-3.5 w-3.5" aria-hidden />
        about {film.runtimeMinutes} min
      </span>
      <Rating film={film} />
    </p>
  );
}

function Trailer({ film }: { readonly film: ChristmasFilm }) {
  return (
    <a
      href={trailerUrl(film)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
      data-testid="trailer"
    >
      <Play className="h-4 w-4" aria-hidden />
      {film.trailerId ? "Trailer" : "Find the trailer"}
    </a>
  );
}

function FilmCard({
  film,
  a,
  now,
  choose,
}: {
  readonly film: ChristmasFilm;
  readonly a: Availability;
  readonly now: Date;
  readonly choose: string;
}) {
  return (
    <article className={movies.card} data-testid="film" data-film={film.id}>
      <Link
        href={choose}
        aria-label={`Watch ${film.title} tonight`}
        tabIndex={-1}
      >
        <Poster film={film} />
      </Link>
      <h3 className="mt-2.5 text-base leading-tight font-extrabold">
        {film.title}
      </h3>
      <Meta film={film} />
      <p className={`${movies.clamp} mt-1.5 flex-1 text-sm`}>{film.line}</p>
      <Link
        href={choose}
        className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-[#b3242f] px-4 text-sm font-bold text-white hover:brightness-110"
        data-testid="choose-film"
      >
        Watch tonight
      </Link>
      <WhereCompact film={film} a={a} now={now} />
      <div className="flex flex-wrap gap-x-3">
        <Trailer film={film} />
      </div>
    </article>
  );
}

/** Today's film, large, at the top: the one to put on if you can't choose. */
function Featured({
  film,
  a,
  now,
  href,
  who,
}: {
  readonly film: ChristmasFilm;
  readonly a: Availability;
  readonly now: Date;
  readonly href: (q: Record<string, string | number | undefined>) => string;
  readonly who: Watching | undefined;
}) {
  return (
    <section
      aria-label="Featured Christmas movie"
      className="mx-auto max-w-5xl px-4 pb-8 sm:px-6"
      data-testid="featured"
      data-film={film.id}
    >
      <p className="mb-3 text-xs font-bold tracking-[0.18em] text-[#ffd98a] uppercase">
        Tonight&apos;s feature
      </p>
      <div className="flex gap-4 sm:gap-8">
        <div className="w-[8.5rem] shrink-0 sm:w-56">
          <Poster film={film} priority />
        </div>
        <div className="min-w-0 flex-1 self-center text-white">
          <h2 className="ghad-display text-[1.7rem] leading-[1] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl">
            {film.title}
          </h2>
          <div className="mt-2 text-white/85 [&_p]:text-white/85">
            <Meta film={film} />
          </div>
          <p className="mt-2 hidden max-w-lg text-base text-white/90 sm:block">
            {film.line}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              href={href({ who: who ?? "family", film: film.id })}
              className="inline-flex min-h-12 items-center rounded-full bg-[#ffd98a] px-5 font-bold text-[#082319] hover:brightness-105"
              data-testid="choose-featured"
            >
              Watch tonight
            </Link>
            <span className="[&_a]:text-white">
              <Trailer film={film} />
            </span>
          </div>
        </div>
      </div>
      <p className="mt-3 text-base text-white/90 sm:hidden">{film.line}</p>
      <div className="mt-1 text-white [&_a]:text-white">
        <WhereCompact film={film} a={a} now={now} />
      </div>
    </section>
  );
}

function Tonight({
  film,
  a,
  now,
  again,
  nightOut,
}: {
  readonly film: ChristmasFilm;
  readonly a: Availability;
  readonly now: Date;
  readonly again: string;
  readonly nightOut: string;
}) {
  return (
    <div data-testid="tonight" data-film={film.id}>
      <p className="text-xs font-bold tracking-[0.16em] text-[#b3242f] uppercase">
        Tonight&apos;s movie night
      </p>
      <div className="mt-2 flex gap-4 sm:gap-6">
        <div className="w-28 shrink-0 sm:w-44">
          <Poster film={film} priority />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="ghad-display text-3xl leading-tight font-extrabold text-balance">
            {film.title}
          </h2>
          <Meta film={film} />
          <p className="mt-2 text-base">{film.line}</p>
          <div className="mt-2 flex flex-wrap gap-x-4">
            <Trailer film={film} />
          </div>
        </div>
      </div>
      <WhereFull film={film} a={a} now={now} />
      <h3 className="mt-4 font-extrabold">Around it — ideas, not listings</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-base">
        {NIGHT_IN.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <ShareLink
          title={`Movie night: ${film.title}`}
          text={`Movie night tonight — ${film.title} (${film.year}). You in?`}
          testId="share-movie-night"
        />
        <Link
          href={again}
          className="inline-flex min-h-12 items-center rounded-full px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
          data-testid="pick-another"
        >
          Pick another
        </Link>
        <Link
          href={nightOut}
          className="inline-flex min-h-12 items-center px-2 font-semibold underline underline-offset-4"
        >
          Make it a night out instead
        </Link>
      </div>
    </div>
  );
}
