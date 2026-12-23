import type { Metadata } from "next";
import { Suspense } from "react";
import { CompetitionPage } from "@/components/competitions/CompetitionPage";

export const metadata: Metadata = {
  title: "Competition — Sesh Wars — Passport",
  robots: { index: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-4xl px-4 py-10">Loading…</div>}
    >
      <CompetitionPage id={id} />
    </Suspense>
  );
}
