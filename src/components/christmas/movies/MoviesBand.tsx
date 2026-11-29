import Link from "next/link";
import { ArrowRight, Clapperboard } from "lucide-react";
import { Poster } from "./Poster";
import { filmFor, type ChristmasFilm } from "@/domain/christmas/movies";
import { writeAsk } from "@/domain/christmas/discover";

/** The front-of-house films: four real classic posters and a new release. */
const FRONT = [
  "wonderful-life",
  "white-christmas",
  "miracle-on-34th-street",
  "holiday-inn",
  "that-christmas",
];

/**
 * **Christmas movies, in plain sight on the main page.** A row of posters, a
 * line saying what the page does (trailers, picks, where to watch in Canada)
 * and one big way in. It is not a filtered result — a film is not "near"
 * anywhere — so the place, days and categories above do not hide it.
 */
export function MoviesBand({ at }: { readonly at?: string | undefined }) {
  const films = FRONT.map(filmFor).filter((f): f is ChristmasFilm => !!f);
  const place = writeAsk(at ? { at } : {});
  const q = place ? `?${place}` : "";
  return (
    <section
      aria-labelledby="movies-band-title"
      data-testid="movies-band"
      className="overflow-hidden rounded-[26px] bg-[#082319] p-4 text-white shadow-[0_10px_30px_rgba(8,35,25,0.25)] sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="lg:max-w-sm">
          <p className="inline-flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-[#ffd98a] uppercase">
            <Clapperboard className="h-4 w-4" aria-hidden /> Movie night
          </p>
          <h2
            id="movies-band-title"
            className="ghad-display mt-1 text-3xl leading-tight font-extrabold"
          >
            Christmas movies
          </h2>
          <p className="mt-2 text-white/85">
            Classics, family films, romance, comedies and new releases — with
            trailers, three picks for tonight, and where to watch in Canada.
          </p>
          <Link
            href={`/christmas/movies${q}`}
            className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ffd98a] px-6 font-bold text-[#082319] hover:brightness-105"
            data-testid="movies-band-link"
          >
            Pick a Christmas movie{" "}
            <ArrowRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
        <Link
          href={`/christmas/movies${q}`}
          aria-label="Open Christmas movies"
          tabIndex={-1}
          className="grid flex-1 grid-cols-5 gap-2 sm:gap-3"
        >
          {films.map((f) => (
            <Poster key={f.id} film={f} />
          ))}
        </Link>
      </div>
    </section>
  );
}
