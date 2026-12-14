import "server-only";
import { cache as reactCache } from "react";
import {
  ATLAS_BASE_URL,
  atlasAuthHeaders,
  AtlasUnavailableError,
  describeAtlasFailure,
  isAtlasUnavailable,
  type AtlasFailure,
} from "./atlasAuth";

/**
 * Where Atlas is, and how Passport proves it is Passport: both now come from
 * `atlasAuth`, because a service token added in some call sites and not others
 * is worse than one added in none.
 *
 * Server-side only, enforced rather than asserted. The browser never names
 * Atlas at all and must never hold its secret.
 */

/**
 * How long Passport waits for Atlas.
 *
 * Node's default is 30 seconds to the first header, which was invisible until
 * Atlas's corpus passed a thousand entities: `/discovery/candidates` reads the
 * whole thing, and under a concurrent population run that read measured 56
 * seconds. Passport then failed with an undici `HeadersTimeoutError` and no
 * page at all — a Passport-side failure caused by a Passport-side assumption
 * about somebody else's speed.
 *
 * Two minutes is not a fix for the read being slow; that is Atlas's to solve.
 * It is the difference between waiting and lying about the result.
 */
const ATLAS_TIMEOUT_MS = 120_000;

/**
 * Every request Passport makes of Atlas, carrying its identity.
 *
 * A network failure arrives here as an `AtlasUnavailableError` with
 * `unreachable`, so that "Atlas is not there" and "Atlas answered with
 * nothing" cannot be the same value by the time a page sees them.
 */
const atlasFetch = async (
  path: string,
  init?: RequestInit,
): Promise<Response> => {
  try {
    return await fetch(`${ATLAS_BASE_URL}${path}`, {
      ...init,
      headers: atlasAuthHeaders(init?.headers as Record<string, string>),
      signal: AbortSignal.timeout(ATLAS_TIMEOUT_MS),
    });
  } catch (cause) {
    throw new AtlasUnavailableError("unreachable", undefined, { cause });
  }
};

/**
 * **A short memory in front of Atlas, because Atlas is slow to answer.**
 *
 * Measured on 2026-10-01, against the live corpus of 2,664 entities:
 *
 * | request | time to first byte |
 * |---|---|
 * | `/discovery/candidates` | 8–19s (median ~12s) |
 * | `/{kind}/{id}/detail` | ~17s |
 *
 * None of that is transfer — `connect` is sub-millisecond on localhost and
 * `total` equals `ttfb`. Atlas spends the time computing: every candidates
 * request reads five whole entity tables plus relationships, venues, temporal
 * claims and geographic observations out of a remote Supabase, paged, with no
 * memory between requests. Nothing Passport sends changes that; a windowed
 * request (`?from=&to=`) was measured at 17s against 19s, because the window
 * narrows Events and the cost is in the other four tables.
 *
 * **So this is a mask, not a fix.** The fix belongs in Atlas and is recorded
 * as such. What this does is stop Passport paying the bill more than once a
 * few minutes: five seconds of October browsing used to mean five 12-second
 * reads of an identical answer.
 *
 * Three properties matter and all three are deliberate:
 *
 * - **Successes only.** A rejection is never stored, so an Atlas outage does
 *   not get remembered for five minutes. The reason this module exists is to
 *   tell "Atlas is not there" apart from "Atlas said nothing", and a cached
 *   failure would undo that.
 * - **Single flight.** Concurrent callers share one in-flight request rather
 *   than starting a second 12-second read. October home, Discover and My
 *   October all ask for the same list.
 * - **Short.** Five minutes. The corpus changes when an ingestion run lands,
 *   which is not while somebody is browsing.
 */
/**
 * Fresh enough to serve without thinking. The corpus changes when an
 * ingestion run lands, which is not while somebody is browsing.
 */
const FRESH_MS = 10 * 60_000;

/**
 * **How long a stale answer is still better than a six-second wait.**
 *
 * Past `FRESH_MS` the value is refreshed — but the refresh happens *behind*
 * the request rather than in front of it, and the caller gets the old answer
 * immediately. Only the very first reader of a cold instance pays the full
 * read; after that nobody waits again, however long they browse.
 *
 * Beyond this, a value is too old to serve at all and the next reader waits
 * for a real one. An hour is comfortably longer than any gap between
 * ingestion runs and comfortably shorter than a day of drift.
 */
