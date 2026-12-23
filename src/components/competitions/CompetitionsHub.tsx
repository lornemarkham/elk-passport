"use client";

import { EventsBand } from "@/components/railjam/EventsBand";
import Link from "next/link";
import { useMemo, useState } from "react";
import { calendar } from "@/domain/competitions/season";
import { formatMoney, isAnnounced } from "@/domain/competitions/rules";
import {
  DIVISIONS,
  SPORTS,
  type Division,
  type Sport,
} from "@/domain/competitions/types";
import { mountainById, MOUNTAINS } from "@/domain/snow/mountains";
import { Card, StatusBadge, dateWords, inputCls, titleCase } from "./kit";
import { useCompetitions } from "./store";

export const COMPETITIONS_PATH = "/snow/sesh-wars/competitions";

/**
 * The competition calendar: what's on at which mountain, filterable by
 * sport, division and fee, with the organizer's door beside it. A proposal is
 * on the calendar only as a labelled proposal; a draft never is.
 */
export function CompetitionsHub({
  initialMountain,
}: {
  initialMountain?: string;
}) {
  const { all, mine, hydrated, today } = useCompetitions();
  const [mountain, setMountain] = useState(initialMountain ?? "");
  const [sport, setSport] = useState<Sport | "">("");
  const [division, setDivision] = useState<Division | "">("");
  const [fee, setFee] = useState<"" | "free" | "paid">("");

  const events = useMemo(
    () =>
      calendar(all, {
        mountainId: mountain || undefined,
        sport: sport || undefined,
        division: division || undefined,
        free: fee === "" ? undefined : fee === "free",
        from: today || undefined,
      }),
    [all, mountain, sport, division, fee, today],
  );
  const finished = useMemo(
    () =>
      calendar(all, { mountainId: mountain || undefined }).filter(
        (c) => c.status === "complete",
      ),
    [all, mountain],
  );

  return (
    <div
      className="mx-auto max-w-5xl space-y-6 px-4 py-8"
      data-testid="competitions-hub"
    >
      <header className="space-y-3">
        <p className="text-xs font-black tracking-[0.22em] text-[#a8322d] uppercase">
          Sesh Wars · Local competitions
        </p>
        <h1 className="font-[family-name:var(--font-sesh-display)] text-4xl uppercase sm:text-5xl">
          Real events. Real mountains.
        </h1>
        <p className="max-w-2xl text-base">
          Rail jams, style sessions, club slaloms and photo contests run by
          resorts, ski shops, clubs and independent organizers. Pick your
          division, register, ride, and watch the board move.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`${COMPETITIONS_PATH}/organize`}
            data-testid="organize-door"
            className="inline-flex min-h-12 items-center rounded-full border-2 border-[#2b2a27] bg-[#c8641e] px-6 text-sm font-extrabold text-white uppercase"
          >
            Organize a competition
          </Link>
          <Link
            href={`${COMPETITIONS_PATH}/season/${mountain || "silverstar"}`}
            className="inline-flex min-h-12 items-center rounded-full border-2 border-[#2b2a27] px-6 text-sm font-extrabold uppercase"
          >
            Season standings
          </Link>
          <Link
            href="/rail-jam"
            data-testid="rail-jam-pilot-door"
            className="inline-flex min-h-12 items-center rounded-full border-2 border-[#2b2a27] px-6 text-sm font-extrabold uppercase"
          >
            Rail Jam pilot (demonstration)
          </Link>
        </div>
      </header>

      {/* M2283 (HYPOTHESIS, reversible): /rail-jam is the coordinator entry
          point for the SilverStar pilot demo; this platform links to it. */}
      <Card testId="coordinator-door">
        <p className="text-sm">
          <strong>Showing this to an event coordinator?</strong> Start at the{" "}
          <Link href="/rail-jam" className="font-bold underline">
            Rail Jam pilot
          </Link>
          : a sample SilverStar event you can walk through on a phone in about
          ten minutes, from registration to published results.
        </p>
      </Card>

      <EventsBand resortId={mountain || "silverstar"} />

      <Card testId="honesty">
        <p className="text-sm">
          <strong>What&apos;s on this page is honest.</strong> An event is{" "}
          <em>announced</em> only after its organizer approves it and the
          resort&apos;s permission is on record. Anything else is a labelled
          proposal or demo. Passport takes no payment: a paid event says how to
          pay its organizer. Helmets are required at every event.
        </p>
      </Card>

      <div
        className="grid gap-3 sm:grid-cols-4"
        role="group"
        aria-label="Filter the calendar"
      >
        <label className="space-y-1 text-xs font-extrabold uppercase">
          Mountain
          <select
            className={inputCls}
            value={mountain}
            onChange={(e) => setMountain(e.target.value)}
            data-testid="filter-mountain"
          >
            <option value="">All mountains</option>
            {MOUNTAINS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-extrabold uppercase">
          Ski or snowboard
          <select
            className={inputCls}
            value={sport}
            onChange={(e) => setSport(e.target.value as Sport | "")}
          >
            <option value="">Both</option>
            {SPORTS.map((s) => (
              <option key={s} value={s}>
                {titleCase(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-extrabold uppercase">
          Division
          <select
            className={inputCls}
            value={division}
            onChange={(e) => setDivision(e.target.value as Division | "")}
          >
            <option value="">Any</option>
            {DIVISIONS.map((d) => (
              <option key={d} value={d}>
                {titleCase(d)}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-extrabold uppercase">
          Entry
          <select
            className={inputCls}
            value={fee}
            onChange={(e) => setFee(e.target.value as "" | "free" | "paid")}
          >
            <option value="">Free or paid</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </label>
      </div>

      <section aria-labelledby="upcoming" className="space-y-3">
        <h2
          id="upcoming"
          className="font-[family-name:var(--font-sesh-display)] text-2xl uppercase"
        >
          Coming up
        </h2>
        {!hydrated ? (
          <p>Loading the calendar…</p>
        ) : events.length === 0 ? (
          <Card>
            <p>
              Nothing listed for that yet. Be the first:{" "}
              <Link
                className="font-bold underline"
                href={`${COMPETITIONS_PATH}/organize`}
              >
                organize one
              </Link>
              .
            </p>
          </Card>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {events.map((c) => (
              <li key={c.id}>
                <Link
                  href={`${COMPETITIONS_PATH}/${c.id}`}
                  data-testid={`event-${c.id}`}
                  className="block h-full"
                >
                  <Card className="h-full space-y-2 transition hover:-translate-y-0.5">
                    <StatusBadge c={c} />
                    <h3 className="font-[family-name:var(--font-sesh-display)] text-xl uppercase">
                      {c.title}
                    </h3>
                    <p className="text-sm font-bold">
                      {dateWords(c.date)} ·{" "}
                      {mountainById(c.mountainId)?.name ?? c.mountainId}
                    </p>
                    <p className="text-sm">
                      {c.sports.map(titleCase).join(" & ")} ·{" "}
                      {c.divisions.map(titleCase).join(", ")} ·{" "}
                      {c.format === "team" ? "Teams" : "Individual"} ·{" "}
                      {formatMoney(c.fee)}
                    </p>
                    {!isAnnounced(c) ? (
                      <p className="text-xs font-bold text-[#a8322d]">
                        Proposal only. Not announced, not taking registrations.
                      </p>
                    ) : null}
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {finished.length ? (
        <section className="space-y-3">
          <h2 className="font-[family-name:var(--font-sesh-display)] text-2xl uppercase">
            Results
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {finished.map((c) => (
              <li key={c.id}>
                <Link
                  href={`${COMPETITIONS_PATH}/${c.id}?tab=results`}
                  className="block font-bold underline"
                >
                  {c.title} · {dateWords(c.date)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {mine.length ? (
        <section className="space-y-3" data-testid="yours">
          <h2 className="font-[family-name:var(--font-sesh-display)] text-2xl uppercase">
            Yours, on this device
          </h2>
          <ul className="space-y-2">
            {mine.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3">
                <StatusBadge c={c} />
                <Link
                  href={`${COMPETITIONS_PATH}/${c.id}`}
                  className="font-bold underline"
                >
                  {c.title || "Untitled"}
                </Link>
                <Link
                  href={`${COMPETITIONS_PATH}/organize/${c.id}`}
                  className="text-sm underline"
                >
                  Manage
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
