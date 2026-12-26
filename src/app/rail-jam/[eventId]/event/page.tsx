import type { Metadata } from "next";
import { Landing } from "@/components/railjam/Landing";

export const metadata: Metadata = {
  title: "Event: Rail Jam",
  robots: { index: false },
};

export default async function Route({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <Landing eventId={eventId} />;
}
