/**
 * **The streaming services a Canadian visitor can pick** — and the one place
 * Passport sends them away.
 *
 * Owner brief M1267: the page never redirects through a third-party
 * aggregator. A visitor says which services they have (kept on this device),
 * and only when they press "Watch on Crave" do they leave, for that service's
 * own Canadian search for the film. The button is **a search, not a claim**:
 * it says "Search Crave", and what Passport states about availability comes
 * only from `model.ts` (a checked, dated, Canadian listing), never from the
 * existence of a link.
 */
export type ServiceId =
  "netflix" | "prime" | "disney" | "crave" | "apple" | "youtube";

export interface Service {
  readonly id: ServiceId;
  readonly name: string;
  /** A fragment of a TMDB/JustWatch provider name that means this service. */
  readonly match: readonly string[];
  /** The service's own search, in Canada, for a title. */
  readonly search: (title: string) => string;
}

const q = encodeURIComponent;

export const SERVICES: readonly Service[] = [
  {
    id: "netflix",
    name: "Netflix",
    match: ["netflix"],
    search: (t) => `https://www.netflix.com/search?q=${q(t)}`,
  },
  {
    id: "prime",
    name: "Prime Video",
    match: ["amazon prime", "prime video"],
    search: (t) => `https://www.primevideo.com/search/?phrase=${q(t)}`,
  },
  {
    id: "disney",
    name: "Disney+",
    match: ["disney"],
    search: (t) => `https://www.disneyplus.com/search/${q(t)}`,
  },
  {
    id: "crave",
    name: "Crave",
    match: ["crave"],
    search: (t) => `https://www.crave.ca/en/search?q=${q(t)}`,
  },
  {
    id: "apple",
    name: "Apple TV",
    match: ["apple tv"],
    search: (t) => `https://tv.apple.com/ca/search?term=${q(t)}`,
  },
  {
    id: "youtube",
    name: "YouTube",
    match: ["youtube"],
    search: (t) => `https://www.youtube.com/results?search_query=${q(t)}`,
  },
];

export const isServiceId = (v: unknown): v is ServiceId =>
  SERVICES.some((s) => s.id === v);

export const serviceById = (id: string): Service | undefined =>
  SERVICES.find((s) => s.id === id);

/** Which pickable service a provider name belongs to, if any. */
export function serviceOf(providerName: string): Service | undefined {
  const n = providerName.toLowerCase();
  return SERVICES.find((s) => s.match.some((m) => n.includes(m)));
}
