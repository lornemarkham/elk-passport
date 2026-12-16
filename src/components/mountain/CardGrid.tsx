"use client";

import { useState } from "react";
import type { Happening } from "@/domain/silverstar/front";
import { MountainCard, type CardContext } from "./MountainCard";

/**
 * **A category's cards, a handful at a time** (M1975): one column on a phone,
 * two on a tablet, three on a desktop — a list to scroll, not a carousel to
 * hunt through — with the rest one tap away rather than a wall.
 */
export function CardGrid({
  rows,
  ctx,
  label,
  first = 6,
  empty,
}: {
  readonly rows: readonly Happening[];
  readonly ctx: CardContext;
  readonly label: string;
  readonly first?: number;
  readonly empty: string;
}) {
  const [all, setAll] = useState(false);
  if (rows.length === 0)
    return (
      <p
        className="rounded-2xl bg-white p-5 text-[#1b1712]/75 ring-1 ring-black/[0.07]"
        data-testid="shelf-empty"
      >
        {empty}
      </p>
    );
  const shown = all ? rows : rows.slice(0, first);
  return (
    <div>
      <ul
        aria-label={label}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6"
        data-testid="card-grid"
      >
        {shown.map((h) => (
          <li key={h.stop.id} className="flex">
            <MountainCard stop={h.stop} more={h.more} ctx={ctx} fill />
          </li>
        ))}
      </ul>
      {rows.length > first && (
        <div className="pt-5 text-center">
          <button
            type="button"
            onClick={() => setAll(!all)}
            className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-bold text-[#1b1712] ring-1 ring-black/20 hover:ring-black/45"
            data-testid="show-all"
          >
            {all ? "Show fewer" : `Show all ${rows.length}`}
          </button>
        </div>
      )}
    </div>
  );
}
