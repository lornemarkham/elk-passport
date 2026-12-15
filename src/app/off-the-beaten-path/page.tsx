import type { Metadata } from "next";
import Link from "next/link";
import { OFF_BEATEN_PATH } from "@/domain/featured/offbeaten";
import { OffBeatenCard } from "@/components/featured/OffBeatenCard";
import { localDay } from "@/domain/experience/eventTime";

export const metadata: Metadata = {
  title: "Off the beaten path — Go Have a Day",
  description:
    "People and places worth a trip, told in their own words: avalanche training at SilverStar and more.",
};
export const dynamic = "force-dynamic";

export default function OffTheBeatenPath() {
  const today = localDay(new Date());
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-[11px] font-bold tracking-[0.16em] text-black/60 uppercase">
        Off the beaten path
      </p>
      <h1 className="ghad-display mt-2 text-4xl leading-tight font-extrabold tracking-[-0.03em] sm:text-6xl">
        The coolest stuff happens off the beaten path.
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-black/70">
        Real people doing real things in the BC Interior, with their own words
        and pictures. Locals also tell us about{" "}
        <Link className="underline" href="/local">
          clubs, races and get-togethers
        </Link>
        .
      </p>
      <ul
        className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        data-testid="otbp-list"
      >
        {OFF_BEATEN_PATH.map((f) => (
          <li key={f.slug}>
            <OffBeatenCard featured={f} today={today} />
          </li>
        ))}
      </ul>
    </main>
  );
}
