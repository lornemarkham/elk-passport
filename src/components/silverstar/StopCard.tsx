"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, btn, btnOn, muted } from "@/components/snow/kit";
import { clock } from "@/domain/silverstar/plan";
import { dayLabel } from "@/domain/silverstar/series";
import { TYPE_EMOJI, TYPE_LABEL, type Stop } from "@/domain/silverstar/stops";

export interface Resort {
  readonly page?: string;
  readonly menus: readonly string[];
}

/** Directions to a point, from wherever the visitor is: a link, no tracking. */
export const directionsUrl = (lat: number, lng: number): string =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

/** What Atlas states about when a stop is on, in the visitor's words. */
export function whenLine(s: Stop): string {
  const w = s.when;
  const time =
    w.startMin !== undefined
      ? `${clock(w.startMin)}${w.endMin !== undefined && w.endMin > w.startMin ? ` – ${clock(w.endMin)}` : ""}`
      : undefined;
  if (w.day)
    return `${dayLabel(w.day)}${time ? ` · ${time}` : " · time not stated"}`;
  if (w.hours?.length) return w.hours.join(" · ");
  return "Hours and dates: Atlas doesn't say";
}

const SETTING = {
  indoor: "Indoors",
  outdoor: "Outdoors",
  mixed: "Indoor and outdoor",
} as const;

/**
 * **One village stop, with every fact labelled by who said it.**
 *
 * Atlas's words are plain. Passport's own suggestions (a family or date-night
 * fit) carry "Passport's idea". What Atlas does not say is listed on the
 * card rather than left blank, so an absent price is never read as free.
 */
export function StopCard({
  stop,
  resort,
  unsure = [],
  inPlan,
  selected,
  onAdd,
  onSelect,
}: {
  readonly stop: Stop;
  readonly resort?: Resort;
  readonly unsure?: readonly string[];
  readonly inPlan: boolean;
  readonly selected?: boolean;
  readonly onAdd: () => void;
  readonly onSelect?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const pic = stop.picture && !broken ? stop.picture : undefined;
  const isEvent = stop.kind === "Event";
  return (
    <Card
      id={`stop-${stop.id}`}
      data-testid="stop-card"
      data-type={stop.type}
      data-selected={selected ? "true" : undefined}
      className={`flex flex-col gap-2 ${selected ? "ring-2 ring-[var(--sn-aurora)]" : ""}`}
    >
      {pic && (
        <figure className="-m-4 mb-1 overflow-hidden rounded-t-[20px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={pic.src}
            alt={pic.alt || stop.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="h-36 w-full object-cover"
          />
          <figcaption className="px-4 py-1 text-[11px] opacity-75">
            {[pic.label, stop.credit].filter(Boolean).join(" · ") ||
              "Photo from Atlas"}
          </figcaption>
        </figure>
      )}
      <p className="text-xs font-bold tracking-wide uppercase opacity-80">
        <span aria-hidden="true">{TYPE_EMOJI[stop.type]}</span>{" "}
        {TYPE_LABEL[stop.type]}
        {stop.subtype ? ` · ${stop.subtype}` : ""}
        {" · "}
        <span data-testid="nature-badge">{isEvent ? "Event" : "Place"}</span>
      </p>
      <h3 className="text-lg leading-tight font-black">{stop.title}</h3>
      <p className="text-sm font-semibold" data-testid="stop-when">
        {whenLine(stop)}
      </p>
      <p className={`text-sm ${muted} ${open ? "" : "line-clamp-3"}`}>
        {stop.description || "Atlas holds no description yet."}
      </p>
      {stop.description.length > 140 && (
        <button
          type="button"
          className="self-start text-sm underline"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Less" : "More"}
        </button>
      )}
      <ul
        className="flex flex-wrap gap-1.5 text-xs"
        aria-label="What Atlas says"
      >
        <li className={`${btn} !min-h-0 px-2.5 py-1`}>
          {stop.km <= 0.5 ? "In the village" : `${stop.km} km from the village`}
        </li>
        {stop.setting !== "unknown" && (
          <li className={`${btn} !min-h-0 px-2.5 py-1`}>
            {SETTING[stop.setting]}
          </li>
        )}
        {stop.kids === "suitable" && (
          <li className={`${btn} !min-h-0 px-2.5 py-1`}>All ages</li>
        )}
        {stop.kids === "not-suitable" && (
          <li className={`${btn} !min-h-0 px-2.5 py-1`}>Adults only</li>
        )}
        {stop.price && (
          <li className={`${btn} !min-h-0 px-2.5 py-1`}>{stop.price}</li>
        )}
        {stop.cost === "free" && (
          <li className={`${btn} !min-h-0 px-2.5 py-1`}>Free</li>
        )}
      </ul>
      {(stop.familyFit || stop.dateNight) && (
        <p className="text-xs opacity-80">
          Passport&apos;s idea:{" "}
          {[
            stop.familyFit && "good with kids",
            stop.dateNight && "good for two",
          ]
            .filter(Boolean)
            .join(" · ")}
          . Atlas states no audience for it.
        </p>
      )}
      <p className="text-xs opacity-75" data-testid="stop-unknown">
        {stop.unknown.length
          ? `Atlas doesn't say: ${stop.unknown.join(", ")}.`
          : "Atlas states everything we show here."}
        {unsure.length
          ? ` Not confirmed for your filters: ${unsure.join(", ")}.`
          : ""}
      </p>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          data-testid="add-to-day"
          aria-pressed={inPlan}
          className={`${btn} ${inPlan ? btnOn : ""}`}
          onClick={onAdd}
        >
          {inPlan ? "✓ In my day" : "+ Add to my day"}
        </button>
        {stop.at && (
          <a
            className={`${btn} inline-flex items-center`}
            href={directionsUrl(stop.at.lat, stop.at.lng)}
            target="_blank"
            rel="noreferrer"
          >
            Directions ↗
          </a>
        )}
        {onSelect && stop.at && (
          <button type="button" className={btn} onClick={onSelect}>
            On the map
          </button>
        )}
        {resort?.menus[0] && (
          <a
            className={`${btn} inline-flex items-center`}
            href={resort.menus[0]}
            target="_blank"
            rel="noreferrer"
          >
            Menu ↗
          </a>
        )}
        {resort?.page && (
          <a
            className={`${btn} inline-flex items-center`}
            href={resort.page}
            target="_blank"
            rel="noreferrer"
          >
            Resort page ↗
          </a>
        )}
        {!isEvent && (
          <Link
            className={`${btn} inline-flex items-center`}
            href={`/places/${stop.id}`}
          >
            Details
          </Link>
        )}
      </div>
    </Card>
  );
}
