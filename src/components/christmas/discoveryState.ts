"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isThemeId, type ThemeId } from "@/domain/christmas/themes";

/**
 * **One discovery state for the whole Christmas page** (M1175, "one
 * connected discovery experience"). Where, when, how far, ages and free are
 * the page's address and answered by the server once (ADR 026); the
 * categories are `?theme=` in the same address, changed in place. Every
 * section that lists events — Happening today, Coming up, Explore, Seasonal
 * favourites, A little further afield — reads the categories from here, so
 * one choice narrows them all, and the address can still be shared.
 *
 * These are plain actions over that one address (`setThemes`, `toggle`,
 * `clear`), so a future spoken or typed request ("just markets and lights")
 * can operate the same state the chips do, rather than a parallel one.
 */

/** What `?theme=` says, read the same way the server reads it. */
export function themesIn(params: URLSearchParams): ThemeId[] {
  return [...new Set((params.get("theme") ?? "").split(",").filter(isThemeId))];
}

/** An address on this page with these categories in place of its own. */
export function withThemes(href: string, themes: readonly ThemeId[]): string {
  const [path, hash] = href.split("#");
  const [base, query = ""] = path!.split("?");
  const q = new URLSearchParams(query);
  if (themes.length) q.set("theme", themes.join(","));
  else q.delete("theme");
  const s = q.toString();
  return `${base}${s ? `?${s}` : ""}${hash ? `#${hash}` : ""}`;
}

/** The event the page listens for when the categories change. */
export const THEMES_CHANGED = "christmas-themes-changed";

export function useThemes() {
  const params = useSearchParams();
  const pathname = usePathname();
  const themes = useMemo(
    () => themesIn(new URLSearchParams(params.toString())),
    [params],
  );
  const setThemes = useCallback(
    (next: readonly ThemeId[]) => {
      const q = new URLSearchParams(window.location.search);
      if (next.length) q.set("theme", next.join(","));
      else q.delete("theme");
      q.delete("all");
      // In place: no server trip, no scroll, and Back still leaves the page.
      window.history.replaceState(
        null,
        "",
        `${pathname}${q.size ? `?${q}` : ""}${window.location.hash}`,
      );
      window.dispatchEvent(new Event(THEMES_CHANGED));
    },
    [pathname],
  );
  const toggle = useCallback(
    (t: ThemeId) =>
      setThemes(
        themes.includes(t) ? themes.filter((x) => x !== t) : [...themes, t],
      ),
    [themes, setThemes],
  );
  const clear = useCallback(() => setThemes([]), [setThemes]);
  return { themes, setThemes, toggle, clear };
}
