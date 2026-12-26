import "server-only";
import { discoveryPool } from "@/lib/discovery/corpus";
import type { SliceRead } from "@/lib/data/sharedSlice";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { otherStops, villageStops, type Stop } from "@/domain/silverstar/stops";
import type { AtlasMountain } from "./mountain";

/**
 * **SilverStar's village, as Atlas holds it, ready for a visitor.**
 *
 * One read of the corpus Discovery reads (`discoveryPool`: Atlas is the only
 * source and Passport keeps no destination database; on Vercel a cold
 * instance stitches the copy Discovery shares instead of asking Atlas for all
 * of it, M1899), plus what Atlas's
 * mountain routes say about the resort's own pages. Nothing is added: a stop
 * Atlas has no place for is not on the map, and a practical fact Atlas does
 * not hold is a missing link, said so.
 */
export interface Link {
  readonly label: string;
  readonly url: string;
}

export interface VillageData {
  /** `unavailable` is Atlas not answering; `connected` with no stops is a gap. */
  readonly status: "connected" | "unavailable";
  readonly stops: readonly Stop[];
  /** Atlas records in the village with no honest group, named not dropped. */
  readonly other: readonly Stop[];
  /** The resort's own menu and page for a stop, by Atlas's name for it. */
  readonly resort: Readonly<Record<string, { page?: string; menus: string[] }>>;
  readonly maps: readonly Link[];
  readonly services: readonly Link[];
  readonly activities: readonly Link[];
  /** Whether Atlas's mountain routes answered, for the "what's missing" line. */
  readonly mountain: "answered" | "not-yet" | "fault";
  /**
   * How this instance came by the corpus (`SliceRead.via`), printed as
   * `data-village-read`. Only on Vercel.
   */
  readonly read?: string;
}

const norm = (n: string): string =>
  n
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * The circle a mountain's records are read inside (M1965). Without one it is
 * SilverStar's village, as it always was.
 */
export interface VillageArea {
  readonly origin: { readonly latitude: number; readonly longitude: number };
  readonly withinKm: number;
  /** The resort's time zone; absent is the Okanagan's. */
  readonly zone?: string;
}

export async function villageData(
  mt: AtlasMountain | null,
  pool?: SliceRead,
  area?: VillageArea,
): Promise<VillageData> {
  const read = pool ?? (await discoveryPool());
  const experiences = read.outage
    ? []
    : read.candidates.map(candidateToExperience);
  const opts = area
    ? { origin: area.origin, withinKm: area.withinKm, zone: area.zone }
    : {};
  const stops = villageStops(experiences, opts);
  const other = otherStops(experiences, opts);
  const resort: Record<string, { page?: string; menus: string[] }> = {};
  for (const e of mt?.village?.entries ?? [])
    if (e.page || e.menus.length)
      resort[norm(e.name)] = { page: e.page, menus: e.menus.map((m) => m.url) };
  // Hand each stop its resort entry under the stop's own id, so the client
  // never matches names.
  const byId: Record<string, { page?: string; menus: string[] }> = {};
  for (const s of stops) {
    const hit = resort[norm(s.title)];
    if (hit) byId[s.id] = hit;
  }
  return {
    status: read.outage ? "unavailable" : "connected",
    stops,
    other,
    resort: byId,
    maps: (mt?.today?.maps ?? []).map((m) => ({ label: m.title, url: m.url })),
    services: (mt?.directory?.services ?? []).map((l) => ({
      label: l.title,
      url: l.url,
    })),
    activities: (mt?.directory?.activities ?? []).map((l) => ({
      label: l.title,
      url: l.url,
    })),
    mountain: mt?.route ?? "fault",
    ...(read.via ? { read: read.via } : {}),
  };
}
