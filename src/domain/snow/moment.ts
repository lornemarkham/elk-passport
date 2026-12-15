import { momentFrom, type MomentTable } from "@/domain/experience/moment";

/**
 * **Snow's front door, by the clock** (M1898). The same four parts of a
 * mountain day SilverStar's front page reads (M1891), deciding which one thing
 * Snow offers first. Passport's reading of the time, never of a resort: no
 * line here says a lift is turning or snow has fallen.
 */
export type SnowMoment =
  "first-chair" | "on-the-hill" | "last-call" | "tonight";

/** One table for Snow and its mountains: 4 · 10 · 15 · 18. */
export const SNOW_DAY: MomentTable<SnowMoment> = [
  [4 * 60, "tonight"],
  [10 * 60, "first-chair"],
  [15 * 60, "on-the-hill"],
  [18 * 60, "last-call"],
];

export const snowMomentAt = (min: number): SnowMoment =>
  momentFrom(SNOW_DAY, "tonight", min);

export interface SnowLead {
  readonly kicker: string;
  readonly title: string;
  readonly line: string;
  readonly href: string;
  readonly cta: string;
}

export const SNOW_LEAD: Record<SnowMoment, SnowLead> = {
  "first-chair": {
    kicker: "First chair",
    title: "Is it a snow day?",
    line: "See what the mountain reported before the crew is out of bed.",
    href: "/snow/silverstar",
    cta: "SilverStar's snow report",
  },
  "on-the-hill": {
    kicker: "Everything in between",
    title: "Already out there?",
    line: "Start today's day on this phone in a minute: a meeting spot, a challenge, and lunch voted instead of argued.",
    href: "/snow/new",
    cta: "Start today's day",
  },
  "last-call": {
    kicker: "Last call",
    title: "Après o'clock.",
    line: "Boots off, stories on. Where SilverStar's village eats and drinks, and what's on tonight.",
    href: "/snow/silverstar#eat",
    cta: "Après at SilverStar",
  },
  tonight: {
    kicker: "After dark",
    title: "Plan the next one tonight.",
    line: "Name the day and send one link. The crew can have it voted by breakfast.",
    href: "/snow/new",
    cta: "Plan the next snow day",
  },
};
