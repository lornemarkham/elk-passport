import type { Experience } from "@/domain/experience/types";
import { longDay } from "@/domain/mountain/plan";
import { addDays } from "@/domain/silverstar/filters";
import { clock } from "@/domain/silverstar/plan";
import { stopFrom } from "@/domain/silverstar/stops";
import { DISCOVERY_TOWNS } from "@/domain/discovery/towns";
import { namesPlace, sameName, type Scope } from "./candidates";
import { travel } from "./compose";
import type { PlanRequest } from "./request";

/**
 * **Stay the night before, or drive up that morning** (M2011) — a comparison
 * built only from what Atlas holds, and a plain list of what it does not.
 *
 * The lodging is an Atlas record chosen by the name they gave ("Bulldog" →
 * The Bulldog Hotel), or, with no name, the nearest lodging records. A record
 * counts as lodging only if Atlas's own kind says so: a snowcat dinner tour
 * that mentions "stay" is not a bed (the M2011 production fault). A rate,
 * availability, check-in time or road condition is shown only if Atlas states
 * it; otherwise it is listed under `unavailable` and never estimated. The one
 * number Passport adds is a drive time from the nearest town it knows, said
 * as an estimate from a straight line, because they did not say where they
 * would start.
 */
export interface StayOption {
  readonly label: string;
  readonly night: string | null;
  readonly points: readonly string[];
}

export interface StayLodging {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
  readonly href: string;
  readonly km: number;
  readonly price?: string;
}

export interface StayComparison {
  readonly options: readonly StayOption[];
  readonly lodging: readonly StayLodging[];
  /** What Atlas does not say, that the choice depends on. */
  readonly unavailable: readonly string[];
}

const BED =
  /\b(hotel|inn|lodge|lodging|resort|chalet|cabin|motel|hostel|b&b|bed and breakfast|guest ?house|condo|apartment|suite|vacation rental|accommodation|cottage|villa|townhouse)\b/i;
/** Things that talk about a stay or a night but are not a bed. */
const NOT_A_BED =
  /\b(tour|tours|dinner|snowcat|sleigh|ride|excursion|lesson|lessons|rental shop|ski rental|equipment|show|event|restaurant|cafe|caf[eé]|pub|bar|grill|spa|shuttle|parking)\b/i;

export function isLodging(title: string, subtype: string | undefined): boolean {
  if (NOT_A_BED.test(`${title} ${subtype ?? ""}`) && !BED.test(subtype ?? ""))
    return false;
  if (NOT_A_BED.test(subtype ?? "")) return false;
  return BED.test(subtype ?? "") || (BED.test(title) && !NOT_A_BED.test(title));
}

const rad = (d: number) => (d * Math.PI) / 180;
function kmBetween(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const x =
    rad(b.longitude - a.longitude) *
    Math.cos(rad((a.latitude + b.latitude) / 2));
  const y = rad(b.latitude - a.latitude);
  return Math.hypot(x, y) * 6371;
}

export function compareStay(input: {
  pool: readonly Experience[];
  scope: Scope;
  request: PlanRequest;
  date: string;
  /** When the planned day's first stop starts, in minutes. */
  firstAt: number;
  firstTitle?: string;
}): StayComparison {
  const { pool, scope, request, date } = input;
  const venue = request.compareStay?.venue;
  const beds: StayLodging[] = [];
  const seen = new Set<string>();
  for (const e of pool) {
    const s = stopFrom(e, scope.origin, scope.zone);
    if (!s || s.km > scope.withinKm) continue;
    if (!isLodging(s.title, s.subtype)) continue;
    if (venue && !namesPlace(s.title, venue)) continue;
    const key = sameName(s.title);
    if (seen.has(key)) continue;
    seen.add(key);
    beds.push({
      id: s.id,
      title: s.title,
      kind: s.subtype ?? "lodging",
      href: `/passport/${s.id}`,
      km: s.km,
      ...(s.price ? { price: s.price } : {}),
    });
  }
  beds.sort((a, b) => a.km - b.km);
  const lodging = beds.slice(0, venue ? 2 : 3);
  const night = addDays(date, -1);
  const nightLabel = longDay(night).replace(/, \d{4}$/, "");
  const dayLabel = longDay(date).split(",")[0]!;
  const bed = lodging[0];

  // The nearest bigger town Passport knows, for a drive estimate it can label honestly.
  const towns = DISCOVERY_TOWNS.map((t) => ({
    name: t.name.replace(/, BC$/, ""),
    km: kmBetween(
      { latitude: scope.origin.latitude, longitude: scope.origin.longitude },
      { latitude: t.latitude, longitude: t.longitude },
    ),
  }))
    .filter((t) => t.km > 3)
    .sort((a, b) => a.km - b.km)[0];
  const drive = towns ? travel(Math.round(towns.km * 1.3), "drive") : undefined;

  const stay: string[] = [];
  if (bed) {
    stay.push(
      `${bed.title} is an Atlas ${bed.kind} ${bed.km <= 1.5 ? "in the village" : `${bed.km} km from the village centre`}${venue ? ", the one you named" : ""}.`,
    );
    stay.push(
      bed.price
        ? `Atlas's price words: ${bed.price}`
        : "Atlas lists no room rate for it.",
    );
    stay.push(
      input.firstTitle
        ? `${dayLabel} starts with no drive: ${input.firstTitle} at ${clock(input.firstAt)}.`
        : `${dayLabel} starts with no drive.`,
    );
  } else {
    stay.push(
      venue
        ? `Atlas holds no lodging called "${venue}" around ${scope.name}, so I can't price or describe it.`
        : `Atlas holds no lodging records around ${scope.name} yet.`,
    );
  }
  const go: string[] = [];
  if (drive && towns) {
    const leave = Math.max(0, input.firstAt - drive.min);
    go.push(
      `You didn't say where you'd start. From ${towns.name} (the nearest town Passport knows) it's about ${towns.km.toFixed(0)} km straight-line, roughly ${drive.min} minutes by Passport's estimate. To be at ${input.firstTitle ?? "your first stop"} for ${clock(input.firstAt)} you'd leave about ${clock(leave)}.`,
    );
  } else
    go.push("Passport has no town near enough to estimate the drive from.");
  go.push("No room to pay for, and no night before the day.");
  go.push(
    "Winter road conditions are the road's, not Atlas's: check DriveBC before you set out.",
  );

  return {
    options: [
      {
        label: `Stay ${nightLabel}${bed ? ` at ${bed.title}` : ""}`,
        night,
        points: stay,
      },
      { label: `Drive up ${dayLabel} morning`, night: null, points: go },
    ],
    lodging,
    unavailable: [
      ...(bed && !bed.price
        ? [`A room rate for ${bed.title}`]
        : bed
          ? []
          : ["Which lodging you meant"]),
      ...(bed ? [`Whether ${bed.title} has a room free on ${nightLabel}`] : []),
      ...(bed ? ["Check-in and check-out times"] : []),
      "Road and parking conditions on the day",
    ],
  };
}
