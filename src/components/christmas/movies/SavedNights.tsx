"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useKeptNights } from "./keptNights";

/**
 * **Movie evenings and films kept for My Christmas**, on this device.
 * Hidden until there is something to show, so a list nobody has added a
 * film to is not longer for it.
 */
export function SavedNights() {
  const { kept, toggle } = useKeptNights();
  if (kept.length === 0) return null;
  return (
    <section
      aria-labelledby="saved-nights"
      className="rounded-[22px] bg-white p-5 ring-1 ring-black/5"
      data-testid="saved-nights"
    >
      <h2 id="saved-nights" className="text-lg font-extrabold">
        🎬 Movie nights I&apos;ve saved
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {kept.map((n) => (
          <li
            key={`${n.kind}-${n.id}`}
            className="flex items-center gap-2 rounded-2xl bg-[#f6f1e6] pr-1 pl-4"
            data-testid="saved-night"
            data-kind={n.kind}
          >
            <Link
              href={n.href}
              className="flex min-h-12 flex-1 items-center gap-2 font-semibold hover:underline"
            >
              <span aria-hidden>{n.emoji}</span>
              {n.title}
              <span className="text-xs font-normal text-[var(--gh-ink-soft)]">
                {n.kind === "night" ? "whole evening" : "film"}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => toggle(n)}
              aria-label={`Remove ${n.title}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
