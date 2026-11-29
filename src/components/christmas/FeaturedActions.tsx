"use client";

import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Navigation,
} from "lucide-react";
import { eventHref } from "@/domain/christmas/eventPage";
import type { FeaturedEvent } from "@/domain/christmas/featured";
import { cn } from "@/lib/utils";
import { useKept, usePicks } from "./Picks";

const maps = (q: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;

/**
 * **The actions on a featured event** (M1179): Save, View event (our own
 * page), Directions, and the organiser's site, labelled as what it is. A
 * featured event is not an Atlas record, so Save keeps it on this device's
 * My Christmas List (the one a family plans from); it is never written to a
 * board under an id Saved cannot hold.
 *
 * `tone` follows the card: "dark" on the green headline and the navy star.
 */
export function FeaturedActions({
  event: e,
  tone = "light",
  className,
  view = true,
}: {
  readonly event: FeaturedEvent;
  readonly tone?: "light" | "dark";
  readonly className?: string;
  /** Off on the event's own page, which is where View event goes. */
  readonly view?: boolean;
}) {
  const { togglePick } = usePicks();
  const kept = useKept(e.id);
  const href = eventHref(e.id);
  const dark = tone === "dark";
  const action =
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap";
  const quiet = dark
    ? "text-white underline underline-offset-4"
    : "text-[#0f3b2b] underline underline-offset-4";
  return (
    <div
      className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}
      data-testid="featured-actions"
    >
      <button
        type="button"
        onClick={() => {
          togglePick(e.id, { title: e.title, href });
          toast(
            kept
              ? "Removed from My Christmas List."
              : "Saved to My Christmas List on this device.",
          );
        }}
        aria-pressed={kept}
        aria-label={
          kept
            ? `Saved: ${e.title}. Tap to remove`
            : `Save ${e.title} to My Christmas List`
        }
        className={cn(
          action,
          "border-2",
          kept
            ? dark
              ? "border-[#ffd98a] bg-[#ffd98a] text-[#071a3d]"
              : "border-[#0f3b2b] bg-[#0f3b2b] text-white"
            : dark
              ? "border-white/40 bg-transparent text-white hover:border-white"
              : "border-black/10 bg-white hover:border-black/30",
        )}
        data-testid="featured-save"
      >
        {kept ? (
          <BookmarkCheck className="h-4 w-4" aria-hidden />
        ) : (
          <Bookmark className="h-4 w-4" aria-hidden />
        )}
        {kept ? "Saved" : "Save"}
      </button>
      {view && (
        <Link
          href={href}
          className={cn(
            action,
            dark ? "bg-[#ffd98a] text-[#071a3d]" : "bg-[#0f3b2b] text-white",
          )}
          data-testid="featured-view"
        >
          View event
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
      <a
        href={maps(e.directionsQuery)}
        target="_blank"
        rel="noreferrer"
        className={cn(action, quiet)}
        data-testid="featured-directions"
      >
        <Navigation className="h-4 w-4" aria-hidden /> Directions
      </a>
      <a
        href={e.source.href}
        target="_blank"
        rel="noreferrer"
        className={cn(action, quiet, "font-normal opacity-90")}
        title={`${e.source.kind === "official" ? "Official website" : "News report"}: ${e.source.label}`}
        data-testid="featured-official"
      >
        {e.source.kind === "official" ? "Official website" : "News report"}
        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
      </a>
    </div>
  );
}
