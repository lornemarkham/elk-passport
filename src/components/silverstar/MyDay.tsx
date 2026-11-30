"use client";

import { useState } from "react";
import { Card, btn, btnOn, field } from "@/components/snow/kit";
import {
  SAMPLE_WANTS,
  clock,
  encodePlan,
  layout,
  span,
  starter,
  type Flag,
  type Placed,
  type Plan,
} from "@/domain/silverstar/plan";
import { dayLabel } from "@/domain/silverstar/series";
import { TYPE_EMOJI, type Stop } from "@/domain/silverstar/stops";
import { directionsUrl } from "./StopCard";

const BASIS: Record<Placed["basis"], string> = {
  stated: "time published by the organiser",
  visit: "Atlas's typical visit",
  estimate: "Passport's estimate: Atlas holds no length",
};

function flagText(f: Flag): string {
  switch (f.kind) {
    case "overlap":
      return `It happens at its own fixed time, which clashes with your plan after ${f.with}. Reorder your day or drop a stop.`;
    case "wrong-day":
      return f.day
        ? `Atlas dates this ${dayLabel(f.day)}, not your day.`
        : "Atlas's schedule for this doesn't include your day.";
    case "no-time":
      return "Atlas has the date but no start time: check with the organiser.";
    case "hours-unconfirmed":
      return "Opening hours are quoted from the publisher: check they cover your time.";
    case "before-arrival":
      return "This starts before you arrive.";
    case "unknown-stop":
      return "Atlas no longer lists this stop.";
  }
}

const HOURS = Array.from({ length: 15 }, (_, i) => 7 + i);

/**
 * **Build a day at SilverStar.** Arrive at a time, add stops in order, and
 * the day is laid out with a start and an end for each, how far apart they
 * are on foot, and a plain note on anything that will not work. A time is
 * labelled with where it came from: published, Atlas's typical visit, or
 * Passport's own estimate.
 */
export function MyDay({
  plan,
  stops,
  today,
  suggestDate,
  onChange,
}: {
  readonly plan: Plan;
  readonly stops: readonly Stop[];
  readonly today: string;
  /** The day the visitor is browsing, used when the plan has none yet. */
  readonly suggestDate: string;
  readonly onChange: (p: Plan) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [missing, setMissing] = useState<readonly string[]>([]);
  const byId = new Map(stops.map((s) => [s.id, s]));
  const placed = layout(plan, byId);
  const move = (i: number, d: -1 | 1) => {
    const items = [...plan.items];
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    onChange({ ...plan, items });
  };
  const sample = () => {
    const date = plan.date || suggestDate || today;
    const s = starter(stops, date, plan.arriveMin, SAMPLE_WANTS);
    setMissing(s.missing.map((m) => m));
    onChange(s.plan);
  };
  const share = async () => {
    const url = `${location.origin}/snow/silverstar/explore?plan=${encodeURIComponent(encodePlan(plan))}`;
    try {
      if (navigator.share)
        await navigator.share({ title: "My SilverStar day", url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      /* a dismissed share sheet is not an error */
    }
  };
  const end = placed.length ? placed[placed.length - 1].endMin : plan.arriveMin;
  return (
    <section
      id="my-day"
      aria-labelledby="my-day-h"
      className="scroll-mt-24 space-y-3"
    >
      <h2 id="my-day-h" className="text-2xl font-black">
        My day at SilverStar
      </h2>
      <Card className="space-y-4" data-testid="my-day">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-semibold">
            Day
            <input
              type="date"
              className={`${field} mt-1 block`}
              min={today}
              value={plan.date}
              onChange={(e) => onChange({ ...plan, date: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            Arrive at
            <select
              className={`${field} mt-1 block`}
              value={plan.arriveMin}
              data-testid="arrive-at"
              onChange={(e) =>
                onChange({ ...plan, arriveMin: Number(e.target.value) })
              }
            >
              {HOURS.flatMap((h) => [h * 60, h * 60 + 30]).map((m) => (
                <option key={m} value={m}>
                  {clock(m)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={btn}
            data-testid="sample-day"
            onClick={sample}
          >
            Try: tubing, dinner, skating, live music
          </button>
        </div>
        {missing.length > 0 && (
          <p className="text-sm" role="status" data-testid="sample-missing">
            Atlas has nothing for {missing.join(" and ")} on that day yet, so it
            isn&apos;t in your day. Pick another day, or add something yourself.
          </p>
        )}
        {placed.length === 0 ? (
          <p className="text-sm opacity-80">
            Nothing in your day yet. Add stops with &ldquo;+ Add to my
            day&rdquo;. You arrive at {clock(plan.arriveMin)}
            {plan.date ? ` on ${dayLabel(plan.date)}` : ""}.
          </p>
        ) : (
          <ol className="space-y-3" data-testid="day-timeline">
            <li className="text-sm font-semibold">
              {clock(plan.arriveMin)} · Arrive
              {plan.date ? ` · ${dayLabel(plan.date)}` : ""}
            </li>
            {placed.map((p, i) => (
              <li
                key={`${p.id}-${i}`}
                className="space-y-1 border-l-2 border-[var(--sn-aurora)] pl-3"
                data-testid="day-stop"
              >
                {p.walkMin > 0 && (
                  <p className="text-xs opacity-70">
                    About {p.walkMin} min on foot (straight line)
                  </p>
                )}
                <p className="font-bold">
                  {clock(p.startMin)} – {clock(p.endMin)} ·{" "}
                  <span aria-hidden="true">
                    {p.stop ? TYPE_EMOJI[p.stop.type] : "?"}
                  </span>{" "}
                  {p.stop?.title ?? "Unknown stop"}
                </p>
                <p className="text-xs opacity-75">
                  {span(p.endMin - p.startMin)}: {BASIS[p.basis]}
                </p>
                {p.flags.map((f) => (
                  <p
                    key={f.kind}
                    className="text-sm font-semibold text-[var(--sn-glow)]"
                    role="note"
                  >
                    ⚠ {flagText(f)}
                  </p>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className={btn}
                    aria-label={`Move ${p.stop?.title ?? "stop"} earlier`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className={btn}
                    aria-label={`Move ${p.stop?.title ?? "stop"} later`}
                    disabled={i === placed.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className={btn}
                    onClick={() =>
                      onChange({
                        ...plan,
                        items: plan.items.filter((_, k) => k !== i),
                      })
                    }
                  >
                    Remove
                  </button>
                  {p.stop?.at && (
                    <a
                      className={`${btn} inline-flex items-center`}
                      href={directionsUrl(p.stop.at.lat, p.stop.at.lng)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Directions ↗
                    </a>
                  )}
                </div>
              </li>
            ))}
            <li className="text-sm font-semibold">
              {clock(end)} · End of your day
            </li>
          </ol>
        )}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`${btn} ${copied ? btnOn : ""}`}
            disabled={plan.items.length === 0}
            onClick={share}
          >
            {copied ? "✓ Link copied" : "Share my day"}
          </button>
          <button
            type="button"
            className={btn}
            disabled={plan.items.length === 0}
            onClick={() => onChange({ ...plan, items: [] })}
          >
            Clear
          </button>
        </div>
      </Card>
    </section>
  );
}
