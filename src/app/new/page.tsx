import type { Metadata } from "next";
import { discoveryPool } from "@/lib/discovery/corpus";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { IDEAS } from "@/domain/curiosity/catalogue";
import { readAll } from "@/domain/curiosity/atlasMatch";
import { areaLabel } from "@/domain/discovery/compose";
import { isIllustrative } from "@/domain/discovery/illustrations";
import type { Experience } from "@/domain/experience/types";
import type { IdeaCard } from "@/components/curiosity/types";
import { Explorer } from "@/components/curiosity/Explorer";

export const metadata: Metadata = {
  title: "Something new — Go have a day",
  description:
    "Amateur radio, welding, sausage making, avalanche courses. Things you never thought of doing, with the real clubs, classes and places Atlas knows about.",
};

/** The thing's own picture, its venue's, or none: never a stand-in of the kind. */
function pictureOf(e: Experience): string | undefined {
  return (
    e.heroMedia?.src ||
    (e.presentationImage && !isIllustrative(e.presentationImage)
      ? e.presentationImage.url
      : undefined) ||
    e.contextualMedia?.heroUrl ||
    undefined
  );
}

/**
 * **`/new` — things you never thought about doing.**
 *
 * Passport's own ideas (`domain/curiosity/catalogue.ts`) read against the
 * corpus Discovery reads. Atlas is the only source of a real club, class or
 * place; an idea Atlas holds nothing for says so and invites a suggestion.
 */
export default async function SomethingNewPage() {
  let cards: IdeaCard[] = [];
  let status: "connected" | "unavailable" = "connected";
  try {
    const read = await discoveryPool();
    if (read.outage) status = "unavailable";
    else {
      const pool = read.candidates.map(candidateToExperience);
      cards = readAll(IDEAS, pool).map((r) => ({
        id: r.idea.id,
        total: r.total,
        atlas: r.matches.map((m) => {
          const picture = pictureOf(m.experience);
          const area = areaLabel(m.experience);
          const tag = m.experience.subtype;
          return {
            id: m.experience.id,
            title: m.experience.title,
            ...(tag && tag.toLowerCase() !== "unknown" ? { tag } : {}),
            ...(area ? { area } : {}),
            ...(picture ? { picture } : {}),
            evidence: m.evidence,
            in: m.in,
          };
        }),
      }));
    }
  } catch {
    status = "unavailable";
  }
  return <Explorer cards={cards} status={status} />;
}
