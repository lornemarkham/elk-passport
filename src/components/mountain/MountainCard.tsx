"use client";

import Link from "next/link";
import { useState } from "react";
import { TYPE_EMOJI, TYPE_LABEL, type Stop } from "@/domain/silverstar/stops";
import { seriesTitle } from "@/domain/silverstar/front";
import { cardWhen } from "@/domain/mountain/home";
import { StopActions } from "@/components/silverstar/front/StopActions";

/** A soft tint per kind, for a card with no photograph of its own. */
const TINT: Partial<Record<Stop["type"], string>> = {
  dining: "bg-[#f6e6da]",
  drinks: "bg-[#f3e2cc]",
  music: "bg-[#ebe3f3]",
  art: "bg-[#f1e2ef]",
  skiing: "bg-[#e1ecf5]",
  tubing: "bg-[#ddeff0]",
  skating: "bg-[#e0e8f4]",
  snowshoe: "bg-[#e1efe6]",
  spa: "bg-[#f2e6dd]",
  event: "bg-[#f4e1e5]",
  mountain: "bg-[#e4eaf0]",
};

export interface CardContext {
  readonly today: string;
  /** The day the page is showing, for "+ My day" (M1983). */
  readonly day?: string;
  /** The mountain's name, for sharing. */
  readonly mountain: string;
  /** Whether "+ My day" (the village guide's day) exists for this mountain. */
  readonly dayPlan: boolean;
  /** Pictures Atlas put on many records: shown as the plain frame instead. */
  readonly shared: readonly string[];
  /** What Atlas states about a venue's hours on the chosen day, by stop id. */
  readonly hours?: Readonly<Record<string, string>>;
}

/**
 * **One card, one size, every section** (M1965). A 4:3 frame with Atlas's
 * own photograph of the thing — or a plain tinted frame with its kind's mark,
 * never a borrowed or stock picture (§12, 2026-11-13) — then the kind, one
 * short line of when and where, the name, two lines of Atlas's words and the
 * shared actions. Hours live on the thing's own page, not on the picture.
 */
export function MountainCard({
  stop,
  more = 0,
  ctx,
  fill = false,
}: {
  readonly stop: Stop;
  readonly more?: number;
  readonly ctx: CardContext;
  /** In a grid: take the cell's width instead of a swipe row's fixed one. */
  readonly fill?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const pic =
    stop.picture && !broken && !ctx.shared.includes(stop.picture.src)
      ? stop.picture
      : undefined;
  const title = more > 0 ? seriesTitle(stop.title) : stop.title;
  return (
    <article
      data-testid="poster-card"
      data-type={stop.type}
      className={`group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(27,23,18,0.06),0_8px_24px_-12px_rgba(27,23,18,0.18)] ring-1 ring-black/[0.07] transition hover:-translate-y-0.5 hover:ring-black/25 ${
        fill
          ? "w-full"
          : "w-[78vw] max-w-[340px] shrink-0 snap-start sm:w-[300px] lg:w-full lg:max-w-none"
      }`}
    >
      <Link
        href={`/passport/${stop.id}`}
        className={`relative block overflow-hidden ${pic ? "aspect-[16/10] sm:aspect-[4/3]" : "h-20"}`}
        tabIndex={-1}
        aria-hidden="true"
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
            className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <span
            aria-hidden="true"
            className={`absolute inset-0 flex items-center justify-center ${TINT[stop.type] ?? "bg-[#ece7df]"} text-4xl`}
            data-testid="card-no-photo"
          >
            {TYPE_EMOJI[stop.type]}
          </span>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#1b1712] uppercase shadow-sm">
          {TYPE_LABEL[stop.type]}
        </span>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p
          className="line-clamp-1 text-[13px] font-bold text-[var(--mt-accent)]"
          data-testid="card-when"
        >
          {cardWhen(stop, ctx.today)}
          {more > 0 ? ` · +${more} more date${more === 1 ? "" : "s"}` : ""}
        </p>
        <h3 className="line-clamp-2 text-lg leading-snug font-extrabold text-[#1b1712]">
          <Link
            href={`/passport/${stop.id}`}
            className="after:absolute after:inset-0 after:content-[''] hover:underline"
          >
            {title}
          </Link>
        </h3>
        {ctx.hours?.[stop.id] && (
          <p
            className="text-[13px] font-semibold text-[#1b1712]/80"
            data-testid="card-hours"
          >
            {ctx.hours[stop.id]}
          </p>
        )}
        {stop.description ? (
          <p className="line-clamp-2 text-sm text-[#1b1712]/70">
            {stop.description}
          </p>
        ) : null}
        <div className="relative z-10 mt-auto pt-2">
          <StopActions
            stop={stop}
            today={ctx.today}
            day={ctx.day}
            tone="light"
            mountain={ctx.mountain}
            dayPlan={ctx.dayPlan}
          />
        </div>
      </div>
    </article>
  );
}
