"use client";

import { useState } from "react";
import { ConditionsCard } from "./ConditionsCard";

/** The sky at SilverStar for today, with its offline copy; the page is a server component. */
export function SilverStarConditions({ today }: { today: string }) {
  const [now] = useState(() => new Date());
  return (
    <ConditionsCard
      mountainName="SilverStar"
      date={today}
      today={today}
      now={now}
    />
  );
}
