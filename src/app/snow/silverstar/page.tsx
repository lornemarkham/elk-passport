import type { Metadata } from "next";
import { destinationById } from "@/domain/mountain/destinations";
import { MountainHome } from "../_mountain/MountainHome";

export const metadata: Metadata = {
  title: "SilverStar — First chair. Last call. Everything in between.",
  description:
    "SilverStar today: the snow, what's on, things to do, where to eat and après, ideas for the day, your crew and Sesh Wars.",
};
export const dynamic = "force-dynamic";

/**
 * **SilverStar: the flagship mountain** — the shared mountain template
 * (M1965, Operation First Chair) with SilverStar's configuration. The
 * composition that was here (M1891–M1901) is the template now.
 */
export default async function SilverStarPage({
  searchParams,
}: {
  searchParams: Promise<{
    date?: string | string[];
    view?: string | string[];
  }>;
}) {
  const { date, view } = await searchParams;
  return (
    <MountainHome
      dest={destinationById("silverstar")!}
      date={Array.isArray(date) ? date[0] : date}
      view={Array.isArray(view) ? view[0] : view}
    />
  );
}
