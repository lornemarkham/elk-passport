import { Explorer } from "@/components/silverstar/Explorer";
import { discoveryPool } from "@/lib/discovery/corpus";
import { localDay } from "@/domain/experience/eventTime";
import {
  PAGE_DEADLINE_MS,
  atlasMountain,
  withDeadline,
} from "../../_server/mountain";
import { villageData, type VillageData } from "../../_server/village";

/** The village read can take longer than the live conditions on a cold start. */
const VILLAGE_DEADLINE_MS = 9_000;

/**
 * The slow part of the village guide. The page renders its shell at once and
 * streams this in behind a Suspense boundary, so a cold corpus read fills the
 * village in afterwards instead of holding the whole page (QA-0145ea3e2a53af7b).
 */
export async function VillageGuide() {
  const none: VillageData = {
    status: "unavailable",
    stops: [],
    other: [],
    resort: {},
    maps: [],
    services: [],
    activities: [],
    mountain: "fault",
  };
  // The mountain and the village corpus are independent reads: start both at
  // once so a cold instance waits for the slower, not for the two in turn.
  const mtRead = atlasMountain("silverstar", PAGE_DEADLINE_MS).catch(
    () => null,
  );
  const poolRead = discoveryPool().catch(() => undefined);
  const data = await withDeadline(
    Promise.all([mtRead, poolRead])
      .then(([mt, pool]) => villageData(mt, pool))
      .catch(() => none),
    VILLAGE_DEADLINE_MS,
    () => none,
  );
  // SILVERSTAR_TODAY pins the calendar for the e2e spec, as ADVENT_TODAY does.
  const pinned = process.env.SILVERSTAR_TODAY;
  const today =
    pinned && /^\d{4}-\d{2}-\d{2}$/.test(pinned)
      ? pinned
      : localDay(new Date());
  return (
    <>
      {data.read ? <span hidden data-village-read={data.read} /> : null}
      <Explorer data={data} today={today} />
    </>
  );
}
