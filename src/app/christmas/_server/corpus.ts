import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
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
 * stored it whole, and production's slice did not fit. Each piece carries a
 * stamp of the whole slice it was cut from; pieces from two different fills
 * are never stitched together. Ten minutes fresh, served stale while it
 * refreshes. An outage is thrown, so it is never stored. Only on Vercel:
 * locally and in the suites the page reads exactly as before.
 */
// Overridable only so the stitching can be exercised on a small corpus.
const PIECE = Number(process.env.CHRISTMAS_SLICE_PIECE) || SLICE_PIECE;

type SliceAsk = Pick<Ask, "at" | "km" | "ages" | "from" | "to">;

/**
 * **What this instance computed for the Data Cache**, counted so the page
 * can say what a request paid for (`read`, after October's M1832 note).
 * Shared by concurrent requests on one instance, so a count is approximate.
 */
const made = { pieces: 0, corpusVia: "", pools: 0, poolMs: 0 };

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

const sharedPiece = unstable_cache(
  async (ask: SliceAsk, piece: number) => {
    const slice = await slicedPoolOnce(ask);
    made.pieces += 1;
    const stamp = createHash("sha1")
      .update(slice.map((e) => e.id).join("\n"))
      .digest("hex");
    return {
      stamp,
      pieces: Math.max(1, Math.ceil(slice.length / PIECE)),
      items: slice.slice(piece * PIECE, (piece + 1) * PIECE),
    };
  },
  ["christmas-slice-piece-m1225"],
  { revalidate: 600 },
);

async function sharedSlice(ask: SliceAsk): Promise<Experience[] | null> {
  const first = await sharedPiece(ask, 0);
  const rest = await Promise.all(
    Array.from({ length: first.pieces - 1 }, (_, i) => sharedPiece(ask, i + 1)),
  );
  if (rest.some((r) => r.stamp !== first.stamp)) return null;
  return [first, ...rest].flatMap((r) => r.items);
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
    try {
      after(() => sharedSlice(key).catch(() => undefined));
    } catch {
      // Outside a request (a script): nothing to warm.
    }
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

/** A read that is still Atlas's to give: let it finish and be kept. */
function keep(read: Promise<unknown>) {
  try {
    after(() => read.catch(() => undefined));
  } catch {
    // Outside a request (a script): nothing to keep.
  }
}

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
  try {
    const shared = await sharedSlice(key);
    // Pieces from two fills: read once, directly, rather than mix them. Said,
    // because that read is a cold Atlas corpus read for whoever asked
    // (M1518: a day's second read on production took 45 s, its first 28 s).
    if (!shared) {
      console.warn(
        "[christmas] shared slice pieces are from two fills, reading directly:",
        JSON.stringify(sliceKey(ask)),
      );
      return direct("pieces from two fills");
    }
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
          : ""),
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