const USABLE_MS = 60 * 60_000;

/**
 * **How long a stale answer may stand in for one Atlas will not give.**
 *
 * Past `USABLE_MS` a reader normally waits for a real read — and when that
 * read *fails*, they used to get the error page even though this instance
 * held a complete corpus from a few hours ago. A cold read is 8–19 s and an
 * outage is the one time it is least likely to succeed, so a warm instance
 * answers with what it has instead, and says so in its log.
 *
 * Six hours: comfortably inside a working day's gap between ingestion runs,
 * and short enough that "Happening today" cannot be a different day's
 * listing — every date on the page is judged against the server's clock, not
 * the corpus's age. Only ever a *failure* reaches this far: any read that
 * succeeds replaces the stale value at once, and a cold instance, which holds
 * nothing, still reports `AtlasUnavailableError` exactly as before.
 */
export const STALE_IF_ERROR_MS = 6 * 60 * 60_000;

/**
 * **One memory, two shapes.** Everything this instance holds from Atlas sits
 * in a `Held` store and is read through the same three ages above. The
 * corpus and detail reads share one store with a handful of keys. The
 * per-origin distance readings have their own, bounded one: every origin is
 * its own key, and a busy afternoon must not grow it without limit.
 */
interface Held {
  readonly values: Map<string, { at: number; value: unknown }>;
  readonly inflight: Map<string, Promise<unknown>>;
  /** How many keys are kept; the least recently refreshed goes first. Absent: unbounded. */
  readonly limit?: number;
}

const corpusHeld: Held = { values: new Map(), inflight: new Map() };

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  return readThrough(corpusHeld, key, load);
}

async function readThrough<T>(
  held: Held,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const hit = held.values.get(key);
  const age = hit ? Date.now() - hit.at : Infinity;

  if (hit && age < FRESH_MS) return hit.value as T;

  const running = held.inflight.get(key);

  // **Stale, but usable: answer now and catch up behind the request.**
  // Measured against the live corpus: a cold `/discovery/candidates` takes
  // 6–7 seconds, and expiring a cache simply hands that wait to whoever
  // happens to arrive next. They did nothing to deserve it.
  if (hit && age < USABLE_MS) {
    if (!running) void refresh(held, key, load);
    return hit.value as T;
  }

  if (running) return running as Promise<T>;
  const reading = refresh(held, key, load);
  if (hit && age < STALE_IF_ERROR_MS) {
    return reading.catch((error: unknown) => {
      console.warn(
        `[atlas] serving a ${Math.round(age / 60_000)}-minute-old ${key} because Atlas did not answer (${isAtlasUnavailable(error) ? error.reason : "failed"})`,
      );
      return hit.value as T;
    });
  }
  return reading;
}

function refresh<T>(
  held: Held,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const started = load()
    .then((value) => {
      // Set anew rather than in place, so the key moves to the end: a bounded
      // store trims from the front, and the front is what nobody asked for
      // lately.
      held.values.delete(key);
      held.values.set(key, { at: Date.now(), value });
      if (held.limit) {
        while (held.values.size > held.limit) {
          held.values.delete(held.values.keys().next().value!);
        }
      }
      return value;
    })
    .finally(() => {
      held.inflight.delete(key);
    });
  held.inflight.set(key, started);
  // A background refresh that rejects must not become an unhandled rejection;
  // the stale value stays and the next reader tries again.
  started.catch(() => {});
  return started;
}

/** Forget everything. For tests, which share a module instance. */
export function forgetAtlasReads(): void {
  for (const held of [corpusHeld, distanceHeld]) {
    held.values.clear();
    held.inflight.clear();
  }
}

import type {
  CandidateDistance,
  DiscoveryCandidate,
  Place,
  PlaceDetail,
  SubjectComposition,
} from "./types";

/**
 * Every Place, behind the same short memory as the candidates read
 * (mission 845): a place page on production took 13–14 seconds to its first
 * byte on every visit, because it re-read the whole of `/places` each time
 * to give its "Keep exploring" cards their pictures.
 */
