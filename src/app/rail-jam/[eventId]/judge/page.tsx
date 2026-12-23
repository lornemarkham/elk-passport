import type { Metadata } from "next";
import { JudgePicker } from "@/components/railjam/Judge";

export const metadata: Metadata = {
  title: "Judges: Rail Jam",
  robots: { index: false },
};

export default async function Judges({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <JudgePicker eventId={eventId} />;
}
