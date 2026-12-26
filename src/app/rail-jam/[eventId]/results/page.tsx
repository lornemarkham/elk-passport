import type { Metadata } from "next";
import { ResultsSheet } from "@/components/railjam/ResultsSheet";

export const metadata: Metadata = {
  title: "Results: Rail Jam",
  robots: { index: false },
};

export default async function Route({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <ResultsSheet eventId={eventId} />;
}
