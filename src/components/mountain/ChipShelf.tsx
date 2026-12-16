"use client";

import { useState } from "react";
import type { Happening } from "@/domain/silverstar/front";
import { CardGrid } from "./CardGrid";
import { MountainCard, type CardContext } from "./MountainCard";

export interface ShelfGroup {
  readonly id: string;
  readonly label: string;
  readonly emoji?: string;
  /** Shown on the chip, when it says something the cards don't. */
  readonly count?: number;
  readonly rows: readonly Happening[];
  /** Said when the group has nothing (a tab that answers "nothing today"). */
  readonly empty?: string;
}

/** How many cards the overview shows per group: the best, not the directory. */
export const OVERVIEW_CARDS = 6;

/**
 * **A row of equal cards with chips above it** (M1965): Today · Tomorrow ·
 * This weekend, or Coffee · Lunch · Après, or one activity at a time. Three
 * across on a desktop, a sideways swipe on a phone (the row scrolls, never
 * the page). One group needs no chips.
 */
export function ChipShelf({
  groups,
  ctx,
  label,
  testId,
  limit = OVERVIEW_CARDS,
  grid = false,
}: {
  readonly groups: readonly ShelfGroup[];
  readonly ctx: CardContext;
  readonly label: string;
  readonly testId?: string;
  readonly limit?: number;
  /** In a panel: a grid down the page, not a swipe row. */
  readonly grid?: boolean;
}) {
  const firstFull = groups.find((g) => g.rows.length > 0) ?? groups[0];
  const [on, setOn] = useState(firstFull?.id);
  const group = groups.find((g) => g.id === on) ?? firstFull;
  if (!group) return null;
  return (
    <div data-testid={testId} data-group={group.id}>
      {groups.length > 1 && (
        <div
          role="tablist"
          aria-label={label}
          className={`flex [scrollbar-width:none] gap-2 overflow-x-auto pb-4 lg:flex-wrap ${grid ? "" : "px-5 lg:px-8"}`}
        >
          {groups.map((g) => {
            const sel = g.id === group.id;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={sel}
                onClick={() => setOn(g.id)}
                data-testid={`chip-${g.id}`}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold transition ${
                  sel
                    ? "bg-[var(--mt-accent)] text-[var(--mt-on-accent)]"
                    : "bg-white text-[#1b1712] ring-1 ring-black/12 hover:ring-black/30"
                }`}
              >
                {g.emoji && <span aria-hidden="true">{g.emoji}</span>}
                {g.label}
                {g.count !== undefined && (
                  <span
                    className={
                      sel ? "opacity-80" : "font-semibold text-[#1b1712]/50"
                    }
                  >
                    {g.count}
                  </span>
                )}
                {g.count === undefined && g.rows.length === 0 && (
                  <span className="font-semibold opacity-50">·</span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {grid ? (
        <CardGrid
          rows={group.rows}
          ctx={ctx}
          label={`${label}: ${group.label}`}
          empty={group.empty ?? "Atlas lists nothing here yet."}
        />
      ) : group.rows.length ? (
        <div
          role="list"
          aria-label={`${label}: ${group.label}`}
          className="flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto scroll-smooth px-5 pb-2 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-8"
        >
          {group.rows.slice(0, limit).map((h) => (
            <div role="listitem" key={h.stop.id} className="flex">
              <MountainCard stop={h.stop} more={h.more} ctx={ctx} />
            </div>
          ))}
        </div>
      ) : (
        <p
          className="mx-5 rounded-2xl bg-white p-5 text-[#1b1712]/75 ring-1 ring-black/[0.07] lg:mx-8"
          data-testid="shelf-empty"
        >
          {group.empty ?? "Atlas lists nothing here yet."}
        </p>
      )}
    </div>
  );
}
