import type { Metadata } from "next";
import { OrganizerHome } from "@/components/competitions/OrganizerHome";

export const metadata: Metadata = {
  title: "Organize a competition — Sesh Wars — Passport",
  description:
    "For resorts, ski shops, clubs and independent organizers: create a competition, register riders, judge or time it, and give out awards.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  return <OrganizerHome from={from} />;
}
