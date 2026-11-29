import type { Experience } from "@/domain/experience/types";
import { cardPictures, type CardPicture } from "@/lib/media/cardPicture";
import { offSeasonPicture } from "./inseason";

/** Discovery's pictures, less any whose address names spring or summer (M1175). */
const seasonal = (experience: Experience): CardPicture[] =>
  cardPictures(experience).filter((p) => !offSeasonPicture(p.src));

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
export function christmasPictures(experience: Experience): CardPicture[] {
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
export function christmasCardPictures(experience: Experience): CardPicture[] {
  const all = seasonal(experience);
  return [...all.filter((p) => !p.label), ...all.filter((p) => p.label)];
}

export const hasChristmasCardPicture = (experience: Experience): boolean =>
  christmasCardPictures(experience).length > 0;
