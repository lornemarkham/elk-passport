import type { Metadata } from "next";
import Link from "next/link";
import { SnowPage, SoftLink } from "@/components/snow/kit";
import { Explorer } from "@/components/silverstar/Explorer";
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
  const mt = await atlasMountain("silverstar", PAGE_DEADLINE_MS).catch(
    () => null,
  );
  const data = await withDeadline(
    villageData(mt).catch(() => none),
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
      <main className="mx-auto max-w-6xl space-y-8 px-5 pt-24 pb-24">
        <header className="space-y-4">
          <p className="text-sm font-bold tracking-[0.2em] text-[var(--sn-aurora)] uppercase">
            <Link
              href="/snow/silverstar"
              className="underline-offset-4 hover:underline"
            >
              SilverStar
            </Link>{" "}
            · Village guide
          </p>
          <h1 className="text-4xl leading-[0.95] font-black tracking-tight sm:text-6xl">
            Plan your day
            <br />
            <span className="text-[var(--sn-glow)]">at SilverStar.</span>
          </h1>
          <p className="max-w-2xl text-lg text-[var(--sn-ice)]/85">
            What&apos;s on today and tonight, where to eat and drink, skiing and
            night skiing, tubing, skating, live music and family things, and a
            day you can build, arrive to last stop. Places that are there and
            events on a date are told apart. Everything comes from Atlas, and
            what Atlas doesn&apos;t say is marked on the card.
          </p>
          <div className="flex flex-wrap gap-3">
            {fromChristmas && (
              <SoftLink href="/christmas?at=silverstar">
                ← Christmas around Silver Star
              </SoftLink>
            )}
            <SoftLink href="#my-day">Jump to my day</SoftLink>
            <SoftLink href="/snow/silverstar">The mountain today</SoftLink>
          </div>
        </header>
        <Explorer data={data} today={today} />
      </main>
    </SnowPage>
  );
}
