"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  MapPin,
  Navigation,
  Clock,
  UtensilsCrossed,
} from "lucide-react";
import { CardPhoto } from "./CardPhoto";
import { DiscoveryRow, CARD_GRID } from "./DiscoveryRow";
import { useKept, usePicks } from "./Picks";
import { eventHref } from "@/domain/christmas/eventPage";
import { directionsOf } from "@/domain/christmas/discover";
import type { Dining } from "@/domain/christmas/nearby";
import { distinctWhere, tidyWhere } from "@/domain/christmas/tidy";
import { whereLine } from "@/domain/discovery/compose";
import { cn } from "@/lib/utils";

const km = (n: number) => `≈ ${n < 10 ? n.toFixed(1) : Math.round(n)} km`;

/**
 * **A restaurant, as one of Christmas's cards** (M1179): the same shape as
 * an event's — a 16:9 picture frame, the name, what Atlas says about its
 * hours, where — with Save, Directions and View details on one line. Only
 * Atlas's own words are on it; no cuisine, price or rating is made up.
 */
export function DiningCard({ dining }: { readonly dining: Dining }) {
  const e = dining.experience;
  const { saving, toggleKeep } = usePicks();
  const kept = useKept(e.id);
  const href = eventHref(e.id);
  const directions = directionsOf(e);
  const where = distinctWhere(tidyWhere(whereLine(e) ?? ""));
  const action =
    "relative z-10 inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors";
  return (
    <article
      className="group relative flex flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_6px_22px_rgba(8,35,25,0.08)] ring-1 ring-black/5 transition-shadow hover:shadow-[0_10px_30px_rgba(8,35,25,0.14)]"
      data-testid="dining-card"
      data-find={e.id}
    >
      <CardPhoto
        experience={e}
        className="aspect-[16/9] w-full"
        reserve
        showLabel
      />
      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-[#b3242f]">
          <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden /> Dinner
        </p>
        <h3 className="ghad-display text-xl leading-tight font-extrabold tracking-tight text-balance">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            data-testid="dining-title"
          >
            {e.title}
          </Link>
        </h3>
        <ul className="space-y-1 text-sm text-[var(--gh-ink-soft)]">
          <li className="flex gap-2" data-testid="dining-hours">
            <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{dining.hours}</span>
          </li>
          <li className="flex gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{[where, km(dining.km)].filter(Boolean).join(" · ")}</span>
          </li>
        </ul>
        <div className="mt-auto flex items-center gap-0.5 pt-1.5">
          <button
            type="button"
            onClick={() => void toggleKeep(e.id, { title: e.title, href })}
            disabled={saving.has(e.id)}
            aria-pressed={kept}
            aria-label={
              kept
                ? `Saved: ${e.title}. Tap to remove`
                : `Save ${e.title} to My Christmas List`
            }
            className={cn(
              action,
              "border-2 px-2.5 disabled:opacity-60",
              kept
                ? "border-[#0f3b2b] bg-[#0f3b2b] text-white"
                : "border-black/10 bg-white hover:border-black/30",
            )}
            data-testid="save-dining"
          >
            {kept ? (
              <BookmarkCheck className="h-4 w-4" aria-hidden />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden />
            )}
            {kept ? "Saved" : "Save"}
          </button>
          {directions && (
            <a
              href={directions}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                action,
                "px-1.5 text-[#0f3b2b] underline-offset-4 hover:underline",
              )}
              data-testid="dining-directions"
            >
              <Navigation className="h-4 w-4" aria-hidden />
              Directions
            </a>
          )}
          <Link
            href={href}
            className={cn(
              action,
              "ml-auto px-1 text-[#8e1d26] underline-offset-4 hover:underline",
            )}
            data-testid="dining-details"
          >
            View details
            <ArrowRight
              className="hidden h-4 w-4 min-[400px]:block"
              aria-hidden
            />
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * **Make an evening of it** — dinner near the day's plans, as the standard
 * row, with "View all restaurants" opening every one as a grid.
 */
export function DiningRow({
  stops,
  heading,
  kicker = "Make an evening of it",
  line,
  allHref,
  total,
}: {
  readonly stops: readonly Dining[];
  readonly heading: string;
  readonly kicker?: string;
  readonly line: string;
  readonly allHref: string;
  readonly total: number;
}) {
  return (
    <div data-testid="shelf-evening" className="scroll-mt-24">
      <DiscoveryRow
        id="evening"
        kicker={kicker}
        title={heading}
        line={line}
        viewAll={{ href: allHref, label: `View all ${total} restaurants` }}
      >
        {stops.map((d) => (
          <DiningCard key={d.experience.id} dining={d} />
        ))}
      </DiscoveryRow>
    </div>
  );
}

/** Every restaurant, as the standard grid. */
export function DiningGrid({ stops }: { readonly stops: readonly Dining[] }) {
  return (
    <div className={CARD_GRID} data-testid="dining-grid">
      {stops.map((d) => (
        <DiningCard key={d.experience.id} dining={d} />
      ))}
    </div>
  );
}
