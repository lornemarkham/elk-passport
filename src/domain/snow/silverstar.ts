import { CATEGORY_LABEL, type Category, type Pick } from "./nearby";

/**
 * **SilverStar's front door: what a crew reaches for after the lifts.**
 *
 * SilverStar is Snow's flagship mountain. Its page is composed from what
 * already exists — the resort's published facts (`resorts.ts`), Atlas's
 * picks around the mountain (`nearby.ts`), the local favourite on Main
 * Street (`featured/locals.ts`) and the Sesh Wars entry — and this file only
 * decides the order of the Atlas shelves and how many each shows. Nothing is
 * added: a shelf Atlas holds nothing for says so.
 */
export const SILVERSTAR_SHELF_ORDER: readonly Category[] = [
  "lunch",
  "apres",
  "events",
  "family",
  "tubing",
  "skating",
  "snowshoe",
];

/** How many Atlas places a shelf shows before "more in the plan". */
export const SHELF_LIMIT = 4;

export interface Shelf {
  readonly category: Category;
  readonly label: string;
  /** On the mountain first, then nearest, then by name. At most SHELF_LIMIT. */
  readonly picks: readonly Pick[];
  /** How many Atlas places this kind has in all, before the limit. */
  readonly total: number;
}

export function silverStarShelves(picks: readonly Pick[]): Shelf[] {
  return SILVERSTAR_SHELF_ORDER.map((category) => {
    const inCategory = picks
      .filter((p) => p.categories.includes(category))
      .sort(
        (a, b) =>
          Number(b.onMountain) - Number(a.onMountain) ||
          a.km - b.km ||
          a.title.localeCompare(b.title),
      );
    return {
      category,
      label: CATEGORY_LABEL[category],
      picks: inCategory.slice(0, SHELF_LIMIT),
      total: inCategory.length,
    };
  });
}
