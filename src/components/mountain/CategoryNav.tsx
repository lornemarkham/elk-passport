"use client";

import { useEffect } from "react";
import {
  VIEWS,
  viewForAnchor,
  viewHref,
  type ViewId,
} from "@/domain/mountain/views";
import { applyView, useView } from "./viewBus";

/**
 * **The category bar** (M1975): always on screen, one tap to any decision —
 * the day, conditions, lifts, coffee, lunch, après, events, lessons, a bed,
 * somewhere nearby. A real link per category, so it works with no script and a
 * view can be sent; with script it changes in place and keeps the date.
 */
export function CategoryNav({
  path,
  date,
  initial,
  dateLabel,
  name,
}: {
  readonly path: string;
  readonly date?: string;
  readonly initial: ViewId;
  readonly dateLabel: string;
  readonly name: string;
}) {
  const view = useView(initial);

  // An older `#eat`-style link, or a hash change, opens the panel it names.
  useEffect(() => {
    const open = () => {
      const v = viewForAnchor(window.location.hash);
      if (!v) return;
      applyView(v, { scroll: false });
      const el = document.getElementById(window.location.hash.slice(1));
      if (el && el.offsetParent !== null) el.scrollIntoView();
    };
    if (window.location.hash) open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return (
    <nav
      aria-label={`${name} categories`}
      className="sticky top-0 z-40 border-b border-black/[0.08] bg-[#fbf8f3]/95 shadow-[0_6px_16px_-14px_rgba(0,0,0,0.5)] backdrop-blur"
      data-testid="mountain-nav"
      data-mountain-nav=""
    >
      <ul className="mx-auto flex max-w-[1280px] [scrollbar-width:none] items-center gap-1 overflow-x-auto px-3 py-2 lg:px-6">
        <li className="shrink-0">
          <a
            href="#when"
            className="mr-1 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#1b1712] px-3.5 text-sm font-black text-white"
            data-testid="nav-date"
            aria-label={`Showing ${dateLabel}. Change the day`}
          >
            <span aria-hidden="true">📅</span>
            {dateLabel}
          </a>
        </li>
        {VIEWS.map((v) => {
          const on = v.id === view;
          return (
            <li key={v.id} className="shrink-0">
              <a
                href={`${viewHref(path, v.id, date)}#panels`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)
                    return;
                  e.preventDefault();
                  applyView(v.id);
                }}
                aria-current={on ? "page" : undefined}
                data-testid={`nav-${v.id}`}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold whitespace-nowrap transition ${
                  on
                    ? "bg-[var(--mt-accent)] text-[var(--mt-on-accent)] shadow-sm"
                    : "text-[#1b1712]/80 hover:bg-black/[0.06]"
                }`}
              >
                <span aria-hidden="true">{v.icon}</span>
                {v.label}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
