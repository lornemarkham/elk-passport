import type { Metadata } from "next";
import { destinationById } from "@/domain/mountain/destinations";
import { MountainHome } from "../_mountain/MountainHome";

export const metadata: Metadata = {
  title: "Big White — First chair. Last call. Everything in between.",
  description:
    "Big White today: the snow, what's on, things to do, where to eat and après, ideas for the day, your crew and Sesh Wars.",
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
