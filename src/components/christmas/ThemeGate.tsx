"use client";

import type { ReactNode } from "react";
import { useThemes } from "./discoveryState";
import type { ThemeId } from "@/domain/christmas/themes";

/**
 * **Showcases belong to the unfiltered page** (M1191, QA of M1184). The
 * categories are one client state in the address (`useThemes`); a server
 * render cannot see a chip tapped after it. So the featured bands are sent
 * both ways and this chooses: with no category chosen, the beautiful
 * showcase; with a category chosen, no oversized promotion — only the
 * featured events that belong to it, as ordinary result cards.
 */
export function ThemeGate({
  unfiltered,
  cards,
  heading,
}: {
  readonly unfiltered: ReactNode;
  /** Each featured event as a normal card, with the categories it belongs to. */
  readonly cards: readonly {
    readonly id: string;
    readonly themes: readonly ThemeId[];
    readonly node: ReactNode;
  }[];
  readonly heading?: ReactNode;
}) {
  const { themes } = useThemes();
  if (themes.length === 0) return <>{unfiltered}</>;
  const shown = cards.filter((c) => themes.some((t) => c.themes.includes(t)));
  if (shown.length === 0) return null;
  return (
    <div className="space-y-4" data-testid="featured-as-results">
      {heading}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((c) => (
          <div key={c.id}>{c.node}</div>
        ))}
      </div>
    </div>
  );
}

/** Puts the results of a chosen category ahead of the page's promotions. */
export function ResultsFirst({
  children,
  className = "",
  testId,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly testId?: string;
}) {
  const { themes } = useThemes();
  return (
    <div
      className={`${className} ${themes.length > 0 ? "order-first" : ""}`}
      {...(testId ? { "data-testid": testId } : {})}
    >
      {children}
    </div>
  );
}