export async function listPlaces(): Promise<Place[]> {
  return cached("places", async () => {
    const response = await atlasFetch("/places");

    if (!response.ok) {
      throw new Error("Failed to load places.");
    }

    return (await response.json()) as Place[];
  });
}

export async function getPlace(id: string): Promise<Place> {
  const response = await atlasFetch(`/places/${id}`);

  if (!response.ok) {
    throw new Error("Failed to load place.");
  }

  return response.json();
}

/**
 * The Place Detail page's one real request — `place`, `relationships`, and
 * `sources` in a single round trip (`GET /places/:id/detail`; see that
 * route's own comment in `atlas/src/api/server.ts` for why this is a
 * separate, purpose-built composite rather than a change to `getPlace`
 * above). Returns `null` on a real 404 (no such place, or an archived one
 * — Atlas excludes archived entities from this route by default) so the
 * page can call Next.js's `notFound()` rather than rendering half a page;
 * any other failure still throws, same as every other function here.
 */
/**
 * Read once per request: the page's metadata and its body both ask, and the
 * second ask was a second full Atlas read.
 *
 * **And behind the same short memory as every other detail read** (P1
 * loading brief, 2026-11-17): measured on production, a place page was
 * 9–11 s to its first byte on *every* visit, the same place three times in a
 * row, because `/places/:id/detail` was asked again each time. A 404 is kept
 * too, as `getSubjectDetail` keeps one; a failure never is.
 */
export const getPlaceDetail = reactCache(
  (id: string): Promise<PlaceDetail | null> =>
    cached(`detail/places/${id}`, () => readPlaceDetail(id)),
);

async function readPlaceDetail(id: string): Promise<PlaceDetail | null> {
  const response = await atlasFetch(`/places/${id}/detail`);

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("Failed to load place detail.");
  }

  return response.json();
}

/**
 * **One subject, composed** — `GET /organizations/:id/detail` and
 * `GET /experiences/:id/detail` (Atlas 2846f50).
 *
 * The public read that replaced an admin token on the traveller page. Atlas
 * walks `offers`, `includes` and `hosts` two hops from the id and returns each
 * subject with its own facts, its own temporal claims and its own ADR 072
 * state — so Passport asks one question instead of downloading the corpus and
 * joining it by uuid.
 *
 * `on` is an explicit day (`YYYY-MM-DD`) the caller chose. Atlas answers
 * *does a claim it holds state that day?* with its own `claimCoversDay`;
 * Passport has no copy of that logic and must never grow one.
 *
 * `null` on a 404 — no such subject, or an id of a different kind — so the
 * caller can fall through rather than render half a page. Any other failure
 * throws, like every other function here.
 */
export async function getSubjectDetail(
  kind: "organizations" | "experiences" | "events",
  id: string,
  on?: string,
): Promise<SubjectComposition | null> {
  // A 404 is cached too, deliberately: a detail page tries several kinds and
  // the misses cost exactly as much as the hit.
  return cached(`detail/${kind}/${id}/${on ?? ""}`, () =>
    readSubjectDetail(kind, id, on),
  );
}

async function readSubjectDetail(
  kind: "organizations" | "experiences" | "events",
  id: string,
  on?: string,
): Promise<SubjectComposition | null> {
  const query = on ? `?on=${encodeURIComponent(on)}` : "";
  const response = await atlasFetch(
    `/${kind}/${encodeURIComponent(id)}/detail${query}`,
  );

  if (response.status === 404 || response.status === 400) {
    return null;
  }

  if (!response.ok) {
    throw new Error("Failed to load subject detail.");
  }

  return response.json();
}

/**
 * Everything Discover may consider, across every entity kind.
 *
 * Replaces `listPlaces()` as Discover's source. `listPlaces` stays exactly as
 * it was — `/places` and the place detail pages still use it, and this changes
 * only what Discover consumes.
 */
