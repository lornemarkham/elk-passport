import "server-only";
import { FILMS, type ChristmasFilm } from "../movies";
import type { Availability } from "./model";
import { fetchAvailability } from "./tmdb";

/**
 * **The availability service.** Reads Canadian availability for films, keeps
 * each answer for six hours, and never invents one.
 *
 * - No `TMDB_API_KEY`: every film is `unknown`, and nothing is requested.
 * - A failed lookup keeps the last good answer (its own `checkedAt` tells the
 *   page how old it is) and tries again in five minutes.
 * - The page waits at most `DEADLINE_MS`; films still being asked about
 *   render as `unknown` this time and are answered from the cache next time.
 *
 * The cache is per server instance (memory): it only saves requests. The
 * `checkedAt` on each answer is when TMDB was asked, not when it was served.
 */
const TTL_MS = 6 * 3_600_000;
const RETRY_MS = 5 * 60_000;
const DEADLINE_MS = 3000;
const CONCURRENCY = 8;

interface Entry {
  value?: Availability;
  /** When to ask again. */
  next: number;
  inflight?: Promise<void>;
}

const entries = new Map<string, Entry>();
const tmdbIds = new Map<string, number>();
let active = 0;
const waiting: (() => void)[] = [];

async function slot<T>(run: () => Promise<T>): Promise<T> {
  if (active >= CONCURRENCY) await new Promise<void>((r) => waiting.push(r));
  active++;
  try {
    return await run();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

function refresh(
  film: ChristmasFilm,
  key: string,
  entry: Entry,
): Promise<void> {
  entry.inflight ??= slot(async () => {
    try {
      const { tmdbId, availability } = await fetchAvailability(
        film,
        key,
        new Date(),
        fetch,
        tmdbIds.get(film.id),
      );
      if (tmdbId !== undefined) tmdbIds.set(film.id, tmdbId);
      entry.value = availability;
      entry.next = Date.now() + TTL_MS;
    } catch {
      entry.next = Date.now() + RETRY_MS;
    } finally {
      entry.inflight = undefined;
    }
  });
  return entry.inflight;
}

const unknown = (filmId: string): Availability => ({
  filmId,
  status: "unknown",
  offers: [],
});

export const streamingConfigured = () => Boolean(process.env.TMDB_API_KEY);

/** Availability for these films, by film id. Always answers every film. */
export async function availabilityFor(
  films: readonly ChristmasFilm[] = FILMS,
): Promise<Map<string, Availability>> {
  const key = process.env.TMDB_API_KEY;
  const out = new Map<string, Availability>();
  if (!key) {
    for (const f of films) out.set(f.id, unknown(f.id));
    return out;
  }
  const pending: Promise<void>[] = [];
  for (const f of films) {
    const entry = entries.get(f.id) ?? { next: 0 };
    entries.set(f.id, entry);
    if (Date.now() >= entry.next) pending.push(refresh(f, key, entry));
  }
  if (pending.length)
    await Promise.race([
      Promise.allSettled(pending),
      new Promise((r) => setTimeout(r, DEADLINE_MS)),
    ]);
  for (const f of films)
    out.set(f.id, entries.get(f.id)?.value ?? unknown(f.id));
  return out;
}
