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
  christmasSlice,
  READING_KM,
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
const PIECE = Number(process.env.CHRISTMAS_SLICE_PIECE) || 150;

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
 * Once per town, day and ages per instance every ten minutes; a slice
 * already in the Data Cache costs one cache read. Never in the way of the
 * answer: any failure here is the Tonight visitor's ordinary cold read.
 */
function warmTonight(ask: SliceAsk, today: string) {
  const key = tonightKey(ask, today);
  if (!key) return;
  const id = JSON.stringify(key);
  const now = Date.now();
  if (now - (warmed.get(id) ?? 0) < 600_000) return;
  warmed.set(id, now);
  try {
    after(() => sharedSlice(key).catch(() => undefined));
  } catch {
    // Outside a request (a script): nothing to warm.
  }
}

/**
 * **`christmasFinds` for the Christmas page itself**: the same finds and the
 * restaurants within reach, read through the shared slice on Vercel. Its
 * `experiences` hold only those — the page reads nothing else from them.
 */
export async function christmasPageFinds(
  ask: SliceAsk,
  today: string,
): ReturnType<typeof christmasFinds> {
  if (!process.env.VERCEL) return christmasFinds(ask, today);
  warmTonight(ask, today);
  try {
    const shared = await sharedSlice(sliceKey(ask));
    // Pieces from two fills: read once, directly, rather than mix them.
    if (!shared) return christmasFinds(ask, today);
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
