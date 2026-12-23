import type { Metadata } from "next";
import { CompetitionsHub } from "@/components/competitions/CompetitionsHub";

export const metadata: Metadata = {
  title: "Local competitions — Sesh Wars — Passport",
  description:
    "Real-world mountain competitions: calendar, registration, divisions, live leaderboards, season standings and awards. Run by resorts, ski shops, clubs and independent organizers.",
};

export default async function CompetitionsPage({
  searchParams,
}: {
  searchParams: Promise<{ mountain?: string }>;
}) {
  const { mountain } = await searchParams;
  return <CompetitionsHub initialMountain={mountain} />;
}
