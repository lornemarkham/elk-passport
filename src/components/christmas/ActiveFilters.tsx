"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { themesIn, useThemes } from "./discoveryState";
import { themeById } from "@/domain/christmas/themes";

/**
 * **What the page is showing, always in sight** (M1175). Once somebody
 * narrows the page to some categories, a slim bar under the Christmas bar
 * says which, that featured events are still shown, and offers one tap to
 * clear — so the sections below read as one filtered discovery rather than
 * several. Nothing is drawn while everything is shown.
 */
export function ActiveFilters() {
  const { themes, toggle, clear } = useThemes();
  if (themes.length === 0) return null;
  return (
    <div
      className="sticky top-[45px] z-30 -mx-4 border-b border-black/10 bg-[#fbf6ec]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6"
      data-testid="active-filters"
      role="status"
    >
      <div className="flex [scrollbar-width:none] items-center gap-2 overflow-x-auto">
        <span className="shrink-0 text-sm font-semibold">Showing</span>
        {themes.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => toggle(t)}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#0f3b2b] px-3 text-sm font-semibold whitespace-nowrap text-white"
            aria-label={`Remove ${themeById(t).label}`}
            data-testid={`active-${t}`}
          >
            <span aria-hidden>{themeById(t).emoji}</span>
            {themeById(t).label}
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ))}
        <button
          type="button"
          onClick={clear}
          className="inline-flex min-h-9 shrink-0 items-center px-2 text-sm font-semibold whitespace-nowrap underline underline-offset-4"
          data-testid="active-clear"
        >
          Show everything
        </button>
        <span className="hidden shrink-0 text-xs text-[var(--gh-ink-soft)] md:inline">
          Featured events are always shown.
        </span>
      </div>
    </div>
  );
}

/**
 * **A link that only chooses categories stays on the page** (M1175). The
 * mood tiles link to this page with their categories (so they work without
 * JavaScript and can be shared); in the hand, a tap sets the page's one
 * discovery state instead and brings the visitor to the filters — no
 * reload, nothing lost.
 */
export function ThemeLinks({ children }: { readonly children: ReactNode }) {
  const { setThemes } = useThemes();
  return (
    <div
      onClickCapture={(e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
        const a = (e.target as HTMLElement).closest("a");
        if (!a) return;
        const to = new URL(a.href, window.location.href);
        const here = new URL(window.location.href);
        if (to.pathname !== here.pathname || !to.searchParams.has("theme"))
          return;
        const strip = (u: URL) => {
          const q = new URLSearchParams(u.search);
          q.delete("theme");
          q.delete("all");
          q.sort();
          return q.toString();
        };
        if (strip(to) !== strip(here)) return;
        e.preventDefault();
        setThemes(themesIn(to.searchParams));
        const target = document.getElementById("filters");
        if (target) {
          const reduce = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          target.scrollIntoView({
            behavior: reduce ? "auto" : "smooth",
            block: "start",
          });
        }
      }}
    >
      {children}
    </div>
  );
}
