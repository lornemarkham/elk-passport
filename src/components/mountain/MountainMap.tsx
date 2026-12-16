"use client";

import Link from "next/link";
import { useState } from "react";
import { StopsMap } from "@/components/adventures/journey/StopsMap";
import { TYPE_EMOJI, type Stop } from "@/domain/silverstar/stops";
import { seriesTitle } from "@/domain/silverstar/front";

export interface MapLayer {
  readonly id: string;
  readonly label: string;
  readonly stops: readonly Stop[];
}

/** Pins on one map at a time: a busy village is unreadable with every record. */
const MAX_PINS = 20;

/**
 * **The mountain on a map** (M1965): one kind of thing at a time — things to
 * do, eat & drink, what's on — as numbered pins at the points Atlas states,
 * with the same numbers in a list beside it that opens each thing's page.
 * The shared quiet map (`StopsMap`), no route line: these are choices, not a
 * sequence. Directions stay the visitor's own map app's.
 */
export function MountainMap({
  layers,
  accent,
}: {
  readonly layers: readonly MapLayer[];
  readonly accent: string;
}) {
  const usable = layers.filter((l) => l.stops.length > 0);
  const [on, setOn] = useState(usable[0]?.id);
  const layer = usable.find((l) => l.id === on) ?? usable[0];
  if (!layer) return null;
  const shown = layer.stops.filter((s) => s.at).slice(0, MAX_PINS);
  const pins = shown.map((s, i) => ({
    n: i + 1,
    name: seriesTitle(s.title),
    at: [s.at!.lng, s.at!.lat] as const,
  }));
  return (
    <div data-testid="mountain-map" data-layer={layer.id}>
      <div
        role="tablist"
        aria-label="Show on the map"
        className="flex flex-wrap gap-2 px-5 pb-4 lg:px-8"
      >
        {usable.map((l) => (
          <button
            key={l.id}
            type="button"
            role="tab"
            aria-selected={l.id === layer.id}
            onClick={() => setOn(l.id)}
            data-testid={`map-${l.id}`}
            className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold ${
              l.id === layer.id
                ? "bg-[var(--mt-accent)] text-[var(--mt-on-accent)]"
                : "bg-white text-[#1b1712] ring-1 ring-black/12"
            }`}
          >
            {l.label}{" "}
            <span className="ml-1.5 opacity-60">{l.stops.length}</span>
          </button>
        ))}
      </div>
      <div className="grid gap-5 px-5 lg:grid-cols-[2fr_1fr] lg:px-8">
        <div className="overflow-hidden rounded-2xl ring-1 ring-black/[0.07]">
          <StopsMap
            key={layer.id}
            pins={pins}
            missing={0}
            tone={accent}
            line={false}
            className="h-[320px] sm:h-[440px]"
            caption={
              <span>
                Pins are where Atlas places each one
                {layer.stops.length > MAX_PINS
                  ? ` — the first ${MAX_PINS} of ${layer.stops.length}`
                  : ""}
                .
              </span>
            }
          />
        </div>
        <ol
          className="max-h-[440px] space-y-1 overflow-y-auto text-sm"
          aria-label={`${layer.label} on the map`}
        >
          {shown.map((s, i) => (
            <li key={s.id}>
              <Link
                href={`/passport/${s.id}`}
                className="flex min-h-10 items-center gap-3 rounded-xl px-2 hover:bg-black/[0.04]"
              >
                <span
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white"
                  style={{ background: accent }}
                >
                  {i + 1}
                </span>
                <span aria-hidden="true">{TYPE_EMOJI[s.type]}</span>
                <span className="font-semibold text-[#1b1712]">
                  {seriesTitle(s.title)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
