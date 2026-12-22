import type { Metadata } from "next";
import Link from "next/link";
import { SnowPage, SoftLink } from "@/components/snow/kit";
import { Explorer } from "@/components/silverstar/Explorer";
import { discoveryPool } from "@/lib/discovery/corpus";
import { localDay } from "@/domain/experience/eventTime";
import {
  PAGE_DEADLINE_MS,
  atlasMountain,
  withDeadline,
} from "../../_server/mountain";
import { villageData, type VillageData } from "../../_server/village";

export const metadata: Metadata = {
  title:
    "SilverStar village: what's on, where to eat, plan your day — Passport",
  description:
    "Everything Atlas holds about SilverStar village: restaurants and pubs, today's and tonight's activities, events, tubing, skating, places to stay, directions and parking, and a day you can build.",
};
export const dynamic = "force-dynamic";

/** The village read can take longer than the live conditions on a cold start. */
const VILLAGE_DEADLINE_MS = 9_000;

export default async function SilverStarExplorePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const fromChristmas = (await searchParams)?.from === "christmas";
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
  // The one deadline covers both.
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
    <SnowPage>
      <main className="mx-auto max-w-[1480px] space-y-6 px-5 pt-24 pb-24 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="space-y-2">
            <p className="text-sm font-bold tracking-[0.2em] text-[var(--sn-aurora)] uppercase">
              <Link
                href="/snow/silverstar"
                className="underline-offset-4 hover:underline"
              >
                SilverStar
              </Link>{" "}
              · Village guide
            </p>
            <h1 className="text-4xl leading-[0.95] font-black tracking-tight sm:text-5xl">
              Plan your day{" "}
              <span className="text-[var(--sn-glow)]">at SilverStar.</span>
            </h1>
            <p className="max-w-2xl text-base text-[var(--sn-ice)]/85">
              Eat, drink, ski, skate, tube and see what&apos;s on, then build
              the day. Everything comes from Atlas; what Atlas doesn&apos;t say
              is marked on the card.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {fromChristmas && (
              <SoftLink href="/christmas?at=silverstar">
                ← Christmas around Silver Star
              </SoftLink>
            )}
            <SoftLink href="#my-day">Build my day ↓</SoftLink>
            <SoftLink href="/snow/silverstar">The mountain today</SoftLink>
          </div>
        </header>
        {data.read ? <span hidden data-village-read={data.read} /> : null}
        <Explorer data={data} today={today} />
      </main>
    </SnowPage>
  );
}
