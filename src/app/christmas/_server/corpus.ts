import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { behindWithWrites, keepWrites } from "@/lib/data/heldWrites";
import { listDiscoveryDistances } from "@/lib/data/atlas-repo";
import { discoveryPageCandidates } from "@/lib/discovery/corpus";
import { isAtlasUnavailable, type AtlasFailure } from "@/lib/data/atlasAuth";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import type { Experience } from "@/domain/experience/types";
import { townById } from "@/domain/discovery/towns";
import {
  askedDay,
  findsIn,
  youngest,
  type Ask,
  type Find,
} from "@/domain/christmas/discover";
import {
  answerWithin,
  christmasSlice,
  rangeKey,
  READING_KM,
  SLICE_PIECE,
  sliceKey,
  tonightKey,
} from "@/domain/christmas/slice";

/**
 * **Christmas reads Atlas the way Discovery does** — the same cached corpus
 * read (`listDiscoveryCandidates`, with `childAge` and `on` only when somebody
 * said them), the same distance reading from a town (ADR 094), the same
 * mapper. Christmas adds no Atlas call of its own and keeps no copy: what it
 * shows is Atlas's answer, read through `findsIn`.
 */
export async function christmasFinds(
  ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">,
  today: string,
): Promise<{
  readonly finds: Find[];
  /** The whole pool, measured from the town: dinner is not a Christmas find. */
  readonly experiences: Experience[];
  readonly outage?: AtlasFailure;
  /** How the corpus was come by, where it was the shared plain read. */
  readonly corpusVia?: string;
}> {
  const { experiences, outage, corpusVia } = await christmasPool(ask);
  return {
    finds: findsIn(experiences, today, new Date()),
    experiences,
    ...(outage ? { outage } : {}),
    ...(corpusVia ? { corpusVia } : {}),
  };
}

/**
 * **The whole Atlas pool, measured from a town** — the same cached read the
 * Christmas pages make, before it is narrowed to Christmas finds. The
 * planner needs the rest of it too: a dinner or a movie is not a Christmas
 * thing, and is still Atlas's to answer (`planItinerary`).
 */
