"use client";

import Link from "next/link";
import { useState } from "react";
import { COUNTING, seasonOf, standings } from "@/domain/competitions/season";
import { mountainById } from "@/domain/snow/mountains";
import { Card, dateWords } from "./kit";
import { COMPETITIONS_PATH } from "./CompetitionsHub";
import { useCompetitions } from "./store";

/**
 * The season at a mountain: points across every event the organizers have
 * confirmed as official. A provisional table moves nothing.
 */
export function Standings({ mountainId }: { mountainId: string }) {
  const { all, data, hydrated, today } = useCompetitions();
  const [season, setSeason] = useState("");
  const name = mountainById(mountainId)?.name ?? mountainId;
  const seasons = [
    ...new Set([
      ...(today ? [seasonOf(today)] : []),
      ...all.filter((c) => c.mountainId === mountainId).map((c) => c.season),
    ]),
  ]
    .sort()
    .reverse();
  const current = season || seasons[0] || "";
  const tables = current
    ? standings(all, data, { mountainId, season: current })
    : [];
  const counted = all.filter(
    (c) =>
      c.mountainId === mountainId &&
      c.season === current &&
      c.status === "complete" &&
      c.resultsOfficial,
  );
  const upcoming = all.filter(
    (c) =>
      c.mountainId === mountainId &&
      c.season === current &&
      c.status !== "complete" &&
      c.status !== "cancelled" &&
      c.status !== "draft",
  );

  return (
    <div
      className="mx-auto max-w-4xl space-y-5 px-4 py-8"
      data-testid="standings"
    >
      <header className="space-y-2">
        <p className="text-xs font-black tracking-[0.22em] text-[#a8322d] uppercase">
          <Link href={COMPETITIONS_PATH} className="underline">
            Local competitions
          </Link>{" "}
          · {name}
        </p>
        <h1 className="font-[family-name:var(--font-sesh-display)] text-4xl uppercase">
          Season standings
        </h1>
        <p className="text-sm">
          Points from every <strong>official</strong> result this season at{" "}
          {name}. Your best {COUNTING} events count; a win is 100, second 80,
          third 60. Provisional tables never move the season.
        </p>
        {seasons.length > 1 ? (
          <select
            aria-label="Season"
            className="min-h-11 rounded-lg border-2 border-[#2b2a27] bg-white px-3"
            value={current}
            onChange={(e) => setSeason(e.target.value)}
          >
            {seasons.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : (
          <p className="text-sm font-bold">Season {current}</p>
        )}
      </header>

      {!hydrated ? (
        <p>Loading…</p>
      ) : tables.length === 0 ? (
        <Card testId="no-standings">
          <h2 className="text-lg font-black uppercase">
            No official results yet this season
          </h2>
          <p className="mt-1 text-sm">
            The table starts the day an organizer confirms the first
            event&apos;s results.
            {upcoming.length
              ? ` ${upcoming.length} event${upcoming.length === 1 ? " is" : "s are"} on the calendar.`
              : ""}
          </p>
          <Link
            className="mt-3 inline-block font-bold underline"
            href={COMPETITIONS_PATH}
          >
            See the calendar
          </Link>
        </Card>
      ) : (
        tables.map((t) => (
          <Card key={t.id} className="space-y-2" testId={`standing-${t.id}`}>
            <h2 className="text-lg font-black uppercase">{t.label}</h2>
            <ol className="divide-y divide-[#2b2a27]/20 text-sm">
              {t.rows.map((r) => (
                <li
                  key={`${t.id}-${r.name}`}
                  className="flex items-center gap-3 py-2"
                >
                  <span className="w-8 text-lg font-black">{r.rank}</span>
                  <span className="min-w-0 flex-1">
                    <strong>{r.name}</strong>
                    <span className="block text-xs opacity-70">
                      {r.events} event{r.events === 1 ? "" : "s"} · {r.wins} win
                      {r.wins === 1 ? "" : "s"} · places {r.results.join(", ")}
                    </span>
                  </span>
                  <span className="font-black tabular-nums">
                    {r.points} pts
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        ))
      )}
      {counted.length ? (
        <p className="text-sm">
          Counting:{" "}
          {counted.map((c) => `${c.title} (${dateWords(c.date)})`).join("; ")}.
        </p>
      ) : null}
    </div>
  );
}
