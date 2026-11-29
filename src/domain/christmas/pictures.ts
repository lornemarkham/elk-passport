import type { Experience } from "@/domain/experience/types";
import { cardPictures, type CardPicture } from "@/lib/media/cardPicture";
import type { CandidatePresentationImage } from "@/lib/data/types";
import { offSeasonPicture } from "./inseason";

/** A card picture, with the credit ADR 126 asks to print beside it. */
export interface ChristmasPicture extends CardPicture {
  /** Licence or permission text, said on the picture (never for a venue's). */
  readonly credit?: string;
}

const organizersOwn = (name: string): boolean =>
  /^organi[sz]er'?s own/i.test(name);

/**
 * **What ADR 126 says a picture must carry.** A generic illustration (Atlas
 * `imageClass: placeholder`, or a category stand-in) is labelled
 * "Illustration" with its author and licence. A picture Atlas marks
 * `rights: licensed` — an official poster shown with the organizer's
 * permission, or a licensed photograph — prints its credit. Atlas's wording
 * for the licence is used as given; nothing is invented.
 */
export function pictureCredit(image: CandidatePresentationImage): {
  label?: string;
  credit?: string;
} {
  const lic = image.license;
  const via = lic ? `${lic.author}, ${lic.name}` : undefined;
  if (image.imageClass === "placeholder" || image.relationship === "category")
    return { label: `Illustration${via ? ` · ${via}` : ""}` };
  if (image.rights !== "licensed") return {};
  if (lic && organizersOwn(lic.name))
    return {
      credit: `Official poster · ${lic.author} · shown with permission`,
    };
  if (via) return { credit: `Photo: ${via}` };
  return { credit: image.attribution };
}

/** Discovery's pictures, less any whose address names spring or summer (M1175). */
const seasonal = (experience: Experience): ChristmasPicture[] => {
  const offered = experience.presentationImage;
  return cardPictures(experience)
    .filter((p) => !offSeasonPicture(p.src))
    .map((p) => {
      if (!offered || p.src !== offered.url) return p;
      const { label, credit } = pictureCredit(offered);
      return {
        ...p,
        ...(label ? { label } : {}),
        ...(credit ? { credit } : {}),
      };
    });
};

/**
 * **Which pictures a Christmas card may show.** Discovery's own rules
 * (`cardPictures`: the thing's picture, Atlas's, the venue's — each labelled)
 * minus anything Atlas says only _stands in_ for the kind of thing: a
 * "representative" or "illustrative" photograph of some other market or some
 * other string of lights is a misleading picture on a card that names this one
 * (doctrine §12, 2026-11-13). With none left a card is text-first; it never
 * grows an empty picture box.
 */
/**
 * Launch QA (2026-11-21, finding 32): the venue's photograph, or the
 * organiser's, is a picture of somewhere else — a Christmas garage sale is not
 * its ranch. Only a picture of **this very thing** (Atlas gives it no label)
 * is shown; with none, the card is compact text.
 */
export function christmasPictures(experience: Experience): ChristmasPicture[] {
  return seasonal(experience).filter((p) => !p.label);
}

export const hasChristmasPicture = (experience: Experience): boolean =>
  christmasPictures(experience).length > 0;

/**
 * **What a card may show when it has no picture of the very thing** (owner
 * decision, 2026-11-28: every Christmas event carries an image). A picture of
 * the thing leads; after it come the labelled stand-ins Atlas supplies — a
 * licensed illustrative photograph, a representative image, the venue's or the
 * organiser's — each saying on the card what it is. `christmasPictures` stays
 * the strict set for ranking and for lending a twin's picture.
 */
export function christmasCardPictures(
  experience: Experience,
): ChristmasPicture[] {
  const all = seasonal(experience);
  return [...all.filter((p) => !p.label), ...all.filter((p) => p.label)];
}

export const hasChristmasCardPicture = (experience: Experience): boolean =>
  christmasCardPictures(experience).length > 0;
