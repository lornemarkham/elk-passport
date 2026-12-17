"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_VIEW,
  resolveView,
  type ViewId,
} from "@/domain/mountain/views";

/** Said on this window when the visitor changes the category in place. */
export const VIEW_EVENT = "mountain:view";

/**
 * Change the category without a request: the root's `data-view` decides which
 * panel shows (`mountain.module.css`), the address is rewritten so the view can
 * be sent on, and the nav hears it. The server renders the same panel for the
 * same address, so reloading or sharing lands where the visitor was.
 */
export function applyView(view: ViewId, opts: { scroll?: boolean } = {}) {
  const root = document.querySelector<HTMLElement>("[data-mountain-root]");
  if (!root) return;
  root.dataset.view = view;
  const url = new URL(window.location.href);
  if (view === DEFAULT_VIEW) url.searchParams.delete("view");
  else url.searchParams.set("view", view);
  url.hash = "";
  window.history.replaceState(window.history.state, "", url);
  window.dispatchEvent(new CustomEvent(VIEW_EVENT, { detail: view }));
  if (opts.scroll === false) return;
  const top = document.getElementById("panels");
  if (!top) return;
  const nav = document.querySelector<HTMLElement>("[data-mountain-nav]");
  const room = (nav?.offsetHeight ?? 56) + 8;
  const r = top.getBoundingClientRect();
  if (r.top < room)
    window.scrollTo({
      top: window.scrollY + r.top - room,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
}

/** The category on show, following in-place changes. */
export function useView(initial: ViewId): ViewId {
  const [view, setView] = useState<ViewId>(initial);
  useEffect(() => {
    const on = (e: Event) =>
      setView(resolveView((e as CustomEvent<string>).detail));
    window.addEventListener(VIEW_EVENT, on);
    return () => window.removeEventListener(VIEW_EVENT, on);
  }, []);
  return view;
}