export async function listDiscoveryCandidates(
  /**
   * **A child's age in years, where somebody has actually said one.**
   *
   * Atlas answers `?childAge=N` by adding `suitability.forAge` to every
   * candidate — its own verdict, with the statements behind it. Passport does
   * not compute that and must not: the whole point is that Atlas states
   * whether a five-year-old is admitted, and Passport repeats it.
   *
   * Cached per age, because a corpus read is 6–7 seconds and the answer for a
   * five-year-old is a different corpus from the answer for anybody else.
   * Omitted entirely when nobody has said an age — **not defaulted to five**,
   * which would be Passport inventing the one fact this exists to carry.
   */
  childAge?: number,
  /**
   * **The day somebody picked**, `YYYY-MM-DD`. Atlas answers `?on=` with
   * `schedule.onDate` per candidate — whether stated hours, a stated season or
   * a held interval cover that day — so "closed Mondays" and "closed for the
   * season" come from Atlas rather than from a Passport guess. Omitted when
   * no day was chosen.
   */
  on?: string,
): Promise<DiscoveryCandidate[]> {
  const asked =
    typeof childAge === "number" &&
    Number.isInteger(childAge) &&
    childAge >= 0 &&
    childAge <= 17
      ? childAge
      : undefined;
  const day = on && /^\d{4}-\d{2}-\d{2}$/.test(on) ? on : undefined;
  const params = new URLSearchParams();
  if (asked !== undefined) params.set("childAge", String(asked));
  if (day) params.set("on", day);
  const query = params.toString();
  return cached(
    query ? `discovery/candidates?${query}` : "discovery/candidates",
    () => readDiscoveryCandidates(query),
  );
}

async function readDiscoveryCandidates(
  query: string,
): Promise<DiscoveryCandidate[]> {
  const response = await atlasFetch(
    query ? `/discovery/candidates?${query}` : "/discovery/candidates",
  );
  if (!response.ok) {
    // A refusal is not an absence. Every October surface used to `.catch()`
    // this into `[]`, so a wrong service token rendered as "nothing is on".
    const failure = describeAtlasFailure(response.status);
    if (failure) throw failure;
    throw new Error(
      `Atlas discovery candidates request failed: ${response.status}`,
    );
  }
  const body = (await response.json()) as { candidates: DiscoveryCandidate[] };
  return body.candidates;
}

/** Atlas's distance reading for every candidate it could place, by id. */
export interface DiscoveryDistances {
  readonly withinKm: number;
  readonly distances: Readonly<Record<string, CandidateDistance>>;
}

/**
 * **How far everything Atlas could place is from one origin** — ADR 094.
 *
 * `unplaced=drop` because a subject Atlas cannot place must never read as
 * nearby; `beyond=flag` so the far ones still arrive, marked `within: false`,
 * for the clearly labelled "beyond" shelf. Only the id and the reading are
 * kept: the corpus itself is already in the page.
 *
 * The origin is rounded to two decimals (~1 km) before it is sent — the same
 * precision `blunt()` applies in the browser and Atlas applies on receipt — so
 * nothing finer than a town block ever leaves Passport, and the cache key is
 * the same for everybody in that block.
 *
 * Held like the corpus, with the same three ages. Before mission 1359 this
 * reading expired flat at ten minutes, so the next person at that town paid
 * Atlas's whole per-origin composition again — 2.2–5.2 s warm and 12.6 s on a
 * cold Atlas, measured on production 2026-12-02 — every ten minutes, for
 * every town. Now the held reading answers at once and the refresh runs
 * behind it; only the first reader of a town on a cold instance waits.
 */
export async function listDiscoveryDistances(
  latitude: number,
  longitude: number,
  withinKm: number,
): Promise<DiscoveryDistances> {
  const lat = Math.round(latitude * 100) / 100;
  const lng = Math.round(longitude * 100) / 100;
  const km = Math.round(withinKm);
  const query = `lat=${lat}&lng=${lng}&withinKm=${km}&unplaced=drop&beyond=flag`;
  return readThrough(distanceHeld, query, async () => {
    const response = await atlasFetch(`/discovery/candidates?${query}`);
    if (!response.ok) {
      const failure = describeAtlasFailure(response.status);
      if (failure) throw failure;
      throw new Error(`Atlas distance request failed: ${response.status}`);
    }
    const body = (await response.json()) as {
      candidates: Pick<DiscoveryCandidate, "id" | "distance">[];
    };
    const distances: Record<string, CandidateDistance> = {};
    for (const candidate of body.candidates) {
      if (candidate.distance) distances[candidate.id] = candidate.distance;
    }
    const value: DiscoveryDistances = { withinKm: km, distances };
    return value;
  });
}

