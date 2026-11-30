/**
 * **MapLibre's worker, served from this site.**
 *
 * MapLibre GL 6 looks for `maplibre-gl-worker.mjs` beside its own bundle.
 * Next's build does not emit that file, so in production every map that did
 * not say otherwise failed with "Worker failed to load" and drew nothing
 * (found on `/labs/talk` by M1225; the Venue, People and Arrivals maps had
 * the same fault). `/christmas/api/lights/map-worker` serves the installed
 * package's own worker, same-origin, cached by version.
 *
 * Every map calls this once, before `new ml.Map(...)`, so the fix lives in
 * one place rather than being pasted into each component.
 */
export const MAP_WORKER_PATH = "/christmas/api/lights/map-worker";

/** The worker address for an installed MapLibre, keyed by its version so a cached copy is never the wrong one. */
export function mapWorkerUrl(version: string): string {
  return `${MAP_WORKER_PATH}?v=${encodeURIComponent(version)}`;
}

/** The slice of MapLibre's module a map needs for this. */
export interface WorkerHost {
  setWorkerUrl(url: string): void;
  getVersion(): string;
}

/** Point `ml` at the same-origin worker. Call before constructing a map. */
export function withSameOriginWorker<T extends WorkerHost>(ml: T): T {
  ml.setWorkerUrl(mapWorkerUrl(ml.getVersion()));
  return ml;
}
