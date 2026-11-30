"use client";

import {
  LightsMap,
  type MapMarker,
} from "@/components/christmas/lights/LightsMap";
import { VILLAGE, TYPE_EMOJI, type Stop } from "@/domain/silverstar/stops";

const CENTER = { lat: VILLAGE.latitude, lng: VILLAGE.longitude };

/**
 * **The village on a map.** The same OpenFreeMap night map the Christmas
 * lights use, one pin per stop Atlas could place, numbered when the stop is in
 * the visitor's day and the route drawn between them. A stop Atlas has no
 * point for is not on it, and the list says so.
 */
export default function VillageMap({
  stops,
  planned,
  selected,
  onSelect,
}: {
  readonly stops: readonly Stop[];
  /** Stops in the visitor's day, in order. */
  readonly planned: readonly Stop[];
  readonly selected: string | null;
  readonly onSelect: (id: string) => void;
}) {
  const order = new Map(planned.map((s, i) => [s.id, i + 1]));
  const pins = new Map<string, Stop>();
  for (const s of [...stops, ...planned]) if (s.at) pins.set(s.id, s);
  const markers: MapMarker[] = [...pins.values()].map((s) => ({
    id: s.id,
    at: s.at!,
    emoji: TYPE_EMOJI[s.type],
    label: `${s.title}${order.has(s.id) ? ` (stop ${order.get(s.id)} of your day)` : ""}`,
    n: order.get(s.id),
    selected: s.id === selected,
    dim: !order.has(s.id) && planned.length > 0,
  }));
  const route = planned.flatMap((s) => (s.at ? [s.at] : []));
  return (
    <LightsMap
      markers={markers}
      center={CENTER}
      zoom={15}
      route={route.length > 1 ? route : undefined}
      onSelect={onSelect}
      label="Map of SilverStar village"
      clustered
      buttons
      className="h-[380px] lg:h-[560px]"
    />
  );
}
