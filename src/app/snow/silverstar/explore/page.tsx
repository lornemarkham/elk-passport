import type { Metadata } from "next";
import Link from "next/link";
import { SnowPage, SoftLink } from "@/components/snow/kit";
import { Suspense } from "react";
import { VillageGuide } from "./VillageGuide";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title:
    "SilverStar village: what's on, where to eat, plan your day — Passport",
  description:
    "Everything Atlas holds about SilverStar village: restaurants and pubs, today's and tonight's activities, events, tubing, skating, places to stay, directions and parking, and a day you can build.",
};

export default async function SilverStarExplorePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const fromChristmas = (await searchParams)?.from === "christmas";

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
        <Suspense
          fallback={
            <p role="status" className="text-[var(--sn-ice)]/80">
              Reading the village from Atlas…
            </p>
          }
        >
          <VillageGuide />
        </Suspense>
      </main>
    </SnowPage>
  );
}