export async function christmasPool(
  ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">,
): Promise<{
  readonly experiences: Experience[];
  readonly outage?: AtlasFailure;
  /** How the corpus was come by, where it was the shared plain read. */
  readonly corpusVia?: string;
}> {
  const fullAsk = { ...ask, themes: [], budget: "any" as const };
  try {
    const town = townById(ask.at);
    // The plain corpus (no age, no day) comes through Discovery's shared
    // store on Vercel (M1878): a cold instance stitches it from the Data
    // Cache in a second or two instead of asking Atlas for all of it
    // (QA-413064d86bf806d3). An age or a day is Atlas's own read, as before.
    const [corpus, distances] = await Promise.all([
      discoveryPageCandidates(youngest(fullAsk), askedDay(fullAsk)),
      town
        ? listDiscoveryDistances(
            town.latitude,
            town.longitude,
            READING_KM,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    const experiences = corpus.candidates.map((c) => {
      const e = candidateToExperience(c);
      const reading = distances?.distances[c.id];
      return reading ? { ...e, distance: reading } : e;
    });
    return {
      experiences,
      ...(corpus.via ? { corpusVia: corpus.via } : {}),
    };
  } catch (error) {
    const outage = isAtlasUnavailable(error) ? error.reason : "unreachable";
    console.error(
      `[atlas] christmas candidates unavailable (${outage}):`,
      error instanceof Error ? error.message : error,
    );
    return { experiences: [], outage };
  }
}

/** Atlas did not answer: said, never cached as "nothing is on". */
class PoolOutage extends Error {
  constructor(readonly reason: AtlasFailure) {
    super(reason);
  }
}

/**
 * **The Christmas page's slice, shared between server instances** (M1225).
 * Every read above is cached in one instance's memory, and production runs
 * many: measured on gohaveaday.com, `/christmas` finished streaming in 2 s
 * on a warm instance and in 27 s on a cold one, and an event page took 12–55
 * s, because a cold instance waits on the whole Atlas corpus (6 MB). The
 * slice is what the page keeps of it (`christmasSlice`); it is stored in the
 * Data Cache in pieces of `PIECE` subjects, because one entry holds at most
 * 2 MB and Vercel silently declines anything larger — the first version
 * stored it whole, and production's slice did not fit. Pieces are keyed by
 * the stamp of the slice they were cut from and read through a ten-minute
 * index (below), so two fills are never stitched. An outage is thrown, so it
 * is never stored. Only on Vercel:
 * locally and in the suites the page reads exactly as before.
 */
// Overridable only so the stitching can be exercised on a small corpus.
const PIECE = Number(process.env.CHRISTMAS_SLICE_PIECE) || SLICE_PIECE;

type SliceAsk = Pick<Ask, "at" | "km" | "ages" | "from" | "to">;

/** Tag for the server log (`[christmas] held N cache writes…`). */
const LABEL = "christmas";

/**
 * **What this instance computed for the Data Cache**, counted so the page
 * can say what a request paid for (`read`, after October's M1832 note).
 * Shared by concurrent requests on one instance, so a count is approximate.
 */
const made = { index: 0, pieces: 0, corpusVia: "", pools: 0, poolMs: 0 };

async function slicedPool(ask: SliceAsk): Promise<Experience[]> {
  const since = performance.now();
  const { experiences, outage, corpusVia } = await christmasPool(ask);
  if (outage) throw new PoolOutage(outage);
  made.corpusVia = corpusVia ?? "Atlas directly";
  const town = townById(ask.at);
  const slice = christmasSlice(
    experiences,
    town ? { latitude: town.latitude, longitude: town.longitude } : undefined,
    ask.km,
  );
  made.pools += 1;
  made.poolMs += performance.now() - since;
  return slice;
}

/**
 * **One slice computation per fill, not one per piece**
 * (QA-3f3372fb4d4ec023, M1946). Each stored piece is its own cache entry,
 * and a town with nothing stored filled every one of them by recomputing the
 * whole pool — ten thousand subjects mapped, measured and cut — once per
 * piece: on production a Lake Country arrival filled 10 pieces in 32 s, and
 * a "Within 20 km" asked on another instance meanwhile waited 57 s (Sicamous)
 * to 81 s (Langley), past the journey robot's 15 s, so the customer went on
 * reading the 30 km answer. The pieces of one fill now share the one
 * computation, held briefly after it settles so the pieces asked just after
 * the first one find it. A failure is never held.
 */
const POOL_HOLD_MS = 60_000;
const pools = new Map<string, { at: number; pool: Promise<Experience[]> }>();

export function slicedPoolOnce(
  ask: SliceAsk,
  compute: (ask: SliceAsk) => Promise<Experience[]> = slicedPool,
): Promise<Experience[]> {
  const now = Date.now();
  for (const [id, held] of pools) {
    if (now - held.at > POOL_HOLD_MS) pools.delete(id);
  }
  const id = JSON.stringify(ask);
  const held = pools.get(id);
  if (held) return held.pool;
  const pool = compute(ask);
  pools.set(id, { at: now, pool });
  pool.catch(() => {
    if (pools.get(id)?.pool === pool) pools.delete(id);
  });
  return pool;
}

/**
 * **How the pieces are kept** (M1834's pattern for October, from what its
 * read note said in production on 2026-12-14: `direct in 35.4 s, pieces from
 * two fills`, and `memory, 644 s old, refreshing` answers at 11–13 s). A
 * piece is keyed by the **stamp** of the slice it was cut from and never
 * changes (`revalidate: false`); a small **index** per ten-minute bucket and
 * ask names the stamp and the piece count, so a reader can only ever stitch
 * one fill. Before, every piece went stale at ten minutes together: whoever
 * found them stale recomputed and rewrote all of them in the request, two
 * instances' writes interleaved, and the next cold reader found two stamps
 * and paid the direct Atlas read as the fallback.
 *
 * An index is cut, in the foreground, only where that is cheap: the plain
 * ask (no age, no day), whose pool is Discovery's shared store. An age or a
 * day is Atlas's own 20–30 s read, so a reader takes the newest index of the
 * last `LOOKBACK` buckets instead and the current bucket is cut behind the
 * answer. Only when no bucket of that hour has an index does it cut one
 * itself, once. An outage is thrown, so it is never stored.
 */
export const BUCKET_MS = 600_000;
export const LOOKBACK = 6;

/** This ask's cut is Atlas's own long read, and was not asked for here. */
class ColdInstance extends Error {
  constructor() {
    super("cold instance");
  }
}

/** The slice this instance cuts is not the one the index names. */
class StampMoved extends Error {
  constructor() {
    super("stamp moved");
  }
}

/** The plain ask's pool is Discovery's shared store: cheap to cut. */
const cheap = (ask: SliceAsk) =>
  ask.ages.length === 0 && ask.from === undefined;

/** The content stamp, paid once per computed slice (the held array). */
const stamps = new WeakMap<Experience[], string>();
function stampOf(slice: Experience[]): string {
  let stamp = stamps.get(slice);
  if (!stamp) {
    stamp = createHash("sha1").update(JSON.stringify(slice)).digest("hex");
    stamps.set(slice, stamp);
  }
  return stamp;
}

/** Asks whose long cut is allowed now (the last resort, or behind the answer). */
const forcing = new Map<string, number>();
/** Atlas would not answer a cut: asked once per few seconds, not per bucket. */
const refused = new Map<string, { at: number; error: PoolOutage }>();
/** Current buckets already being cut behind an answer, per instance. */
const refreshed = new Set<string>();

async function cut(ask: SliceAsk) {
  const id = JSON.stringify(ask);
  const no = refused.get(id);
  if (no && Date.now() - no.at < 5_000) throw no.error;
  if (!cheap(ask) && !forcing.get(id)) throw new ColdInstance();
  try {
    const slice = await slicedPoolOnce(ask);
    return { stamp: stampOf(slice), slice };
  } catch (error) {
    if (error instanceof PoolOutage) refused.set(id, { at: Date.now(), error });
    throw error;
  }
}

const sharedIndex = unstable_cache(
  async (ask: SliceAsk, bucket: number) => {
    const { stamp, slice } = await cut(ask);
    made.index += 1;
    return {
      bucket,
      stamp,
      pieces: Math.max(1, Math.ceil(slice.length / PIECE)),
    };
  },
  ["christmas-slice-index-m1834"],
  { revalidate: false },
);

const sharedPiece = unstable_cache(
  async (ask: SliceAsk, stamp: string, piece: number) => {
    const fresh = await cut(ask);
    if (fresh.stamp !== stamp) throw new StampMoved();
    made.pieces += 1;
    return fresh.slice.slice(piece * PIECE, (piece + 1) * PIECE);
  },
  ["christmas-slice-piece-m1834"],
  { revalidate: false },
);

async function stitch(ask: SliceAsk, bucket: number): Promise<Experience[]> {
  const index = await sharedIndex(ask, bucket);
  const pieces = await Promise.all(
    Array.from({ length: index.pieces }, (_, i) =>
      sharedPiece(ask, index.stamp, i),
    ),
  );
  return pieces.flat();
}

/** Let this ask's long cut run, for the duration of `run`. */
async function allowed<T>(ask: SliceAsk, run: () => Promise<T>): Promise<T> {
  const id = JSON.stringify(ask);
  forcing.set(id, (forcing.get(id) ?? 0) + 1);
  try {
    return await run();
  } finally {
    const left = (forcing.get(id) ?? 1) - 1;
    if (left > 0) forcing.set(id, left);
    else forcing.delete(id);
  }
}

/** The newest slice this instance can stitch, and how it came. */
async function sharedSlice(
  ask: SliceAsk,
): Promise<{ slice: Experience[]; back: number; forced: boolean }> {
  const now = Math.floor(Date.now() / BUCKET_MS);
  let outage: PoolOutage | undefined;
  for (let back = 0; back <= LOOKBACK; back += 1) {
    try {
      const slice = await stitch(ask, now - back);
      // An older index served: cut this bucket's behind the answer.
      if (back > 0) refreshBehind(ask, now);
      return { slice, back, forced: false };
    } catch (error) {
      if (error instanceof PoolOutage) outage = error;
      else if (!(error instanceof ColdInstance || error instanceof StampMoved))
        throw error;
    }
  }
  if (outage) throw outage;
  return {
    slice: await allowed(ask, () => stitch(ask, now)),
    back: 0,
    forced: true,
  };
}

/** The current bucket's index, cut after the answer is sent, once per instance. */
function refreshBehind(ask: SliceAsk, bucket: number) {
  if (cheap(ask)) return;
  const id = `${bucket}:${JSON.stringify(ask)}`;
  if (refreshed.has(id)) return;
  refreshed.add(id);
  behindWithWrites(
    () =>
      allowed(ask, () => stitch(ask, bucket)).then(
        () => undefined,
        () => refreshed.delete(id),
      ),
    LABEL,
  );
}

/** Town and day already warmed by this instance, and when. */
const warmed = new Map<string, number>();

/**
 * **Tonight's slice, filled after this answer is sent** (`tonightKey`): the
 * first "Tonight" of the day reads it warm instead of waiting on Atlas.
 * The undated slice a weekend or other range reads is warmed too
 * (`rangeKey`) when the page opens on one day. Once per town, day and ages
 * per instance every ten minutes; a slice
 * already in the Data Cache costs one cache read. Never in the way of the
 * answer: any failure here is the Tonight visitor's ordinary cold read.
 */
function warmTonight(ask: SliceAsk, today: string) {
  for (const key of [tonightKey(ask, today), rangeKey(ask)]) {
    if (!key) continue;
    const id = JSON.stringify(key);
    const now = Date.now();
    if (now - (warmed.get(id) ?? 0) < 600_000) continue;
    warmed.set(id, now);
    behindWithWrites(() => sharedSlice(key), LABEL);
  }
}

/** The page's answer, and the age it could not yet check, where it could not. */
type PageFinds = Awaited<ReturnType<typeof christmasFinds>> & {
  /**
   * The youngest age said, where Atlas's verdict for it was not back in time
   * (`AGE_WAIT_MS`): nothing in this answer is set aside for that age.
   */
  readonly ageUnchecked?: number;
  /**
   * The single day asked, where Atlas's reading of it was not back in time
   * (`DAY_WAIT_MS`): only finds with their own dates are offered as on.
   */
  readonly dayUnchecked?: string;
  /**
   * **How this answer was come by, for the page to print** (hidden,
   * `data-christmas-read`): `shared in X s` (the Data Cache slice), with how
   * many pieces this request filled and where their corpus came from, or
   * `direct in X s` and why. Only on Vercel.
   */
  readonly read?: string;
};

/**
 * **How long a page waits for Atlas's verdict on an age** (QA-dca7ad3551639201).
 * Each youngest age is its own Atlas corpus read, measured at 23–29 s cold
 * on production (2026-12-07), when the same page without an age read in 1–6
 * s. A family that set ages, free and two hours waited that long with the
 * address unchanged, gave up, and went on reading the unbounded answer:
 * light-ups 66 and 90 km away. Past this wait the page answers without the
 * age verdict, says so, and the verdict keeps filling for the next look.
 */
export const AGE_WAIT_MS = 6_000;

/**
 * **How long a page waits for Atlas's reading of a single day**
 * (QA-87b3740486a25462). A day is its own Atlas corpus read, like an age:
 * on production (2026-12-09) a desktop customer chose Tonight and then
 * "Within 10 km", the page stayed dimmed on the old answer past the journey
 * robot's 15 s for each, the address never changed, and they went on reading
 * every date and every distance. `warmTonight` fills Tonight behind the first
 * page, but not before a quick customer asks. Past this wait the page
 * answers from the undated slice — every event still filtered by its own
 * dates, so the answer is a subset of the full one (Tonight drops what is
 * unconfirmed) — says so, and the day keeps filling for the next look.
 */
export const DAY_WAIT_MS = AGE_WAIT_MS;

/**
 * **`christmasFinds` for the Christmas page itself**: the same finds and the
 * restaurants within reach, read through the shared slice on Vercel. Its
 * `experiences` hold only those — the page reads nothing else from them.
 * With `boundAge`, an age's verdict is waited for only `AGE_WAIT_MS`
 * (`ageUnchecked` says when it was not). The age-less read it falls back on
 * starts alongside the aged one, not after the wait: on production
 * (2026-12-08) a cold family ask streamed its finder at 29–58 s, the wait and
 * then a cold age-less day read of its own (23.7 s measured), and a warm
 * age-less day still cost the whole wait. Whichever read did not answer is
 * kept behind the response — the verdict for the next look, or the age-less
 * slice warm for the next cold age. With `boundDay`, a single day's reading
 * is waited for only `DAY_WAIT_MS` the same way (`dayUnchecked`).
 */
export async function christmasPageFinds(
  ask: SliceAsk,
  today: string,
  options: { readonly boundAge?: boolean; readonly boundDay?: boolean } = {},
): Promise<PageFinds> {
  const read = (a: SliceAsk) =>
    process.env.VERCEL ? sharedFinds(a, today) : christmasFinds(a, today);
  if (process.env.VERCEL) warmTonight(ask, today);
  const full = { ...ask, themes: [], budget: "any" as const };
  const age = options.boundAge ? youngest(full) : undefined;
  const day = options.boundDay ? askedDay(full) : undefined;
  if (age === undefined && day === undefined) return read(ask);
  const asked = read(ask);
  // Without the age: the day still read (M1506). Without the day as well:
  // the undated slice, the one every first look reads, the finds still cut
  // to the days in the hand. Whichever is back when the wait is over answers,
  // the day kept where it can be.
  const ageless =
    age !== undefined ? settles(read({ ...ask, ages: [] })) : null;
  const undated =
    day !== undefined
      ? read(withoutDays(age !== undefined ? { ...ask, ages: [] } : ask))
      : null;
  // Not the answer when the verdict is in time: never an unhandled failure.
  ageless?.read.catch(() => undefined);
  undated?.catch(() => undefined);
  const wait = Math.max(
    age !== undefined ? AGE_WAIT_MS : 0,
    day !== undefined ? DAY_WAIT_MS : 0,
  );
  const fallback = async (): Promise<PageFinds> => {
    if (ageless && (ageless.done() || !undated)) {
      if (undated) keep(undated);
      return { ...(await ageless.read), ageUnchecked: age! };
    }
    if (ageless) keep(ageless.read);
    return {
      ...(await undated!),
      ...(age !== undefined ? { ageUnchecked: age } : {}),
      dayUnchecked: day!,
    };
  };
  const { value, late } = await answerWithin(asked, wait, fallback);
  if (late) keep(asked);
  else {
    if (ageless) keep(ageless.read);
    if (undated) keep(undated);
  }
  return value;
}

/** The ask without its days: the slice Atlas answers without `on`. */
function withoutDays(ask: SliceAsk): SliceAsk {
  const { from: _from, to: _to, ...rest } = ask;
  return rest;
}

/** A read, and whether it has already answered (successfully). */
function settles<T>(read: Promise<T>) {
  let ok = false;
  read.then(
    () => (ok = true),
    () => undefined,
  );
  return { read, done: () => ok };
}

/**
 * A read that is still Atlas's to give: let it finish and be kept, and its
 * Data Cache writes land (M2069, October's M2039 hold).
 */
const keep = (read: Promise<unknown>) => keepWrites(read, LABEL);

const seconds = (since: number) =>
  `${((performance.now() - since) / 1000).toFixed(1)} s`;

async function sharedFinds(ask: SliceAsk, today: string): Promise<PageFinds> {
  const since = performance.now();
  const before = made.pieces;
  const poolsBefore = made.pools;
  const poolMsBefore = made.poolMs;
  const direct = async (why: string): Promise<PageFinds> => {
    const { corpusVia, ...finds } = await christmasFinds(ask, today);
    return {
      ...finds,
      read: `direct in ${seconds(since)}, ${why}; corpus ${corpusVia ?? "from Atlas directly"}`,
    };
  };
  const key = sliceKey(ask);
  // The plain corpus is asked for here, outside the slice's own cache, and
  // not awaited: Next bypasses the Data Cache for an `unstable_cache` called
  // inside another one (`isNestedUnstableCache`), so a store read made only
  // from inside `sharedPiece` found no index and read Atlas (21 s on a cold
  // local instance, M1879). Started here, it stitches the Data Cache, and the
  // read inside joins it (`sharedSlice`'s fill under way, then its memory).
  if (key.ages.length === 0 && key.from === undefined) {
    discoveryPageCandidates().catch(() => undefined);
  }
  // The page streams this answer behind `Suspense`, so the index and pieces
  // it fills are queued after the shell went out, where Next hands nothing
  // to `waitUntil`: held open here until they land (M2069, after M2039).
  const reading = sharedSlice(key);
  keep(reading);
  try {
    const { slice: shared, back, forced } = await reading;
    // One slice serves every How far; the dining is cut to this one.
    const town = townById(ask.at);
    const experiences = christmasSlice(
      shared,
      town ? { latitude: town.latitude, longitude: town.longitude } : undefined,
      ask.km,
    );
    const filled = made.pieces - before;
    const computed = made.pools - poolsBefore;
    const computedMs = made.poolMs - poolMsBefore;
    return {
      finds: findsIn(experiences, today, new Date()),
      experiences,
      read:
        `shared in ${seconds(since)}` +
        (filled > 0
          ? `, ${filled} piece${filled > 1 ? "s" : ""} filled; corpus ${made.corpusVia}`
          : "") +
        (computed > 0
          ? `; slice computed ${computed}× in ${(computedMs / 1000).toFixed(1)} s`
          : "") +
        (forced ? "; filled by a cold instance" : "") +
        (back ? `; index ${back} bucket${back > 1 ? "s" : ""} back` : ""),
    };
  } catch (error) {
    if (error instanceof PoolOutage) {
      return {
        finds: [],
        experiences: [],
        outage: error.reason,
        read: `outage in ${seconds(since)}`,
      };
    }
    const why = error instanceof Error ? error.message : String(error);
    console.warn(
      "[christmas] shared slice unavailable, reading directly:",
      why,
    );
    return direct(why);
  }
}
