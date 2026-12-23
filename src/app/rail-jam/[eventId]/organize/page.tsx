import type { Metadata } from "next";
import { Organizer } from "@/components/railjam/Organizer";

export const metadata: Metadata = {
  title: "Organizer: Rail Jam",
  robots: { index: false },
};

export default async function Org({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <Organizer eventId={eventId} />;
}
