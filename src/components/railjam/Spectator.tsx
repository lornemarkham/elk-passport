"use client";

import Link from "next/link";
import { useState } from "react";
import { schedule } from "@/domain/railjam/operations";
import { publicEvent } from "@/domain/railjam/manage";
import {
  tieBreakWords,
  boards,
  runScores,
  runningHeat,
} from "@/domain/railjam/scoring";
import {
  brandOf,
  type RailEvent,
  type ScoreEntry,
} from "@/domain/railjam/types";
import {
  Btn,
  Card,
  Chip,
  dateWords,
  fmt,
  Loading,
  NotFound,
  Page,
  Poster,
  Qr,
  rjBase,
  sportWord,
  Tabs,
} from "./kit";
import { useRailJam } from "./store";

export function SponsorStrip({ event }: { event: RailEvent }) {
  if (event.sponsors.length === 0) return null;
  return (
    <Card testId="rj-sponsors" title="Thanks to our partners">
      <ul className="grid gap-2 sm:grid-cols-3">
        {event.sponsors.map((s) => (
          <li
            key={s.id}
            className="rounded-xl border border-dashed border-[#b9c4d3] bg-[#f4f6f9] p-3 text-sm"
          >
            <Chip tone={s.confirmed ? "ok" : "warn"}>
              {s.confirmed ? s.tier : `${s.tier} · placeholder`}
            </Chip>
            <p className="mt-1 font-bold">{s.name}</p>
            <p className="text-xs text-[#14202e]/80">{s.line}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function NowRiding({ event, log }: { event: RailEvent; log: ScoreEntry[] }) {
  const heat = runningHeat(event.heats);
  const sched = schedule(event);
  if (!heat) {
    const next = sched.find((s) => s.heat.status === "scheduled");
    return (
      <Card testId="rj-now">
        <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
          {event.resultsPublished ? "Event finished" : "Between heats"}
        </p>
        <p className="text-xl font-extrabold">
          {event.resultsPublished
            ? "Official results are in."
            : next
              ? `Next up: ${next.heat.name} at ${next.time}`
              : "Waiting for the next heat"}
        </p>
      </Card>
    );
  }
  const rs = runScores(event, log);
  const riderId = heat.riderIds[heat.pos]!;
  const rider = event.riders.find((r) => r.id === riderId)!;
  const mine = rs.find(
    (r) => r.riderId === riderId && r.heatId === heat.id && r.run === heat.run,
  );
  const deck = heat.riderIds
    .slice(heat.pos + 1, heat.pos + 3)
    .map((id) => event.riders.find((r) => r.id === id)!);
  const prev =
    heat.pos > 0
      ? event.riders.find((r) => r.id === heat.riderIds[heat.pos - 1])
      : undefined;
  const prevScore = prev
    ? rs.find(
        (r) =>
          r.riderId === prev.id && r.heatId === heat.id && r.run === heat.run,
      )
    : undefined;
  return (
    <Card testId="rj-now" className="border-2">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="live">● Live now</Chip>
        <span className="text-sm font-bold">
          {heat.name} · run {heat.run} of {event.runs}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
            On the rail
          </p>
          <Link
            href={`${rjBase}/${event.id}/rider/${rider.id}`}
            data-testid="rj-now-rider"
            className="text-3xl font-black tracking-tight underline-offset-4 hover:underline"
          >
            #{rider.bib} {rider.name}
          </Link>
          <p className="text-sm text-[#14202e]/80">
            {sportWord(rider.sport)} ·{" "}
            {event.divisions.find((d) => d.id === rider.divisionId)?.label}
            {rider.hometown ? ` · ${rider.hometown}` : ""}
          </p>
        </div>
        <div className="text-right" data-testid="rj-now-score">
          <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
            Judges {mine?.judged ?? 0}/{heat.judgeIds.length}
          </p>
          <p
            className="text-4xl font-black tabular-nums"
            style={{ color: "var(--rj-accent)" }}
          >
            {mine ? fmt(mine.score) : "—"}
          </p>
          <p className="text-xs text-[#14202e]/80">
            {mine && !mine.complete
              ? "scores coming in"
              : mine
                ? "run score"
                : "waiting for the judges"}
          </p>
        </div>
      </div>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <p>
          <span className="font-bold">On deck:</span>{" "}
          {deck.length
            ? deck.map((r) => `#${r.bib} ${r.name}`).join(", ")
            : heat.run < event.runs
              ? "run " + (heat.run + 1) + " starts next"
              : "last rider of the heat"}
        </p>
        {prev ? (
          <p>
            <span className="font-bold">Just rode:</span> #{prev.bib}{" "}
            {prev.name}
            {prevScore ? ` · ${fmt(prevScore.score)}` : ""}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

function Standings({ event, log }: { event: RailEvent; log: ScoreEntry[] }) {
  const bs = boards(event, log);
  // open on a division with scores, so a walk-through in one division shows it
  const [div, setDiv] = useState(
    (bs.find((x) => x.rows.length > 0) ?? bs[0])?.divisionId ?? "",
  );
  const b = bs.find((x) => x.divisionId === div) ?? bs[0];
  if (!b) return null;
  const shown = event.runs;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone={event.resultsPublished ? "ok" : "warn"}>
          {event.resultsPublished ? "Official results" : "Live · provisional"}
        </Chip>
        <span className="text-xs text-[#14202e]/80">
          {event.scoring === "best-run"
            ? "Best run counts"
            : "Best two runs added"}{" "}
          · panel of {event.judges.length}
        </span>
      </div>
      <div
        role="tablist"
        aria-label="Division"
        className="flex flex-wrap gap-1"
      >
        {bs.map((x) => (
          <button
            key={x.divisionId}
            role="tab"
            aria-selected={x.divisionId === b.divisionId}
            data-testid={`div-${x.divisionId}`}
            onClick={() => setDiv(x.divisionId)}
            className={`min-h-11 rounded-full border px-4 text-sm font-bold ${x.divisionId === b.divisionId ? "border-transparent text-white" : "border-[#b9c4d3] bg-white"}`}
            style={
              x.divisionId === b.divisionId
                ? { background: "var(--rj-accent)" }
                : undefined
            }
          >
            {x.label}
          </button>
        ))}
      </div>
      {b.rows.length === 0 ? (
        <p
          data-testid="rj-standings-empty"
          className="rounded-xl bg-[#f4f6f9] p-4 text-sm"
        >
          No scores in {b.label} yet. {b.waiting.length} rider
          {b.waiting.length === 1 ? "" : "s"} waiting to ride.
        </p>
      ) : (
        <ol
          data-testid="rj-standings"
          className="divide-y divide-[#e7ecf3] overflow-hidden rounded-xl border border-[#d5dde8]"
        >
          {b.rows.map((r) => (
            <li
              key={r.rider.id}
              data-testid="rj-row"
              className="flex items-center gap-3 bg-white px-3 py-2.5"
            >
              <span
                className={`w-9 text-center text-lg font-black tabular-nums ${r.rank <= 3 ? "" : "text-[#14202e]/80"}`}
                style={r.rank === 1 ? { color: "var(--rj-accent)" } : undefined}
              >
                {r.tied ? "T" : ""}
                {r.rank}
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`${rjBase}/${event.id}/rider/${r.rider.id}`}
                  className="flex min-h-11 items-center truncate font-bold underline-offset-2 hover:underline"
                >
                  #{r.rider.bib} {r.rider.name}
                </Link>
                <p className="text-xs text-[#14202e]/80">
                  {sportWord(r.rider.sport)} ·{" "}
                  {r.round === "final" ? "Final" : "Qualifying"} · runs{" "}
                  {Array.from({ length: shown }, (_, i) =>
                    r.runs[i] !== undefined ? fmt(r.runs[i]!) : "–",
                  ).join(" / ")}
                </p>
              </div>
              <span className="text-xl font-black tabular-nums">
                {fmt(r.score)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {b.waiting.length ? (
        <p className="text-xs text-[#14202e]/80">
          Still to ride: {b.waiting.map((r) => r.name).join(", ")}
        </p>
      ) : null}
      <details className="text-xs text-[#14202e]/80">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">
          How ties are broken
        </summary>
        <p data-testid="rj-tiebreak">{tieBreakWords(event)}</p>
      </details>
    </div>
  );
}

function Schedule({ event }: { event: RailEvent }) {
  const sched = schedule(event);
  if (sched.length === 0)
    return (
      <p className="rounded-xl bg-[#f4f6f9] p-4 text-sm">
        The heat schedule is posted once riders have checked in. First ride at{" "}
        {event.startTime}.
      </p>
    );
  return (
    <ol data-testid="rj-schedule" className="space-y-2">
      {sched.map(({ heat, time }) => (
        <li
          key={heat.id}
          className={`rounded-xl border p-3 ${heat.status === "running" ? "border-[#b3261e] bg-[#fff5f4]" : "border-[#d5dde8] bg-white"}`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-black tabular-nums">{time}</span>
            <span className="font-bold">{heat.name}</span>
            {heat.status === "running" ? (
              <Chip tone="live">Live</Chip>
            ) : heat.status === "done" ? (
              <Chip tone="ok">Done</Chip>
            ) : (
              <Chip>Upcoming</Chip>
            )}
            {heat.round === "final" ? <Chip tone="accent">Final</Chip> : null}
          </div>
          <p className="mt-1 text-sm text-[#14202e]/80">
            {heat.riderIds.map((id, i) => {
              const r = event.riders.find((x) => x.id === id);
              return r ? (
                <span key={id}>
                  {i ? ", " : ""}
                  <Link
                    href={`${rjBase}/${event.id}/rider/${id}`}
                    className="underline-offset-2 hover:underline"
                  >
                    #{r.bib} {r.name}
                  </Link>
                </span>
              ) : null;
            })}
          </p>
        </li>
      ))}
    </ol>
  );
}

function Riders({ event }: { event: RailEvent }) {
  const [q, setQ] = useState("");
  const rs = event.riders.filter(
    (r) =>
      r.status !== "withdrawn" &&
      r.name.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="space-y-3">
      <input
        aria-label="Find a rider"
        placeholder="Find a rider"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="min-h-11 w-full rounded-lg border border-[#b9c4d3] px-3"
      />
      <ul className="grid gap-2 sm:grid-cols-2">
        {rs.map((r) => (
          <li key={r.id}>
            <Link
              href={`${rjBase}/${event.id}/rider/${r.id}`}
              className="flex items-center gap-3 rounded-xl border border-[#d5dde8] bg-white p-3 hover:border-[#14202e]"
            >
              <span
                className="grid h-10 w-10 place-items-center rounded-full text-sm font-black text-white"
                style={{ background: "var(--rj-accent)" }}
              >
                {r.bib}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-bold">{r.name}</span>
                <span className="block text-xs text-[#14202e]/80">
                  {sportWord(r.sport)} ·{" "}
                  {event.divisions.find((d) => d.id === r.divisionId)?.label}
                  {r.status === "checked-in" ? " · here" : ""}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Highlights({ event }: { event: RailEvent }) {
  if (event.highlights.length === 0)
    return (
      <p className="rounded-xl bg-[#f4f6f9] p-4 text-sm">
        Highlights appear here as the organizer adds them.
      </p>
    );
  return (
    <ul data-testid="rj-highlights" className="grid gap-3 sm:grid-cols-2">
      {event.highlights.map((h) => {
        const r = event.riders.find((x) => x.id === h.riderId);
        return (
          <li
            key={h.id}
            className="overflow-hidden rounded-xl border border-[#d5dde8] bg-white"
          >
            <Poster hue={h.hue} title={h.title} className="rounded-none" />
            <div className="p-3">
              <p className="font-bold">{h.title}</p>
              <p className="text-sm text-[#14202e]/80">
                {r ? (
                  <Link
                    href={`${rjBase}/${event.id}/rider/${r.id}`}
                    className="underline"
                  >
                    {r.name}
                  </Link>
                ) : null}
              </p>
              <p className="mt-1 text-xs">
                {h.url ? (
                  <a
                    href={h.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline"
                  >
                    Watch the clip
                  </a>
                ) : (
                  <Chip tone="warn">
                    Placeholder frame · no video in the demo
                  </Chip>
                )}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function Spectator({ eventId }: { eventId: string }) {
  const { ready, eventById, logOf } = useRailJam();
  const [tab, setTab] = useState<
    "standings" | "schedule" | "riders" | "highlights"
  >("standings");
  if (!ready)
    return (
      <Page nav="spectator">
        <Loading />
      </Page>
    );
  const found = eventById(eventId);
  // A public page: minors by first name, no organizer-only fields (M2271).
  const event = found ? publicEvent(found) : undefined;
  if (!event)
    return (
      <Page nav="spectator">
        <NotFound what="event" />
      </Page>
    );
  const log = logOf(eventId);
  const brand = brandOf(event.resortId);
  return (
    <Page event={event} nav="spectator">
      <div>
        <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
          {brand.mountain} · {dateWords(event.date)}
          {event.demo ? " (demonstration date)" : ""} · from {event.startTime}
        </p>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          {event.title}
        </h1>
        <p className="mt-1 text-sm text-[#14202e]/80">{event.venue}</p>
      </div>
      <NowRiding event={event} log={log} />
      <Card>
        <Tabs
          label="Event"
          value={tab}
          onChange={setTab}
          tabs={[
            ["standings", "Standings"],
            ["schedule", "Schedule"],
            ["riders", "Riders"],
            ["highlights", "Highlights"],
          ]}
        />
        <div className="mt-4">
          {tab === "standings" ? (
            <Standings event={event} log={log} />
          ) : tab === "schedule" ? (
            <Schedule event={event} />
          ) : tab === "riders" ? (
            <Riders event={event} />
          ) : (
            <Highlights event={event} />
          )}
        </div>
      </Card>
      <SponsorStrip event={event} />
      <Card title="Follow along, no app needed" testId="rj-follow">
        <div className="flex flex-wrap items-center gap-6">
          <Qr path={`${rjBase}/${event.id}`} label="Scan for live standings" />
          <p className="max-w-sm text-sm text-[#14202e]/80">
            Point a phone camera at the code. The live page opens in the
            browser: standings, who is riding, the schedule and highlights.
            Nothing to install, no account.
          </p>
        </div>
      </Card>
      <div className="flex flex-wrap gap-2">
        <Btn href={`${rjBase}/${event.id}/register`} kind="ghost">
          Register to ride
        </Btn>
        <Btn href={`${rjBase}/season/${event.series ?? "none"}`} kind="ghost">
          Season championship
        </Btn>
      </div>
    </Page>
  );
}
