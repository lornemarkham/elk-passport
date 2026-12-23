import type { Metadata } from "next";
import { destinationById } from "@/domain/mountain/destinations";
import { MountainHome } from "../_mountain/MountainHome";

const TITLE = "Winter Park — First chair. Last call. Everything in between.";
const DESCRIPTION =
  "Winter Park today: the snow, what's on, things to do, where to eat and après, and a day to plan with your crew. An independent guide by Go Have a Day, not the resort's site.";

/**
 * The same preview SilverStar has (M2189): a crew texts this link, so the
 * preview a phone draws from it must say what the page is. Text only: the
 * mountain photographs are CC BY and CC BY-SA and their credit does not
 * travel with a preview image.
 */
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/snow/winter-park" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/snow/winter-park",
    siteName: "Go Have A Day",
    type: "website",
    locale: "en_CA",
  },
};
export const dynamic = "force-dynamic";

/**
 * **Winter Park, Colorado**: the third mountain on the shared template, and the
 * first outside British Columbia (its own time zone, inches, a ski train).
 * Configuration in `src/domain/mountain/destinations.ts`; no village guide yet,
 * so planning starts a Snow Day.
 */
export default async function WinterParkPage({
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
      dest={destinationById("winter-park")!}
      date={Array.isArray(date) ? date[0] : date}
      view={Array.isArray(view) ? view[0] : view}
    />
  );
}
