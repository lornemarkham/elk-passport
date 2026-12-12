import "server-only";
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { after } from "next/server";
import {
  listDiscoveryCandidates,
  listDiscoveryDistances,
} from "@/lib/data/atlas-repo";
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
}> {
  const { experiences, outage } = await christmasPool(ask);
  return {
    finds: findsIn(experiences, today, new Date()),
    experiences,
    ...(outage ? { outage } : {}),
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
}> {
  const fullAsk = { ...ask, themes: [], budget: "any" as const };
  try {
    const town = townById(ask.at);
    const [candidates, distances] = await Promise.all([
      listDiscoveryCandidates(youngest(fullAsk), askedDay(fullAsk)),
      town
        ? listDiscoveryDistances(
            town.latitude,
            town.longitude,
            READING_KM,
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    const experiences = candidates.map((c) => {
      const e = candidateToExperience(c);
      const reading = distances?.distances[c.id];
      return reading ? { ...e, distance: reading } : e;
    });
    return { experiences };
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

async function slicedPool(ask: SliceAsk): Promise<Experience[]> {
  const { experiences, outage } = await christmasPool(ask);
  if (outage) throw new PoolOutage(outage);
  const town = townById(ask.at);
  return christmasSlice(
    experiences,
    town ? { latitude: town.latitude, longitude: town.longitude } : undefined,
    ask.km,
  );
}

const sharedPiece = unstable_cache(
  async (ask: SliceAsk, piece: number) => {
    const slice = await slicedPool(ask);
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
 * slice warm for the next cold age.
 */
export async function christmasPageFinds(
  ask: SliceAsk,
  today: string,
  options: { readonly boundAge?: boolean } = {},
): Promise<PageFinds> {
  const read = (a: SliceAsk) =>
    process.env.VERCEL ? sharedFinds(a, today) : christmasFinds(a, today);
  if (process.env.VERCEL) warmTonight(ask, today);
  const age = youngest({ ...ask, themes: [], budget: "any" });
  if (!options.boundAge || age === undefined) return read(ask);
  const aged = read(ask);
  const ageless = read({ ...ask, ages: [] });
  // Not the answer when the verdict is in time: never an unhandled failure.
  ageless.catch(() => undefined);
  const { value, late } = await answerWithin(aged, AGE_WAIT_MS, () => ageless);
  keep(late ? aged : ageless);
  return late ? { ...value, ageUnchecked: age } : value;
}

/** A read that is still Atlas's to give: let it finish and be kept. */
function keep(read: Promise<unknown>) {
  try {
    after(() => read.catch(() => undefined));
  } catch {
    // Outside a request (a script): nothing to keep.
  }
}

async function sharedFinds(ask: SliceAsk, today: string): Promise<PageFinds> {
  try {
    const shared = await sharedSlice(sliceKey(ask));
    // Pieces from two fills: read once, directly, rather than mix them. Said,
    // because that read is a cold Atlas corpus read for whoever asked
    // (M1518: a day's second read on production took 45 s, its first 28 s).
    if (!shared) {
      console.warn(
        "[christmas] shared slice pieces are from two fills, reading directly:",
        JSON.stringify(sliceKey(ask)),
      );
      return christmasFinds(ask, today);
    }
    // One slice serves every How far; the dining is cut to this one.
    const town = townById(ask.at);
    const experiences = christmasSlice(
      shared,
      town ? { latitude: town.latitude, longitude: town.longitude } : undefined,
      ask.km,
    );
    return { finds: findsIn(experiences, today, new Date()), experiences };
  } catch (error) {
    if (error instanceof PoolOutage) {
      return { finds: [], experiences: [], outage: error.reason };
    }
    console.warn(
      "[christmas] shared slice unavailable, reading directly:",
      error instanceof Error ? error.message : error,
    );
    return christmasFinds(ask, today);
  }
}
