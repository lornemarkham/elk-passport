import type { Metadata } from "next";
import { SnowPage } from "@/components/snow/kit";
import { MountainExplorer } from "@/components/snow/MountainExplorer";
import { atlasSkiAreasTimed } from "../_server/atlas";

export const metadata: Metadata = {
  title: "Find a mountain — Snow — Passport",
};
export const dynamic = "force-dynamic";

export default async function MountainsPage() {
  const { atlas, ms } = await atlasSkiAreasTimed();
  return (
    <>
      {/* How long this answer waited on the Atlas corpus read (M2197, as
          M2020 did for Discovery). Hidden, everywhere. */}
      <span hidden data-mountains-ms={ms} data-mountains-atlas={atlas.status} />
      <SnowPage>
        <main className="mx-auto max-w-5xl px-5 pt-24 pb-24">
          <MountainExplorer atlas={atlas} />
        </main>
      </SnowPage>
    </>
  );
}
