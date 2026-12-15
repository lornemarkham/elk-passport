import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  pagePath,
  upcomingCourses,
  type FeaturedExperience,
} from "@/domain/featured/offbeaten";

/** Drawn, not stock: a ridge and a slope. Replaced by real footage once approved. */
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
 * the Off the Beaten Path front. Pure markup; light or dark.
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
  return (
    <Link
      href={pagePath(f)}
      data-testid="otbp-card"
      className={`group block overflow-hidden rounded-2xl ${dark ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-white text-[#111] ring-1 ring-black/10"}`}
    >
      <RidgeArt className="h-32 w-full" />
      <div className="space-y-2 p-4">
        <p
          className={`text-[11px] font-bold tracking-[0.16em] uppercase ${dark ? "text-white/70" : "text-black/60"}`}
        >
          Off the beaten path · {f.place}
        </p>
        <h3 className="text-xl font-extrabold">
          Learn the mountain with {f.person.name.split(" ")[0]}
        </h3>
        <p className={dark ? "text-white/80" : "text-black/70"}>
          {f.name}: {f.tagline}
        </p>
        {next && (
          <p className="text-sm font-semibold">
            Next: {next.title} · {fmtDay(next.start)} · {next.where}
          </p>
        )}
        <span className="inline-flex items-center gap-1 font-bold">
          Meet {f.person.name.split(" ")[0]}{" "}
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
