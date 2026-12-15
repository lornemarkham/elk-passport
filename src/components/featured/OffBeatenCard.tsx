import Link from "next/link";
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
}: {
  featured: FeaturedExperience;
  today: string;
  tone?: "light" | "dark";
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
      className={`group flex h-full flex-col overflow-hidden rounded-2xl ${dark ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-white text-[#111] shadow-sm ring-1 ring-black/10"}`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0b1d33]">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaUrl(f, photo.large ?? photo.file)}
            alt={photo.alt}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover object-[55%_30%] transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <RidgeArt className="absolute inset-0 h-full w-full" />
        )}
        <span className="absolute top-3 left-3 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold tracking-[0.14em] text-white uppercase backdrop-blur">
          Off the beaten path
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <p
          className={`truncate text-[11px] font-bold tracking-[0.14em] uppercase ${muted}`}
        >
          {f.name} · {f.place}
        </p>
        <h3 className="ghad-display text-xl leading-tight font-extrabold tracking-[-0.02em] sm:text-2xl">
          Learn the mountain with {first}
        </h3>
        <p className={`text-[15px] leading-snug ${muted}`}>{f.tagline}</p>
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
