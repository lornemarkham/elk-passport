"use client";

import { useEffect, useState, type ComponentType } from "react";
import { routeOf, type Itinerary } from "@/domain/christmas/itinerary";
import type { MapMarker } from "../lights/LightsMap";
import type { LatLng } from "@/domain/christmas/lights/model";

const EMOJI: Readonly<Record<string, string>> = {
  dinner: "🍽️",
  lunch: "🥪",
  lights: "✨",
  movie: "🎬",
  market: "🎪",
  drinks: "🥂",
  coffee: "☕",
};

type MapProps = {
  readonly markers: readonly MapMarker[];
  readonly center: LatLng;
  readonly zoom?: number;
  readonly route?: readonly LatLng[];
  readonly className?: string;
  readonly label: string;
  readonly controls?: boolean;
};

/**
 * **The evening on a map, beside its timeline** (owner brief M1128: "consider
 * maps alongside itinerary timelines"). Desktop only — a phone keeps the
 * timeline and each stop's Directions, and never downloads the map library:
 * it is loaded once the screen is wide enough to show it. The same night map
 * as the lights (`LightsMap`), each planned stop numbered in order, the
 * route between them drawn as the plan has it.
 */
export function PlanMap({ itinerary }: { readonly itinerary: Itinerary }) {
  const [Map, setMap] = useState<ComponentType<MapProps> | null>(null);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    let cancelled = false;
    const load = () => {
      if (!wide.matches) return;
      void import("../lights/LightsMap").then((m) => {
        if (!cancelled) setMap(() => m.LightsMap as ComponentType<MapProps>);
      });
    };
    load();
    wide.addEventListener("change", load);
    return () => {
      cancelled = true;
      wide.removeEventListener("change", load);
    };
  }, []);

  // The same route the itinerary's distance is read from: the start, every
  // place in the order visited (a lights tour's displays one by one), the
  // way back.
  const points = routeOf(itinerary);
  if (points.length < 2) return null;
  const visits = points.slice(1, itinerary.returnTrip ? -1 : undefined);
  const owner = itinerary.stops
    .filter((s) => s.status === "planned")
    .flatMap((s) =>
      (s.displays ?? (s.place ? [s.place] : []))
        .filter((p) => p.at)
        .map(() => s),
    );
  const markers: MapMarker[] = visits.map((p, i) => ({
    id: `${i}`,
    at: p.at,
    emoji: EMOJI[owner[i]?.need ?? ""] ?? "📍",
    label: `${i + 1}. ${owner[i]?.label ?? ""}: ${p.label}`,
    n: i + 1,
  }));
  const route = points.map((p) => p.at);
  const center = {
    lat: route.reduce((n, p) => n + p.lat, 0) / route.length,
    lng: route.reduce((n, p) => n + p.lng, 0) / route.length,
  };

  return (
    <div
      className="hidden overflow-hidden rounded-[24px] bg-[#0b1d16] shadow-lg ring-1 ring-black/10 lg:block"
      data-testid="plan-map"
    >
      {Map ? (
        <Map
          markers={markers}
          center={center}
          zoom={route.length > 2 && itinerary.km <= 15 ? 13 : 12}
          {...(route.length > 1 ? { route } : {})}
          className="h-[22rem]"
          label="Your plan on a map"
          controls
        />
      ) : (
        <div className="h-[22rem]" aria-hidden />
      )}
      <ol className="space-y-1 p-4 text-sm text-white/85">
        {visits.map((p, i) => (
          <li key={`${i}-${p.label}`} className="flex gap-2">
            <span className="font-extrabold text-[#ffd98a]">{i + 1}</span>
            <span>
              <span className="font-bold text-white">{p.label}</span> ·{" "}
              {owner[i]?.label}
            </span>
          </li>
        ))}
        {itinerary.returnTrip && (
          <li className="flex gap-2 text-white/70">
            <span aria-hidden>🏠</span>
            <span>
              Back to {itinerary.from.name} · {itinerary.returnTrip.km} km
            </span>
          </li>
        )}
      </ol>
    </div>
  );
}
