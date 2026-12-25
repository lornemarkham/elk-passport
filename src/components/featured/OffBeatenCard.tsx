import Link from "next/link";
import { SafeImg } from "@/components/media/SafeImg";
import { ArrowRight } from "lucide-react";
import {
  mediaUrl,
  pagePath,
  publishedMedia,
  upcomingCourses,
  type FeaturedExperience,
} from "@/domain/featured/offbeaten";

/** Fallback only, drawn not stock: used when no real photo has been approved. */
export function RidgeArt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="rg-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1d33" />
          <stop offset="0.7" stopColor="#35618a" />
          <stop offset="1" stopColor="#f2b88a" />
        </linearGradient>
      </defs>
      <rect width="400" height="200" fill="url(#rg-sky)" />
      <path
        d="M0 140 L70 70 L110 105 L175 40 L240 112 L295 74 L400 138 L400 200 L0 200Z"
        fill="#e9f1f8"
      />
      <path
        d="M175 40 L150 82 L180 70 L205 96 L240 112 L175 40Z"
        fill="#b9cfe3"
      />
      <path
        d="M0 165 C90 140 170 170 260 150 C330 135 370 150 400 145 L400 200 L0 200Z"
        fill="#0b2236"
      />
    </svg>
  );
}

/**
 * One card for a featured experience, for SilverStar, Snow Day, Discover and
 * the Off the Beaten Path front. Pure markup; light or dark. The picture is
 * the person (the first approved photo), never a drawing, unless nothing has
 * been approved yet.
 */
export function OffBeatenCard({
  featured: f,
  today,
  tone = "light",
  wide = false,
}: {
  featured: FeaturedExperience;
  today: string;
  tone?: "light" | "dark";
  /** One featured experience on its own: picture beside the words from md up. */
  wide?: boolean;
}) {
  const next = upcomingCourses(f, today)[0];
  const dark = tone === "dark";
  const first = f.person.name.split(" ")[0];
  const photo = publishedMedia(f).photos[0];
  const muted = dark ? "text-white/75" : "text-black/65";
  return (
    <Link
      href={pagePath(f)}
      data-testid="otbp-card"
      className={`group flex h-full w-full max-w-full min-w-0 flex-col overflow-hidden rounded-2xl ${wide ? "md:flex-row" : ""} ${dark ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-white text-[#111] shadow-sm ring-1 ring-black/10"}`}
    >
      <div
        className={`relative aspect-[16/10] w-full overflow-hidden bg-[#0b1d33] ${wide ? "md:aspect-auto md:min-h-[22rem] md:w-[55%] md:shrink-0" : ""}`}
      >
        {photo ? (
          <SafeImg
            src={mediaUrl(f, photo.large ?? photo.file)}
            alt={photo.alt}
            loading="lazy"
            fallback={<RidgeArt className="absolute inset-0 h-full w-full" />}
            className="absolute inset-0 h-full w-full object-cover object-[55%_30%] transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <RidgeArt className="absolute inset-0 h-full w-full" />
        )}
        <span className="absolute top-3 left-3 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-white uppercase backdrop-blur">
          Off the beaten path
        </span>
      </div>
      <div
        className={`flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-5 ${wide ? "md:justify-center md:gap-3 md:p-10" : ""}`}
      >
        <p
          className={`line-clamp-1 text-[11px] font-bold tracking-[0.14em] break-words uppercase ${muted}`}
        >
          {f.name} · {f.place}
        </p>
        <h3
          className={`ghad-display text-xl leading-tight font-extrabold tracking-[-0.02em] sm:text-2xl ${wide ? "md:text-4xl" : ""}`}
        >
          Learn the mountain with {first}
        </h3>
        <p
          className={`text-[15px] leading-snug ${muted} ${wide ? "md:text-lg" : ""}`}
        >
          {f.tagline}
        </p>
        {next && (
          <p
            className={`mt-1 rounded-xl px-3 py-2 text-sm ${dark ? "bg-white/10" : "bg-black/[0.04]"}`}
          >
            <span className="font-semibold">Next: {next.title}</span>
            <span className={`block ${muted}`}>
              {fmtDay(next.start)} · {next.where}
            </span>
          </p>
        )}
        <span className="mt-auto inline-flex items-center gap-1 pt-2 font-bold">
          Meet {first}{" "}
          <ArrowRight
            className="h-4 w-4 transition group-hover:translate-x-1"
            aria-hidden
          />
        </span>
      </div>
    </Link>
  );
}

export function fmtDay(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * **The Off the Beaten Path section**, one heading and one grid for every
 * place a featured experience is mounted. A single experience is laid out
 * wide, as a deliberate feature, instead of sitting in the first column of a
 * grid built for three; two or more go in a grid.
 */
export function OffBeatenSection({
  items,
  today,
  tone = "light",
  testId,
  className = "",
  heading = true,
  equal = false,
}: {
  /**
   * Always equal cards in the grid, never one wide banner (M1965: a mountain
   * or Snow page shows a featured business as one card among equals).
   */
  equal?: boolean;
  items: readonly FeaturedExperience[];
  today: string;
  tone?: "light" | "dark";
  testId?: string;
  className?: string;
  /** The index page has its own H1; elsewhere the section names itself. */
  heading?: boolean;
}) {
  if (!items.length) return null;
  const dark = tone === "dark";
  const single = items.length === 1 && !equal;
  return (
    <section
      aria-labelledby="otbp-section-h"
      data-testid={testId}
      className={`${className} w-full max-w-full min-w-0`}
    >
      {heading && (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <div>
            <h2
              id="otbp-section-h"
              className="ghad-display text-2xl leading-tight font-extrabold tracking-[-0.02em] sm:text-3xl"
            >
              Off the beaten path
            </h2>
            <p
              className={`mt-1 max-w-xl text-[15px] ${dark ? "text-white/75" : "text-black/65"}`}
            >
              Real people doing real things, worth a trip.
            </p>
          </div>
          <Link
            href="/off-the-beaten-path"
            className="text-sm font-bold underline underline-offset-4"
          >
            See all
          </Link>
        </div>
      )}
      <div
        className={
          single
            ? "min-w-0"
            : "grid min-w-0 gap-4 md:grid-cols-2 lg:grid-cols-3"
        }
      >
        {items.map((f) => (
          <OffBeatenCard
            key={f.slug}
            featured={f}
            today={today}
            tone={tone}
            wide={single}
          />
        ))}
      </div>
    </section>
  );
}