/** Forty-eight origins: every town in the Okanagan twice over, not a map of everyone. */
const DISTANCE_CACHE_SIZE = 48;
const distanceHeld: Held = {
  values: new Map(),
  inflight: new Map(),
  limit: DISTANCE_CACHE_SIZE,
};

/**
 * **Discovery candidates, or the reason there are none.**
 *
 * Every October surface used to write `listDiscoveryCandidates().catch(() => [])`,
 * which turned four different failures — no service token, a refused token,
 * Atlas not configured, Atlas not answering — into the same empty array. The
 * page then said *"Nothing Passport knows about is on tonight. That is most
 * nights."* over a corpus of two and a half thousand things, and it said it
 * calmly, which is what made it dangerous.
 *
 * An empty corpus and an unanswered question are different answers and this
 * returns them differently. The operator's detail — which secret is wrong —
 * goes to the server log, never to the page: a visitor must not be shown the
 * name of a credential.
 */
export async function discoveryCandidates(): Promise<{
  readonly candidates: DiscoveryCandidate[];
  /** Absent when Atlas answered, whatever it answered with. */
  readonly outage?: AtlasFailure;
}> {
  try {
    return { candidates: await listDiscoveryCandidates() };
  } catch (error) {
    const outage = isAtlasUnavailable(error) ? error.reason : "unreachable";
    console.error(
      `[atlas] discovery candidates unavailable (${outage}):`,
      error instanceof Error ? error.message : error,
    );
    return { candidates: [], outage };
  }
}

/**
 * **Whether this instance holds a usable copy of the discovery corpus**
 * (M1834) — the plain read, no age and no day, younger than `USABLE_MS`. The
 * October slice store asks before it computes a shared slice: an instance
 * that holds the corpus cuts one in milliseconds, and one that does not
 * would read 11 MB from Atlas first, which is the stall the store exists to
 * avoid. Says nothing about whether the copy is fresh; a stale-but-usable
 * copy is refreshed behind the next reader exactly as before.
 */
export function holdsDiscoveryCandidates(): boolean {
  const hit = corpusHeld.values.get("discovery/candidates");
  return hit !== undefined && Date.now() - hit.at < USABLE_MS;
}

export interface AtlasRegion {
  id: string;
  name: string;
}

/**
 * The Regions Atlas holds, by id and name.
 *
 * Server-only: it goes through Atlas's admin route because Atlas publishes no
 * traveller-facing regions endpoint yet, and `ADMIN_TOKEN` must not reach a
 * browser. Read here rather than configured so that Passport never hardcodes a
 * region's uuid or its name — Atlas stays the authority on what a Region is and
 * what it is called.
 *
 * Returns `[]` when Atlas is unreachable or unconfigured, which resolves to no
 * scope: the whole corpus, exactly as before scoping existed. Falling back to
 * *everything* is right and falling back to *a guess* would not be.
 */
export async function listRegions(): Promise<AtlasRegion[]> {
  const token = process.env.ADMIN_TOKEN;
  if (!token) return [];
  try {
    // **Remembered like the corpus is.** This was a request to Atlas on every
    // single Discovery view — on the page's critical path, uncached, with the
    // same two-minute timeout as the corpus read. Regions change when somebody
    // adds one, not between page views. A failure is still `[]` and still not
    // stored (`cached` keeps successes only), so an Atlas that is down is
    // never remembered as "no regions".
    return await cached("admin/regions", async () => {
      const response = await atlasFetch("/admin/regions", {
        headers: atlasAuthHeaders({ "x-admin-token": token }),
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`regions ${response.status}`);
      const body = (await response.json()) as { regions?: AtlasRegion[] };
      return (body.regions ?? []).map((r) => ({ id: r.id, name: r.name }));
    });
  } catch {
    return [];
  }
}
