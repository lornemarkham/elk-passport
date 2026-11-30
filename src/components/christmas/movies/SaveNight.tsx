"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useKeptNights, type KeptNight } from "./keptNights";

/**
 * **Save a whole evening (or one film) to My Christmas.** One press keeps the
 * evening with its films, snacks and ideas as one thing, and the same press
 * removes it. It lives on this device and appears on My Christmas.
 */
export function SaveNight({
  night,
  label,
  className,
  tone = "light",
}: {
  readonly night: KeptNight;
  readonly label?: string;
  readonly className?: string;
  readonly tone?: "light" | "dark";
}) {
  const { kept, toggle } = useKeptNights();
  const on = kept.some((k) => k.id === night.id && k.kind === night.kind);
  const noun = night.kind === "night" ? "evening" : "film";
  return (
    <button
      type="button"
      aria-pressed={on}
      data-testid={`save-${night.kind}`}
      onClick={() => {
        const added = toggle(night);
        toast(added ? `Saved to My Christmas` : `Removed from My Christmas`, {
          description: added ? night.title : undefined,
          ...(added
            ? {
                action: {
                  label: "See it",
                  onClick: () => (window.location.href = "/christmas/list"),
                },
              }
            : {}),
        });
      }}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 px-5 text-base font-bold transition-colors",
        tone === "dark"
          ? on
            ? "border-[#ffd98a] bg-[#ffd98a] text-[#082319]"
            : "border-[#ffd98a] bg-transparent text-[#ffd98a] hover:bg-white/10"
          : on
            ? "border-[#0f3b2b] bg-[#0f3b2b] text-white"
            : "border-[#0f3b2b] bg-white text-[#0f3b2b] hover:bg-[#eaf2ee]",
        className,
      )}
    >
      {on ? (
        <BookmarkCheck className="h-5 w-5" aria-hidden />
      ) : (
        <Bookmark className="h-5 w-5" aria-hidden />
      )}
      {label ??
        (on
          ? `Saved — ${noun} is on My Christmas`
          : `Save this ${noun} to My Christmas`)}
    </button>
  );
}
