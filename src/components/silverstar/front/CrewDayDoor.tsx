"use client";

import { useEffect, useState } from "react";
import { CREW_SEED_MAX, crewDayHref } from "@/domain/silverstar/front";
import { PLAN_STORE, decodePlan } from "@/domain/silverstar/plan";
import type { PhotoId } from "../photos";
import { Door } from "./parts";
import { DAY_CHANGED } from "./StopActions";

const chosen = (): string[] => {
  try {
    return decodePlan(localStorage.getItem(PLAN_STORE)).items.map((i) => i.id);
  } catch {
    return [];
  }
};

/**
 * **The Snow Day door, carrying what was chosen** (M1898). Cards added to
 * this phone's SilverStar day (+ My day) go with the crew: the door's link
 * names them, and the new snow day opens with each one already on the list
 * the crew votes on. With nothing chosen it is the plain door.
 */
export function CrewDayDoor({
  mountainId = "silverstar",
  name = "SilverStar",
  photo = "village",
  carriesDay = true,
}: {
  readonly mountainId?: string;
  readonly name?: string;
  readonly photo?: PhotoId;
  /** Whether this phone's guide day (+ My day) exists for this mountain. */
  readonly carriesDay?: boolean;
} = {}) {
  const [ids, setIds] = useState<readonly string[]>([]);
  useEffect(() => {
    if (!carriesDay) return;
    const read = () => setIds(chosen());
    read();
    window.addEventListener(DAY_CHANGED, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(DAY_CHANGED, read);
      window.removeEventListener("storage", read);
    };
  }, [carriesDay]);
  const n = Math.min(ids.length, CREW_SEED_MAX);
  return (
    <Door
      testId="door-snow-day"
      href={crewDayHref(ids, mountainId)}
      photo={photo}
      kicker="Snow Day"
      title="Plan it together."
      line="Send one link. The crew votes the day, lunch and après, calls predictions and keeps the story — no account needed to start."
      cta={
        n > 0
          ? `Start a crew day with ${n === 1 ? "your pick" : `your ${n} picks`}`
          : "Start a crew day"
      }
    >
      {n > 0 && (
        <p className="text-xs text-white/80" data-testid="crew-day-seeded">
          What&apos;s in your {name} day goes on the crew&apos;s list to vote
          on.
        </p>
      )}
    </Door>
  );
}
