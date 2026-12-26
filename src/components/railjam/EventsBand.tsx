"use client";

import Link from "next/link";
import { discoverable, spotsIn, spotsTotal } from "@/domain/railjam/manage";
import { brandOf } from "@/domain/railjam/types";
import { dateWords } from "./kit";
import { feeWords, spotsWords } from "./Landing";
import { todayISO } from "./manage/common";
import { rjBase } from "./kit";
import { useRailJam } from "./store";

/**
 * GHAD discovery for organizer-run events: lists events an organizer has
 * approved (and the labelled demonstration) for one mountain. Renders nothing
 * until the device store is ready, or when there is nothing to list.
 */
export function EventsBand({
  resortId,
  tone = "light",
}: {
  resortId: string;
  tone?: "light" | "dark";
}) {
  const { ready, events } = useRailJam();
  if (!ready) return null;
  const list = discoverable(events, todayISO(), { resortId });
  if (!list.length) return null;
  const mountain = brandOf(resortId).mountain;
  const dark = tone === "dark";
  return (
    <section
      data-testid="events-band"
      aria-label={`Events at ${mountain}`}
      className={`space-y-3 rounded-3xl p-5 sm:p-6 ${dark ? "bg-[#1a1712] text-[#efe6cf]" : "bg-white ring-1 ring-black/[0.07]"}`}
    >
      <h3 className="text-xl font-black">Events at {mountain}</h3>
      <ul className="space-y-3">
        {list.map((e) => {
          const s = spotsTotal(e);
          const divFull = e.divisions.every((d) => {
            const x = spotsIn(e, d.id);
            return x.left === 0;
          });
          const full = s.left === 0 || divFull;
          const places =
            s.cap === null &&
            e.divisions.every((d) => spotsIn(e, d.id).cap === null)
              ? null
              : full
                ? "Waitlist"
                : spotsWords(e, e.divisions[0]!.id);
          return (
            <li
              key={e.id}
              data-testid="events-band-item"
              className={`rounded-2xl border p-3 ${dark ? "border-white/20" : "border-[#d5dde8]"}`}
            >
              <p className="font-extrabold">{e.title}</p>
              <p className="text-sm opacity-80">
                {dateWords(e.date)} · {e.startTime} · {feeWords(e)}
                {places ? ` · ${places}` : ""}
              </p>
              {e.demo ? (
                <p className="text-xs font-bold opacity-70">
                  Demonstration, not an announced event.
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2 text-sm font-bold">
                <Link
                  href={`${rjBase}/${e.id}/event`}
                  className="inline-flex min-h-11 items-center rounded-full border-2 border-current px-4"
                >
                  See the event
                </Link>
                <Link
                  href={`${rjBase}/${e.id}/register`}
                  className="inline-flex min-h-11 items-center rounded-full border-2 border-current px-4"
                >
                  Register
                </Link>
                <Link
                  href={`${rjBase}/${e.id}/event#landing-watch`}
                  className="inline-flex min-h-11 items-center rounded-full border-2 border-current px-4"
                >
                  I&apos;m going to watch
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
