"use client";

import type { ReactNode } from "react";
import { FindCard } from "./FindCard";
import { DiscoveryRow } from "./DiscoveryRow";
import { useThemes, withThemes } from "./discoveryState";
import type { Find } from "@/domain/christmas/discover";
import { comingUp, type FinderData } from "@/domain/christmas/finder";
import { themeById } from "@/domain/christmas/themes";

/**
 * **Happening today and Coming up, narrowed by the page's one discovery
 * state** (M1175). The server answered where, when and how far once (ADR
 * 026); these rows apply the categories chosen at the top — the same filter
 * Explore applies — so a family who chose markets and lights sees markets
 * and lights today, tomorrow and this weekend, not everything above a
 * filtered list. Each row is the standard row (`DiscoveryRow`): three across
 * on a desktop, swipeable on a phone, "View all" opening that day as the
 * complete grid in Explore.
 */

type Pool = Pick<FinderData, "near" | "newYear">;

export interface RowHrefs {
  readonly today: string;
  readonly tomorrow: string;
  readonly weekend: string;
  readonly soon: string;
}

function useRows(pool: Pool, today: string) {
  const { themes } = useThemes();
  return { themes, rows: comingUp(pool, today, themes) };
}

function cards(
  finds: readonly Find[],
  origin: { latitude: number; longitude: number },
  youngest: number | undefined,
  theme: (f: Find) => ReturnType<typeof themeById>["id"] | undefined,
): ReactNode[] {
  return finds.map((f) => {
    const chosen = theme(f);
    return (
      <FindCard
        key={f.experience.id}
        find={f}
        origin={origin}
        {...(youngest !== undefined ? { youngest } : {})}
        {...(chosen ? { theme: chosen } : {})}
      />
    );
  });
}

/**
 * **Also on today, from local listings** — Atlas's own events confirmed for
 * today, under the featured ones in Happening today.
 */
export function TodayRow({
  pool,
  today,
  origin,
  youngest,
  featured,
  heading,
  href,
}: {
  readonly pool: Pool;
  readonly today: string;
  readonly origin: { latitude: number; longitude: number };
  readonly youngest?: number;
  /** Whether a featured event is already on today above this row. */
  readonly featured: boolean;
  /** The band's heading class, when this row is the band. */
  readonly heading: string;
  readonly href: string;
}) {
  const { themes, rows } = useRows(pool, today);
  if (rows.today.length === 0) return null;
  const theme = (f: Find) => themes.find((t) => f.reading.themes.includes(t));
  return (
    <div data-testid="also-today">
      <DiscoveryRow
        id="today"
        testId="also-today-cards"
        {...(featured
          ? { title: "Also on today", small: true }
          : { title: "Happening today", band: heading })}
        viewAll={{ href: withThemes(href, themes), label: "View all today" }}
      >
        {cards(rows.today, origin, youngest, theme)}
      </DiscoveryRow>
    </div>
  );
}

/**
 * **Coming up** (owner brief M1154, the fourth band): tomorrow, this
 * weekend, then the next fortnight — confirmed events in a host's order,
 * each said once (`comingUp`), for the categories chosen.
 */
export function ComingUpRows({
  pool,
  today,
  origin,
  youngest,
  tomorrowLabel,
  hrefs,
  heading,
}: {
  readonly pool: Pool;
  readonly today: string;
  readonly origin: { latitude: number; longitude: number };
  readonly youngest?: number;
  readonly tomorrowLabel: string;
  readonly hrefs: RowHrefs;
  readonly heading: string;
}) {
  const { themes, rows } = useRows(pool, today);
  const theme = (f: Find) => themes.find((t) => f.reading.themes.includes(t));
  const list = [
    {
      id: "tomorrow",
      label: tomorrowLabel,
      finds: rows.tomorrow,
      href: hrefs.tomorrow,
      all: "View all tomorrow",
    },
    {
      id: "weekend",
      label: "This weekend",
      finds: rows.weekend,
      href: hrefs.weekend,
      all: "View all this weekend",
    },
    {
      id: "soon",
      label: "In the next two weeks",
      finds: rows.soon,
      href: hrefs.soon,
      all: "View all",
    },
  ].filter((r) => r.finds.length > 0);
  // Nothing at all coming up, even unfiltered: the band is not drawn.
  const unfiltered = comingUp(pool, today);
  if (
    unfiltered.tomorrow.length +
      unfiltered.weekend.length +
      unfiltered.soon.length ===
    0
  )
    return null;
  return (
    <section
      aria-labelledby="coming-title"
      data-testid="coming-up"
      className="space-y-6"
    >
      <h2 id="coming-title" className={heading}>
        Coming up
      </h2>
      {list.length === 0 && (
        <p
          className="text-base text-[var(--gh-ink-soft)]"
          data-testid="coming-none"
        >
          Nothing confirmed in the next two weeks for{" "}
          {themes.map((t) => themeById(t).label).join(" or ")}. Explore below
          has everything else for these categories.
        </p>
      )}
      {list.map((r) => (
        <div key={r.id} data-testid={`coming-${r.id}`}>
          <DiscoveryRow
            id={`coming-${r.id}`}
            testId={`coming-${r.id}-cards`}
            title={r.label}
            small
            viewAll={{ href: withThemes(r.href, themes), label: r.all }}
          >
            {cards(r.finds, origin, youngest, theme)}
          </DiscoveryRow>
        </div>
      ))}
    </section>
  );
}
