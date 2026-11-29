import "server-only";
import { unstable_cache } from "next/cache";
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
import { christmasSlice } from "@/domain/christmas/slice";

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
        ? listDiscoveryDistances(town.latitude, town.longitude, ask.km).catch(
            () => null,
          )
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
 * on a warm instance and in 27 s on a cold one, because a cold one waits on
 * the whole Atlas corpus (6 MB — too big for the shared cache). The slice
 * is what the page keeps of it (`christmasSlice`), so it fits the Data
 * Cache and a cold instance reads it there. Ten minutes fresh, the same as
 * the corpus; served stale while it refreshes. An outage is thrown, so it is
 * never stored. Only on Vercel: locally and in the suites the page reads
 * exactly as before.
 */
const sharedSlice = unstable_cache(
  async (ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">) => {
    const { experiences, outage } = await christmasPool(ask);
    if (outage) throw new PoolOutage(outage);
    const town = townById(ask.at);
    return christmasSlice(
      experiences,
      town ? { latitude: town.latitude, longitude: town.longitude } : undefined,
      ask.km,
    );
  },
  ["christmas-slice-m1225"],
  { revalidate: 600 },
);

/**
 * **`christmasFinds` for the Christmas page itself**: the same finds and the
 * restaurants within reach, read through the shared slice on Vercel. Its
 * `experiences` hold only those — the page reads nothing else from them.
 */
export async function christmasPageFinds(
  ask: Pick<Ask, "at" | "km" | "ages" | "from" | "to">,
  today: string,
): ReturnType<typeof christmasFinds> {
  if (!process.env.VERCEL) return christmasFinds(ask, today);
  const key = {
    at: ask.at,
    km: ask.km,
    ages: [...ask.ages].sort((a, b) => a - b),
    ...(ask.from ? { from: ask.from } : {}),
    ...(ask.to ? { to: ask.to } : {}),
  };
  try {
    const experiences = await sharedSlice(key);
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
