import type { Metadata } from "next";
import { destinationById } from "@/domain/mountain/destinations";
import { MountainHome } from "../_mountain/MountainHome";

const TITLE = "SilverStar — First chair. Last call. Everything in between.";
const DESCRIPTION =
  "SilverStar today: the snow, what's on, things to do, where to eat and après, and a day to plan with your crew. An independent guide by Go Have a Day, not the resort's site.";

/**
 * A crew texts this link ("Who's in?"), so the preview a phone draws from it
 * must say what the page is. Text only: the mountain photographs are
 * CC BY-SA and their credit does not travel with a preview image.
 */
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/snow/silverstar" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/snow/silverstar",
    siteName: "Go Have A Day",
    type: "website",
    locale: "en_CA",
  },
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
