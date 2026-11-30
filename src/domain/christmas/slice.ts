import type { Experience } from "@/domain/experience/types";
import { distanceTo } from "@/domain/discovery/proximity";
import type { Point } from "@/domain/discovery/situation";
import { inSeason } from "./inseason";
import { servesFoodOrDrink } from "./eat";
import { readChristmas } from "./themes";

/**
 * **The part of Atlas's pool the Christmas page reads** (M1225). The page
 * asks the whole corpus — six thousand subjects, 6 MB and seconds cold — and keeps two
 * things from it: what reads as Christmas (`findsIn`) and the places to eat and drink
 * within reach (`diningNear`). This keeps exactly those, so the answer is
 * small enough to share between server instances and a cold one does not
 * hand the Atlas wait to whoever arrives first.
 *
 * Nothing is decided here that the page would decide differently: a find is
 * the same find, a restaurant the same restaurant (`slice.test.ts` checks
 * both against a real corpus).
 */
export function christmasSlice(
  experiences: readonly Experience[],
  origin: Point | undefined,
  km: number,
): Experience[] {
  return experiences.filter((e) => {
    if (readChristmas(inSeason(e))) return true;
    if (!servesFoodOrDrink(e)) return false;
    const d = distanceTo(e, origin);
    return d !== undefined && d <= km;
  });
}
