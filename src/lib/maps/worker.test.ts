import { describe, expect, it, vi } from "vitest";
import { MAP_WORKER_PATH, mapWorkerUrl, withSameOriginWorker } from "./worker";

describe("MapLibre's same-origin worker", () => {
  it("points a MapLibre module at the served worker, keyed by its version", () => {
    const ml = { setWorkerUrl: vi.fn(), getVersion: () => "6.4.0" };
    expect(withSameOriginWorker(ml)).toBe(ml);
    expect(ml.setWorkerUrl).toHaveBeenCalledWith(`${MAP_WORKER_PATH}?v=6.4.0`);
  });

  it("keeps the address same-origin and the version safe in a query", () => {
    const url = mapWorkerUrl("6.4.0 beta/1");
    expect(url.startsWith("/")).toBe(true);
    expect(url).toBe(`${MAP_WORKER_PATH}?v=6.4.0%20beta%2F1`);
  });
});
