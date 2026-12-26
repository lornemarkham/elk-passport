"use client";

import { useState } from "react";
import type { Highlight, Vibe } from "@/domain/mountain/destinations";

const VIBES: readonly { id: Vibe | "all"; label: string; emoji: string }[] = [
  { id: "all", label: "Everything", emoji: "✨" },
  { id: "learn", label: "First turns", emoji: "🐣" },
  { id: "cruise", label: "Cruise & views", emoji: "🌲" },
  { id: "steep", label: "Bumps & trees", emoji: "⛰️" },
  { id: "park", label: "Park & pipe", emoji: "🛹" },
  { id: "family", label: "With the kids", emoji: "🧒" },
  { id: "night", label: "After dark", emoji: "🌙" },
];

/**
 * **Find your terrain** (Winter Park). Pick what kind of day it is and see the
 * mountain's own named places for it, in the resort's words with the page they
 * came from. Identity only: it never says what is open or how the snow is
 * (those are Atlas's reading, above), and it names no price.
 */
export function TerrainFinder({
  mountain,
  highlights,
}: {
  readonly mountain: string;
  readonly highlights: readonly Highlight[];
}) {
  const [vibe, setVibe] = useState<Vibe | "all">("all");
  const shown =
    vibe === "all"
      ? highlights
      : highlights.filter((h) => h.vibes.includes(vibe));
  return (
    <div className="space-y-4" data-testid="terrain-finder" data-vibe={vibe}>
      <div
        role="tablist"
        aria-label={`What kind of day at ${mountain}?`}
        className="flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 lg:flex-wrap"
      >
        {VIBES.map((v) => {
          const sel = v.id === vibe;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={sel}
              onClick={() => setVibe(v.id)}
              data-testid={`vibe-${v.id}`}
              className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition ${
                sel
                  ? "bg-[var(--mt-accent)] text-[var(--mt-on-accent)]"
                  : "bg-white text-[#1b1712] ring-1 ring-black/12 hover:ring-black/30"
              }`}
            >
              <span aria-hidden="true">{v.emoji}</span>
              {v.label}
            </button>
          );
        })}
      </div>
      <ul
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        data-testid="terrain-cards"
      >
        {shown.map((h) => (
          <li
            key={h.id}
            data-testid={`terrain-${h.id}`}
            className="flex flex-col gap-2 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
          >
            <p className="text-3xl" aria-hidden="true">
              {h.emoji}
            </p>
            <h3 className="text-xl font-black">{h.title}</h3>
            <blockquote className="text-[#1b1712]/80">“{h.quote}”</blockquote>
            {h.note && (
              <p className="text-sm font-bold text-[var(--mt-accent)]">
                {h.note}
              </p>
            )}
            <a
              href={h.source}
              target="_blank"
              rel="noreferrer"
              className="mt-auto inline-flex min-h-11 items-center text-sm text-[#1b1712]/60 underline underline-offset-2"
            >
              In the resort&apos;s words ↗
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
