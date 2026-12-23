import type { Metadata } from "next";
import { RiderProfile } from "@/components/railjam/Rider";

export const metadata: Metadata = {
  title: "Rider: Rail Jam",
  robots: { index: false },
};

export default async function RiderPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string; riderId: string }>;
  searchParams: Promise<{ welcome?: string }>;
}) {
  const { eventId, riderId } = await params;
  const { welcome } = await searchParams;
  return (
    <RiderProfile
      eventId={eventId}
      riderId={riderId}
      welcome={welcome === "1"}
    />
  );
}
