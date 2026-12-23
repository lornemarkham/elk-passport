import type { Metadata } from "next";
import { Feedback } from "@/components/railjam/Feedback";

export const metadata: Metadata = {
  title: "Feedback: Rail Jam",
  robots: { index: false },
};

export default async function Route({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <Feedback eventId={eventId} />;
}
