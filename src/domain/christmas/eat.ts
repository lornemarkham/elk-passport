import type { Experience } from "@/domain/experience/types";
import { activityByKey, activityEvidence } from "@/domain/discovery/activities";

/**
 * **Somewhere to eat or drink, in Atlas's own words** (M1263). Food & Drink
 * promises "restaurants, pubs and cafés", but the row behind it asked only
 * Discovery's `restaurants` activity, whose subtype words are "restaurant",
 * "bistro", "pizzeria" and the like. SilverStar on production: Atlas holds 10
 * such venues within 2 km (two restaurants, two pubs, four cafés, a pizza
 * place and a gelato shop) and Christmas offered 2.
 *
 * A venue is food and drink where Discovery's own `restaurants`, `coffee` or
 * `bars` activity finds evidence in it, or Atlas's listed type is one of the
 * few food words those leave out. Events are never venues: a snowcat dinner
 * is a find with a date, not somewhere to go.
 */
const KEYS = ["restaurants", "coffee", "bars"] as const;

/**
 * Atlas types for food that the three activities do not name — and "café"
 * with its accent: `\b` is not a boundary after "é", so Discovery's own
 * café word never matches the accented spelling (two SilverStar cafés).
 */
const ALSO_LISTED_AS =
  /(?<![a-z])caf[eé]s?(?![a-z])|\b(pizza|pizzeria|gelato|ice cream|bakery|deli|diner|brewery|taproom|cidery|winery|distillery|fries|poutine)\b/i;

export function servesFoodOrDrink(e: Experience): boolean {
  if (e.kind === "Event") return false;
  for (const key of KEYS) {
    const activity = activityByKey(key);
    if (activity && activityEvidence(e, activity).length > 0) return true;
  }
  return ALSO_LISTED_AS.test(e.subtype ?? "");
}
