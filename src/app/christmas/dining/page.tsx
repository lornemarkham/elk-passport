import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ThemeProvider } from "@/components/ghad/theme";
import { DiningGrid } from "@/components/christmas/DiningCard";
import { PicksProvider } from "@/components/christmas/Picks";
import { AtlasDown } from "@/components/christmas/parts";
import styles from "@/components/christmas/christmas.module.css";
import { adventureSession } from "@/lib/adventures/server";
import { townById } from "@/domain/discovery/towns";
import { readAsk, writeAsk } from "@/domain/christmas/discover";
import { diningNear, slimDining } from "@/domain/christmas/nearby";
import { shortDay } from "@/domain/christmas/when";
import { christmasPageFinds } from "../_server/corpus";
import { todayIn } from "@/lib/adventures/overview";

export const metadata: Metadata = {
  title: "Restaurants — Go Have a Christmas",
  description:
    "Every restaurant near your Christmas plans, with its own published hours.",
};

const one = (v: string | string[] | undefined) =>
  typeof v === "string" ? v : undefined;

/**
 * **View all restaurants** (M1179): the whole list behind "Make an evening of
 * it" — every restaurant within reach that is not shut on the day, in the
 * same card the row uses.
 */
export default async function ChristmasDiningPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const ask = readAsk(params);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(one(params.day) ?? "")
    ? one(params.day)
    : undefined;
  const town = townById(ask.at);
  const session = await adventureSession();
  // The shared slice holds every restaurant within reach (M1225).
  const pool = await christmasPageFinds(ask, todayIn());
  const stops = town
    ? diningNear(
        pool.experiences,
        { latitude: town.latitude, longitude: town.longitude },
        ask.km,
        day,
      )
    : [];
  const back = `/christmas?${writeAsk({ ...ask, ...(day ? { from: day, to: day } : {}) })}#explore`;
  const name = town?.name.replace(/,\s*BC$/, "") ?? "you";
  return (
    <ThemeProvider className="block">
      <PicksProvider planHref="/christmas/plan" signedIn={Boolean(session)}>
        <main className={`${styles.page} min-h-screen pb-28`}>
          <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
            <Link
              href={back}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/80 px-4 text-sm font-semibold ring-1 ring-black/10 hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back to Christmas
            </Link>
            <h1 className="ghad-display mt-4 text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
              Restaurants near {name}
            </h1>
            <p className="mt-2 max-w-2xl text-base text-[var(--gh-ink-soft)]">
              {stops.length} within {ask.km} km
              {day ? `, not shut on ${shortDay(day)}` : ""}. Hours are the
              restaurant&apos;s own where Atlas holds them; otherwise it says
              so. Book ahead.
            </p>
            {pool.outage && <AtlasDown />}
            <div className="mt-6">
              {stops.length > 0 ? (
                <DiningGrid stops={slimDining(stops)} />
              ) : (
                !pool.outage && (
                  <p className="text-base" data-testid="dining-none">
                    No restaurants found within {ask.km} km. Try a wider
                    distance on the Christmas page.
                  </p>
                )
              )}
            </div>
          </div>
        </main>
      </PicksProvider>
    </ThemeProvider>
  );
}
