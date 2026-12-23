import type { Metadata } from "next";
import { Season } from "@/components/railjam/Hub";

export const metadata: Metadata = {
  title: "Season championship: Rail Jam",
  robots: { index: false },
};

export default async function SeasonPage({
  params,
}: {
  params: Promise<{ series: string }>;
}) {
  const { series } = await params;
  return <Season series={series} />;
}
