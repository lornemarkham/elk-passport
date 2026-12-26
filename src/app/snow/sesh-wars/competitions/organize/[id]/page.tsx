import type { Metadata } from "next";
import { OrganizerConsole } from "@/components/competitions/OrganizerConsole";

export const metadata: Metadata = {
  title: "Run the event — Sesh Wars — Passport",
  robots: { index: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrganizerConsole id={id} />;
}
