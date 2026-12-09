"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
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

const CHIP = `${btn} !min-h-0 px-2.5 py-1 text-xs`;

/**
 * **One village stop, compact, with every fact labelled by who said it.**
 *
 * The photograph and the title open its details on the card.
 * Atlas's words are plain. Passport's own suggestions (a family or date-night
 * fit) carry "Passport's idea". What Atlas does not say is listed on the card
 * rather than left blank, so an absent price is never read as free.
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
  const long = stop.description.length > 110;

  // The photograph and the title open the card's own details. Atlas's village
  // records are Experiences, not Places, so there is no page to send them to.
  const opener = (children: ReactNode, className: string) => (
    <button
      type="button"
      className={`${className} text-left`}
      aria-expanded={open}
      onClick={() => setOpen(!open)}
    >
      {children}
    </button>
  );

  return (
    <Card
      id={`stop-${stop.id}`}
      data-testid="stop-card"
      data-type={stop.type}
      data-selected={selected ? "true" : undefined}
      className={`flex h-full flex-col ${selected ? "ring-2 ring-[var(--sn-aurora)]" : ""}`}
    >
      {opener(
        <>
          {pic ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={pic.src}
              alt={pic.alt || stop.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setBroken(true)}
              className="aspect-[16/9] w-full object-cover"
            />
          ) : (
            // A plain frame, never a borrowed photo (§12): the same shape as a
            // picture, so a card without one lines up with its neighbours.
            <span
              aria-hidden="true"
              className="flex aspect-[16/9] w-full items-center justify-center bg-white/5 text-4xl"
            >
              {TYPE_EMOJI[stop.type]}
            </span>
          )}
        </>,
        "-m-4 mb-1 block w-[calc(100%+2rem)] overflow-hidden rounded-t-[20px]",
      )}
      <div className="flex flex-1 flex-col gap-2">
        <p className="text-[11px] font-bold tracking-wide uppercase opacity-80">
          <span aria-hidden="true">{TYPE_EMOJI[stop.type]}</span>{" "}
          {TYPE_LABEL[stop.type]}
          {stop.subtype ? ` · ${stop.subtype}` : ""}
          {" · "}
          <span data-testid="nature-badge">{isEvent ? "Event" : "Place"}</span>
        </p>
        <h3 className="text-lg leading-tight font-black">
          {opener(stop.title, "hover:underline underline-offset-4")}
        </h3>
        <p className="text-sm font-semibold" data-testid="stop-when">
          {whenLine(stop)}
        </p>
        <ul className="flex flex-wrap gap-1.5" aria-label="What Atlas says">
          {stop.km > 0.5 && <li className={CHIP}>{stop.km} km away</li>}
          {stop.locality && (
            <li className={CHIP}>
              {/silver\s*star/i.test(stop.locality)
                ? "On the mountain"
                : stop.locality}
            </li>
          )}
          {stop.setting !== "unknown" && (
            <li className={CHIP}>{SETTING[stop.setting]}</li>
          )}
          {stop.kids === "suitable" && <li className={CHIP}>All ages</li>}
          {stop.kids === "not-suitable" && (
            <li className={CHIP}>Adults only</li>
          )}
          {stop.price && <li className={CHIP}>{stop.price}</li>}
          {stop.cost === "free" && <li className={CHIP}>Free</li>}
        </ul>
        <p
          className={`text-sm ${muted} ${open || !long ? "" : "line-clamp-2"}`}
        >
          {stop.description || "Atlas holds no description yet."}
        </p>
        {open && (stop.familyFit || stop.dateNight) && (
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
            className={`${btn} !min-h-10 ${inPlan ? btnOn : ""}`}
            onClick={onAdd}
          >
            {inPlan ? "✓ In my day" : "+ Add to day"}
          </button>
          {stop.at && (
            <a
              className={`${btn} inline-flex !min-h-10 items-center`}
              href={directionsUrl(stop.at.lat, stop.at.lng)}
              target="_blank"
              rel="noreferrer"
            >
              Directions ↗
            </a>
          )}
        </div>
        <div className="flex flex-wrap gap-3 text-sm">
          {/* Atlas's whole record lives on the subject page (M1440): `/places`
              reads the Places catalogue only, so a pub or an event 404s there. */}
          <Link
            className="underline"
            href={`/passport/${stop.id}`}
            data-testid="stop-details"
          >
            Full details
          </Link>
          {onSelect && stop.at && (
            <button type="button" className="underline" onClick={onSelect}>
              On the map
            </button>
          )}
          {long && (
            <button
              type="button"
              className="underline"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? "Less" : "More"}
            </button>
          )}
          {resort?.menus[0] && (
            <a
              className="underline"
              href={resort.menus[0]}
              target="_blank"
              rel="noreferrer"
            >
              Menu ↗
            </a>
          )}
          {resort?.page && (
            <a
              className="underline"
              href={resort.page}
              target="_blank"
              rel="noreferrer"
            >
              Resort page ↗
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}
