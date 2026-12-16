"use client";

import { useState } from "react";
import { ConditionsCard } from "./ConditionsCard";

/** The sky at SilverStar for today, with its offline copy; the page is a server component. */
export function SilverStarConditions({
  today,
  mountainName = "SilverStar",
}: {
  today: string;
  /** Any mountain in `MOUNTAINS` (M1965: the mountain template's fallback). */
  mountainName?: string;
}) {
  const [now] = useState(() => new Date());
  return (
    <ConditionsCard
      mountainName={mountainName}
      date={today}
      today={today}
      now={now}
    />
  );
}
