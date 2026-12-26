import type { Metadata } from "next";
import { SnowPage } from "@/components/snow/kit";
import { NewDay } from "@/components/snow/NewDay";
import { crewSeeds, type CrewSeed } from "@/domain/silverstar/front";
import { destinationById } from "@/domain/mountain/destinations";
import { withDeadline } from "../_server/mountain";
import { sharedDaysReady } from "../_server/readiness";
import { villageData } from "../_server/village";

/** How long the start page waits for the village before starting without picks. */
const SEED_DEADLINE_MS = 6_000;

/**
 * Cards chosen on a mountain's front page (`?with=<id>,<id>`), looked up in
 * that mountain's own Atlas stops so the day lists Atlas's name for each, never
 * words from the link. Only for a mountain destination (M1965: SilverStar and
 * Big White share the template); a slow or silent Atlas
 * starts the day without them rather than holding the page.
 */
async function seedsFor(
  mountain: string | undefined,
  picked: string | undefined,
): Promise<CrewSeed[]> {
  const ids = (picked ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[\w-]{1,80}$/.test(s))
    .slice(0, 12);
  const dest = destinationById(mountain);
  if (!dest || !ids.length) return [];
  return withDeadline(
    villageData(null, undefined, {
      origin: dest.centre,
      withinKm: dest.withinKm,
      zone: dest.timeZone,
    })
      .then((v) => crewSeeds(v.stops, ids))
      .catch(() => []),
    SEED_DEADLINE_MS,
    () => [],
  );
}

export const metadata: Metadata = {
  title: "Start a snow day — Passport",
  robots: { index: false },
};

export default async function NewSnowDay({
  searchParams,
}: {
  searchParams: Promise<{
    mountain?: string;
    again?: string;
    atlas?: string;
    with?: string;
    sesh?: string;
  }>;
}) {
  const { mountain, again, atlas, with: picked, sesh } = await searchParams;
  // Offered only where the database can hold a shared day (see readiness.ts).
  const [sharedReady, seeds] = await Promise.all([
    sharedDaysReady(),
    seedsFor(mountain, picked),
  ]);
  return (
    <>
      <SnowPage>
        <main className="mx-auto max-w-xl px-5 pt-24 pb-24">
          <NewDay
            mountainId={mountain}
            again={again}
            atlasName={atlas?.slice(0, 80)}
            sharedReady={sharedReady}
            seeds={seeds}
            sesh={sesh === "1"}
          />
        </main>
      </SnowPage>
    </>
  );
}
