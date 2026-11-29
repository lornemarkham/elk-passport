import type { Metadata } from "next";
import Link from "next/link";
import { ThemeProvider } from "@/components/ghad/theme";
import { TourBuilder } from "@/components/christmas/lights/TourBuilder";
import christmas from "@/components/christmas/christmas.module.css";
import styles from "@/components/christmas/lights/lights.module.css";
import { localDay } from "@/domain/christmas/lights/model";
import { readTourQuery } from "@/domain/christmas/lights/tour";
import { lightsFor, viewer } from "../../_server/lights";
import { festiveStops, refreshmentStops } from "../../_server/lightsAtlas";
import { todayIn } from "@/lib/adventures/overview";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Build My Christmas Lights Tour — Go Have a Christmas",
  description:
    "A practical evening through the best lit displays near you, in the time you have.",
};

export default async function TourPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const link = readTourQuery(params);
  const area = typeof params.area === "string" ? params.area : null;
  const [v, festive, refreshments] = await Promise.all([
    viewer(),
    festiveStops(todayIn()).catch(() => ({ stops: [], outage: true })),
    refreshmentStops(todayIn()).catch(() => []),
  ]);
  const { pins } = await lightsFor(v);
  return (
    <>
      <ThemeProvider className="block">
        <main
          className={`${christmas.page} ${styles.scope} ${styles.dark} min-h-screen pb-24 print:bg-white`}
        >
          <header className={`${christmas.night} print:hidden`}>
            <div className="mx-auto max-w-3xl px-4 pt-10 pb-6 sm:px-6">
              <Link
                href="/christmas/lights"
                className="text-sm font-bold tracking-[0.18em] text-[#ffd98a] uppercase hover:underline"
              >
                ← The lights map
              </Link>
              <h1 className="ghad-display mt-3 text-5xl leading-[0.95] font-extrabold tracking-[-0.03em]">
                {link
                  ? "A Christmas lights tour for you"
                  : "Build My Lights Tour"}
              </h1>
              <p className="mt-3 text-lg text-white/90">
                {link
                  ? "Someone shared this tour. Open the directions and go — or change it to suit your night."
                  : "Three questions, then a route through displays confirmed lit tonight."}
              </p>
            </div>
            <div className={christmas.lights} aria-hidden />
          </header>
          <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
            <TourBuilder
              pins={pins}
              festive={festive.stops}
              refreshments={refreshments}
              today={localDay(new Date())}
              link={link}
              signedIn={v.signedIn}
              initialArea={area}
            />
          </div>
        </main>
      </ThemeProvider>
    </>
  );
}
