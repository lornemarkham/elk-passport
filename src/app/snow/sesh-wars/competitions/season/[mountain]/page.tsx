import type { Metadata } from "next";
import { Standings } from "@/components/competitions/Standings";

export const metadata: Metadata = {
  title: "Season standings — Sesh Wars — Passport",
  description: "Seasonal standings from every official result at a mountain.",
};

export default async function Page({
  params,
}: {
  params: Promise<{ mountain: string }>;
}) {
  const { mountain } = await params;
  return <Standings mountainId={mountain} />;
}
