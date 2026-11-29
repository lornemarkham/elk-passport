import { Star } from "lucide-react";
import type { CSSProperties } from "react";
import type { ChristmasFilm } from "@/domain/christmas/movies";
import { artFor, posterFor } from "@/domain/christmas/posters";
import styles from "./movies.module.css";

/**
 * A film's poster, always 2:3. A real (public-domain) poster where Passport
 * has one; otherwise designed key art that carries the title and year, so a
 * card never shows a blank box or an unrelated stock photo.
 */
export function Poster({
  film,
  priority = false,
}: {
  readonly film: ChristmasFilm;
  readonly priority?: boolean;
}) {
  const poster = posterFor(film.id);
  const art = artFor(film);
  return (
    <div className={styles.posterWrap}>
      <div
        className={styles.poster}
        data-testid="poster"
        data-poster={poster ? "real" : "art"}
      >
        {poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- 480px static files, already sized
          <img
            src={poster.src}
            alt={`${film.title} (${film.year}) poster`}
            width={480}
            height={720}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
          />
        ) : (
          <div
            className={styles.art}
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
              className={styles.star}
              fill="#ffd98a"
              color="#ffd98a"
              aria-hidden
            />
            <span className={styles.title}>{film.title}</span>
            <span className={styles.year}>{film.year}</span>
          </div>
        )}
      </div>
    </div>
  );
}
