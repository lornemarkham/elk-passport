import type { Metadata } from "next";
import { Register } from "@/components/railjam/Rider";

export const metadata: Metadata = {
  title: "Register: Rail Jam",
  robots: { index: false },
};

export default async function Reg({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <Register eventId={eventId} />;
}
