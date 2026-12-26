import type { Metadata } from "next";
import { Organizer } from "@/components/railjam/Organizer";

export const metadata: Metadata = {
  title: "Organizer: Rail Jam",
  robots: { index: false },
};

export default async function Org({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { eventId } = await params;
  const { tab } = await searchParams;
  return (
    <Organizer
      eventId={eventId}
      initialTab={typeof tab === "string" ? tab : undefined}
    />
  );
}
