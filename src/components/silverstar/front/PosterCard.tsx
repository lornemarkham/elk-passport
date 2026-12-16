"use client";

import Link from "next/link";
import { useState } from "react";
import { TYPE_EMOJI, TYPE_LABEL, type Stop } from "@/domain/silverstar/stops";
import { seriesTitle } from "@/domain/silverstar/front";
import { whenLine } from "../StopCard";
import { StopActions } from "./StopActions";

/** A gradient per kind of thing, for a card Atlas holds no photograph for. */
const PANEL: Partial<Record<Stop["type"], string>> = {
  dining: "from-[#5a2a17] to-[#1b0f0b]",
  drinks: "from-[#6b3a12] to-[#1d1008]",
  music: "from-[#3b1d5c] to-[#120a1f]",
  art: "from-[#4c2050] to-[#150a18]",
  skiing: "from-[#18436b] to-[#07121f]",
  tubing: "from-[#1c5a6b] to-[#07161c]",
  skating: "from-[#244e7a] to-[#081424]",
  snowshoe: "from-[#1f4d3a] to-[#07140f]",
  spa: "from-[#5a3b2b] to-[#140c08]",
  event: "from-[#5c2a3c] to-[#170a10]",
};

/**
 * **A photographic card for one SilverStar stop.** Atlas's own picture fills
 * it; with none, a plain coloured panel and the kind's mark — never a
 * borrowed photograph (§12, 2026-11-13). The title opens the stop's subject
 * page (`/passport/<id>`, M1440); the actions are the shared ones.
 */
export function PosterCard({
  stop,
  today,
  more = 0,
  wide = false,
}: {
  readonly stop: Stop;
  readonly today: string;
  /** Later dates of the same series. */
  readonly more?: number;
  readonly wide?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const pic = stop.picture && !broken ? stop.picture : undefined;
  // A venue with no stated hours is simply there: the card says where, and
  // its details say what Atlas doesn't (hours included).
  const when =
    stop.when.day || stop.when.hours?.length
      ? whenLine(stop)
      : /silver\s*star/i.test(stop.locality ?? "") || stop.km <= 1.5
        ? "In the village"
        : `${stop.km} km from the village`;
  const title = more > 0 ? seriesTitle(stop.title) : stop.title;
  return (
    <article
      data-testid="poster-card"
      data-type={stop.type}
      className={`group relative flex shrink-0 snap-start flex-col overflow-hidden rounded-[26px] border border-white/10 bg-[#0b1726] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.8)] ${
        wide
          ? "w-[86vw] max-w-[560px] sm:w-[520px]"
          : "w-[78vw] max-w-[340px] sm:w-[300px]"
      } lg:w-full lg:max-w-none`}
    >
      <Link
        href={`/passport/${stop.id}`}
        className="relative block aspect-[4/3] overflow-hidden"
        data-testid="poster-details"
      >
        {pic ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={pic.src}
            alt={pic.alt || stop.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.04] motion-reduce:transition-none"
          />
        ) : (
          <span
            aria-hidden="true"
            className={`absolute inset-0 flex items-center justify-center bg-gradient-to-br ${
              PANEL[stop.type] ?? "from-[#203a57] to-[#0a1522]"
            } text-6xl`}
          >
            {TYPE_EMOJI[stop.type]}
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07121f] via-[#07121f]/30 to-transparent"
        />
        <span className="absolute top-3 left-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase backdrop-blur">
          {TYPE_EMOJI[stop.type]} {TYPE_LABEL[stop.type]}
        </span>
        <span className="absolute right-4 bottom-3 left-4">
          <span className="block text-[13px] font-bold text-[var(--sn-glow)]">
            {when}
            {more > 0 ? ` · +${more} more date${more === 1 ? "" : "s"}` : ""}
          </span>
          <span className="mt-0.5 block text-xl leading-tight font-black text-white">
            {title}
          </span>
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4 pt-3">
        {stop.description && (
          <p className="line-clamp-2 text-sm text-[var(--sn-ice)]/80">
            {stop.description}
          </p>
        )}
        <div className="mt-auto">
          <StopActions stop={stop} today={today} />
        </div>
      </div>
    </article>
  );
}
