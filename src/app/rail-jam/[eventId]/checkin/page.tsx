import type { Metadata } from "next";
import { CheckIn } from "@/components/railjam/CheckIn";

export const metadata: Metadata = {
  title: "Check in: Rail Jam",
  robots: { index: false },
};

export default async function Route({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <CheckIn eventId={eventId} />;
}
