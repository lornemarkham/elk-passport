"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ZONE } from "@/domain/experience/eventTime";
import { wallMinutes } from "@/domain/experience/legalTime";
import { SNOW_LEAD, snowMomentAt, type SnowMoment } from "@/domain/snow/moment";

/**
 * **What Snow offers first, by the clock** (M1898): first chair, the hill,
 * last call, tonight — the moment SilverStar's front page reads, on Snow's
 * own door. The page stays static: the mountain's time is read on the phone
 * after it loads (through `legalTime`, so an old tz database cannot disagree),
 * and nothing is drawn until then, so the server and the phone never differ.
 */
export function SnowMomentLead() {
  const [moment, setMoment] = useState<SnowMoment | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the clock is the phone's; a static page cannot know it
    setMoment(snowMomentAt(wallMinutes(new Date(), ZONE)));
  }, []);
  if (!moment) return null;
  const lead = SNOW_LEAD[moment];
  return (
    <Link
      href={lead.href}
      data-testid="snow-moment"
      data-moment={moment}
      className="flex flex-wrap items-center gap-4 rounded-[20px] border border-[var(--sn-line)] bg-white/[0.06] p-5 transition hover:bg-white/[0.1]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-black tracking-[0.2em] text-[var(--sn-aurora)] uppercase">
          {lead.kicker}
        </span>
        <span className="block text-2xl font-black tracking-tight sm:text-3xl">
          {lead.title}
        </span>
        <span className="block text-sm text-[var(--sn-ice)]/85">
          {lead.line}
        </span>
      </span>
      <span className="rounded-full bg-[var(--sn-ice)] px-5 py-3 text-sm font-black text-[var(--sn-deep)]">
        {lead.cta} →
      </span>
    </Link>
  );
}
