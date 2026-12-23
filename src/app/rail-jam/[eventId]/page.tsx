import type { Metadata } from "next";
import { Spectator } from "@/components/railjam/Spectator";

export const metadata: Metadata = {
  title: "Live standings: Rail Jam",
  description:
    "Who is riding, standings, schedule and highlights. No app to install.",
  robots: { index: false },
};

export default async function Live({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <Spectator eventId={eventId} />;
}
