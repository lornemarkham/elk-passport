import type { Metadata } from "next";
import { destinationById } from "@/domain/mountain/destinations";
import { MountainHome } from "../_mountain/MountainHome";

const TITLE = "Big White — First chair. Last call. Everything in between.";
const DESCRIPTION =
  "Big White today: the snow, what's on, things to do, where to eat and après, and a day to plan with your crew. An independent guide by Go Have a Day, not the resort's site.";

/**
 * The same preview SilverStar has (M2189): a crew texts this link, so the
 * preview a phone draws from it must say what the page is. Text only: the
 * mountain photographs are CC BY and CC BY-SA and their credit does not
 * travel with a preview image.
 */
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/snow/big-white" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/snow/big-white",
    siteName: "Go Have A Day",
    type: "website",
    locale: "en_CA",
  },
};
export const dynamic = "force-dynamic";

/**
 * **Big White** — the second mountain on the shared template (M1965): the
 * proof it works with a configuration and no SilverStar code. No village
 * guide yet, so planning starts a Snow Day.
 */
export default async function BigWhitePage({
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
      dest={destinationById("big-white")!}
      date={Array.isArray(date) ? date[0] : date}
      view={Array.isArray(view) ? view[0] : view}
    />
  );
}
