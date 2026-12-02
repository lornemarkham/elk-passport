import Link from "next/link";
import { Clock, Star } from "lucide-react";
import type { CSSProperties } from "react";
import type { ChristmasFilm } from "@/domain/christmas/movies";
import { ageLine, factsFor, trailerThumb } from "@/domain/christmas/movieFacts";
import { artFor, posterFor } from "@/domain/christmas/posters";
import type { Availability } from "@/domain/christmas/streaming/model";
import { Still } from "./Still";
import { WhereCompact } from "./Where";
import s from "./movies.module.css";

export const filmHref = (id: string, place = "") =>
  `/christmas/movies/${id}${place ? `?${place}` : ""}`;

/**
 * **A film's picture, 16:9, and never a blank box.** In order: YouTube's own
 * still for its trailer (the same picture October's cards wear), a
 * public-domain poster, or designed key art that carries the title. Every
 * one is something Passport may show.
 */
export function FilmStill({
  film,
  eager = false,
  className = "",
}: {
  readonly film: ChristmasFilm;
  readonly eager?: boolean;
  readonly className?: string;
}) {
  const { trailerId } = factsFor(film);
  const poster = posterFor(film.id);
  const art = artFor(film);
  const kind = trailerId ? "trailer" : poster ? "poster" : "art";
  const keyArt = (
    <div
      className={s.stillArt}
      role="img"
      aria-label={`${film.title} (${film.year})`}
      style={
        {
          "--art-top": art.top,
          "--art-bottom": art.bottom,
          "--art-ink": art.ink,
        } as CSSProperties
      }
    >
      <Star
        fill="#ffd98a"
        color="#ffd98a"
        className={s.stillStar}
        aria-hidden
      />
      <span>{film.title}</span>
    </div>
  );
  const ownPoster = poster ? (
    // eslint-disable-next-line @next/next/no-img-element -- 480px static file
    <img
      src={poster.src}
      alt={`${film.title} (${film.year}) poster`}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={s.stillPoster}
    />
  ) : (
    keyArt
  );
  return (
    <div
      className={`${s.still} ${className}`}
      data-testid="film-still"
      data-still={kind}
    >
      {trailerId ? (
        // The still comes from a host Passport does not control; when it
        // fails, the next picture in the order takes over (M1359: six film
        // cards on production kept a broken frame while the Poster fell back).
        <Still
          src={trailerThumb(trailerId)}
          alt={`${film.title} (${film.year})`}
          priority={eager}
          width={480}
          height={360}
          fallback={ownPoster}
        />
      ) : (
        ownPoster
      )}
    </div>
  );
}

export function Rating({ film }: { readonly film: ChristmasFilm }) {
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

export function Meta({ film }: { readonly film: ChristmasFilm }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm opacity-85">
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

/** One film on a shelf: the picture, the facts, and the way into its page. */
export function FilmCard({
  film,
  a,
  now,
  place,
}: {
  readonly film: ChristmasFilm;
  readonly a: Availability;
  readonly now: Date;
  readonly place?: string;
}) {
  const f = factsFor(film);
  return (
    <article
      className={s.card}
      data-testid="film"
      data-film={film.id}
      data-has-trailer={Boolean(f.trailerId)}
    >
      <Link
        href={filmHref(film.id, place)}
        className="block"
        data-testid="film-link"
        aria-label={`${film.title} — details, trailer and where to watch`}
      >
        <FilmStill film={film} />
      </Link>
      <h3 className="mt-2.5 text-lg leading-tight font-extrabold">
        <Link href={filmHref(film.id, place)} className="hover:underline">
          {film.title}
        </Link>
      </h3>
      <Meta film={film} />
      <p className="mt-1 text-xs font-semibold text-[#b3242f]">
        {ageLine(film)}
        {f.moods.length > 0 ? ` · ${f.moods.slice(0, 2).join(" · ")}` : ""}
      </p>
      <p className={`${s.clamp} mt-1.5 flex-1 text-sm`}>{film.line}</p>
      <WhereCompact a={a} now={now} />
      <Link
        href={filmHref(film.id, place)}
        className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-[#b3242f] px-4 text-sm font-bold text-white hover:brightness-110"
        data-testid="open-film"
      >
        Trailer &amp; where to watch
      </Link>
    </article>
  );
}
