import type { Metadata } from "next";
import { JudgeScoring } from "@/components/railjam/Judge";

export const metadata: Metadata = {
  title: "Scoring: Rail Jam",
  robots: { index: false },
};

export default async function Score({
  params,
}: {
  params: Promise<{ eventId: string; judgeId: string }>;
}) {
  const { eventId, judgeId } = await params;
  return <JudgeScoring eventId={eventId} judgeId={judgeId} />;
}
