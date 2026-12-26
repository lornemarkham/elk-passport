"use client";

import Link from "next/link";
import { useState } from "react";
import {
  currentScores,
  historyOf,
  r1,
  weightedTotal,
} from "@/domain/railjam/scoring";
import type {
  Criterion,
  Heat,
  RailEvent,
  ScoreEntry,
} from "@/domain/railjam/types";
import {
  Btn,
  Card,
  Chip,
  Field,
  fmt,
  inputCls,
  Loading,
  NotFound,
  Page,
  Qr,
  rjBase,
  Say,
  sportWord,
  SyncChip,
} from "./kit";
import { useRailJam } from "./store";

export function JudgePicker({ eventId }: { eventId: string }) {
  const { ready, eventById } = useRailJam();
  if (!ready)
    return (
      <Page nav="judge">
        <Loading />
      </Page>
    );
  const event = eventById(eventId);
  if (!event)
    return (
      <Page nav="judge">
        <NotFound what="event" />
      </Page>
    );
  return (
    <Page event={event} nav="judge">
      <h1 className="text-3xl font-black tracking-tight">Judges</h1>
      <p className="text-sm text-[#14202e]/75">
        Each judge opens their own page on their phone: scan their code or tap
        their name. In a real event every judge gets a personal link from the
        organizer; this demonstration has no sign-in.
      </p>
      {event.judges.length === 0 ? (
        <Card>
          <p className="text-sm">
            No judges yet. The organizer adds the panel first.
          </p>
          <div className="mt-3">
            <Btn href={`${rjBase}/${event.id}/organize`}>Open organizer</Btn>
          </div>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {event.judges.map((j) => (
            <li key={j.id}>
              <Card>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
                      Judge
                    </p>
                    <p className="text-lg font-black">{j.name}</p>
                    <div className="mt-2">
                      <Btn
                        href={`${rjBase}/${event.id}/judge/${j.id}`}
                        testId={`judge-open-${j.id}`}
                      >
                        Open scoring
                      </Btn>
                    </div>
                  </div>
                  <Qr
                    path={`${rjBase}/${event.id}/judge/${j.id}`}
                    size={96}
                    label="Judge link"
                  />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

const QUICK = [5, 6, 7, 8, 9, 10];

function MarkRow({
  c,
  value,
  onChange,
}: {
  c: Criterion;
  value: number | undefined;
  onChange: (v: number) => void;
}) {
  const step = (d: number) =>
    onChange(Math.min(10, Math.max(0, r1((value ?? 7) + d))));
  return (
    <div
      data-testid={`mark-${c.id}`}
      className="rounded-2xl border border-[#d5dde8] bg-white p-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-extrabold">{c.label}</p>
          <p className="text-xs text-[#14202e]/80">{c.hint}</p>
        </div>
        <p
          data-testid={`mark-${c.id}-value`}
          className="text-4xl leading-none font-black tabular-nums"
          style={{
            color: value === undefined ? "#9aa7b8" : "var(--rj-accent)",
          }}
        >
          {value === undefined ? "–" : value.toFixed(1)}
        </p>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          aria-label={`${c.label} down half a point`}
          onClick={() => step(-0.5)}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[#b9c4d3] text-2xl font-black active:bg-[#e7ecf3]"
        >
          −
        </button>
        <div className="flex flex-1 justify-between gap-1">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              aria-label={`${c.label} ${q}`}
              onClick={() => onChange(q)}
              className={`h-12 min-w-0 flex-1 rounded-xl border text-base font-bold ${value === q ? "border-transparent text-white" : "border-[#b9c4d3] bg-white"}`}
              style={
                value === q ? { background: "var(--rj-accent)" } : undefined
              }
            >
              {q}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={`${c.label} up half a point`}
          onClick={() => step(0.5)}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[#b9c4d3] text-2xl font-black active:bg-[#e7ecf3]"
        >
          +
        </button>
      </div>
    </div>
  );
}

function Scorer({
  event,
  heat,
  riderId,
  run,
  judgeId,
  existing,
  log,
  onDone,
}: {
  event: RailEvent;
  heat: Heat;
  riderId: string;
  run: number;
  judgeId: string;
  existing: ScoreEntry | undefined;
  log: ScoreEntry[];
  onDone: (msg: string) => void;
}) {
  const { submitScore } = useRailJam();
  const [marks, setMarks] = useState<Record<string, number>>(
    existing ? { ...existing.marks } : {},
  );
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [showHist, setShowHist] = useState(false);
  const rider = event.riders.find((r) => r.id === riderId)!;
  const complete = event.criteria.every((c) => marks[c.id] !== undefined);
  const total = weightedTotal(event.criteria, marks);
  const hist = historyOf(log, { heatId: heat.id, riderId, run, judgeId });
  const correcting = !!existing;
  const changed = existing
    ? event.criteria.some((c) => existing.marks[c.id] !== marks[c.id])
    : true;
  const submit = () => {
    setErr(null);
    const r = submitScore(event.id, {
      heatId: heat.id,
      riderId,
      run,
      judgeId,
      marks,
      supersedes: existing?.opId,
      reason: correcting ? reason : undefined,
    });
    if (!r.ok) return setErr(r.error);
    onDone(
      `${correcting ? "Correction" : "Score"} ${fmt(total)} saved for ${rider.name}.`,
    );
  };
  return (
    <div className="space-y-3">
      <div
        className="rounded-2xl p-4 text-white"
        style={{ background: "var(--rj-deep)" }}
      >
        <p className="text-xs font-bold tracking-wider uppercase opacity-70">
          {heat.name} · run {run} of {event.runs}
        </p>
        <p
          data-testid="judge-rider"
          className="text-3xl font-black tracking-tight"
        >
          #{rider.bib} {rider.name}
        </p>
        <p className="text-sm opacity-80">
          {sportWord(rider.sport)} ·{" "}
          {event.divisions.find((d) => d.id === rider.divisionId)?.label}
        </p>
      </div>
      {correcting ? (
        <p className="rounded-xl bg-[#fff1c7] p-3 text-sm font-semibold text-[#6b4b00]">
          You scored this run {fmt(existing!.total)}. Change the marks and give
          a reason; the first score stays in the history.
        </p>
      ) : null}
      {event.criteria.map((c) => (
        <MarkRow
          key={c.id}
          c={c}
          value={marks[c.id]}
          onChange={(v) => setMarks((m) => ({ ...m, [c.id]: v }))}
        />
      ))}
      {correcting ? (
        <Field label="Reason for the correction">
          <input
            data-testid="judge-reason"
            className={inputCls}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. misread the landing"
          />
        </Field>
      ) : null}
      <div className="sticky bottom-0 -mx-4 flex items-center justify-between gap-3 border-t border-[#d5dde8] bg-white/95 px-4 py-3 backdrop-blur">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
            Run total
          </p>
          <p
            data-testid="judge-total"
            className="text-3xl font-black tabular-nums"
          >
            {complete ? fmt(total) : "–"}
          </p>
        </div>
        <button
          type="button"
          data-testid="judge-submit"
          disabled={
            !complete || (correcting && (!changed || reason.trim().length < 3))
          }
          onClick={submit}
          className="min-h-14 flex-1 rounded-2xl text-lg font-black text-white disabled:opacity-40"
          style={{ background: "var(--rj-accent)" }}
        >
          {correcting ? "Submit correction" : "Submit score"}
        </button>
      </div>
      <Say error={err} />
      {hist.length > 1 || correcting ? (
        <div>
          <button
            type="button"
            className="inline-flex min-h-11 items-center text-sm font-bold underline"
            onClick={() => setShowHist((s) => !s)}
          >
            {showHist ? "Hide" : "Show"} history for this run
          </button>
          {showHist ? <History entries={hist} /> : null}
        </div>
      ) : null}
    </div>
  );
}

export function History({ entries }: { entries: ScoreEntry[] }) {
  return (
    <ol data-testid="score-history" className="mt-2 space-y-1 text-sm">
      {entries.map((s, i) => (
        <li key={s.opId} className="rounded-lg bg-[#f4f6f9] px-3 py-2">
          <span className="font-bold">{fmt(s.total)}</span> ·{" "}
          {new Date(s.at).toLocaleTimeString("en-CA", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}
          {i === entries.length - 1 ? (
            <span className="ml-2">
              <Chip tone="ok">current</Chip>
            </span>
          ) : (
            <span className="ml-2">
              <Chip>replaced</Chip>
            </span>
          )}
          {s.reason ? (
            <span className="block text-xs text-[#14202e]/80">
              Reason: {s.reason}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function JudgeScoring({
  eventId,
  judgeId,
}: {
  eventId: string;
  judgeId: string;
}) {
  const { ready, eventById, logOf, outbox, offline, setOffline } = useRailJam();
  const [pick, setPick] = useState<{
    heatId: string;
    riderId: string;
    run: number;
  } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  if (!ready)
    return (
      <Page nav="judge">
        <Loading what="scoring sheet" />
      </Page>
    );
  const event = eventById(eventId);
  const judge = event?.judges.find((j) => j.id === judgeId);
  if (!event || !judge)
    return (
      <Page nav="judge">
        <NotFound what="judge" />
      </Page>
    );
  const mineHeats = event.heats.filter((h) => h.judgeIds.includes(judgeId));
  const running = mineHeats.find((h) => h.status === "running");
  // follow the organizer's pointer unless the judge chose a specific run
  const cur =
    pick ??
    (running
      ? {
          heatId: running.id,
          riderId: running.riderIds[running.pos]!,
          run: running.run,
        }
      : null);
  const heat = cur ? event.heats.find((h) => h.id === cur.heatId) : undefined;
  const view = logOf(eventId, true);
  const pending = new Set(outbox.map((o) => o.opId));
  const mine = currentScores(view)
    .filter((s) => s.judgeId === judgeId && s.eventId === eventId)
    .sort((a, b) => (a.at < b.at ? 1 : -1));
  const existing = cur
    ? mine.find(
        (s) =>
          s.heatId === cur.heatId &&
          s.riderId === cur.riderId &&
          s.run === cur.run,
      )
    : undefined;
  const panelDone = cur
    ? currentScores(view).filter(
        (s) =>
          s.heatId === cur.heatId &&
          s.riderId === cur.riderId &&
          s.run === cur.run,
      ).length
    : 0;
  return (
    <Page event={event} nav="judge">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
            Judge
          </p>
          <h1
            data-testid="judge-name"
            className="text-2xl font-black tracking-tight"
          >
            {judge.name}
          </h1>
        </div>
        <SyncChip />
      </div>
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-[#b9c4d3] bg-white px-3 text-sm">
        <input
          type="checkbox"
          data-testid="sim-offline"
          checked={offline}
          onChange={(e) => setOffline(e.target.checked)}
          className="h-5 w-5"
        />
        <span>
          <strong>Demo: simulate airplane mode.</strong> Scores are kept on this
          phone and sent when you come back online.
        </span>
      </label>
      <Say ok={notice} />
      {heat && cur ? (
        <>
          <p data-testid="judge-panel" className="text-xs text-[#14202e]/80">
            Panel progress for this run: {panelDone} of {heat.judgeIds.length}{" "}
            judges
            {pick
              ? " · you chose this run"
              : running
                ? " · following the heat"
                : ""}
          </p>
          <Scorer
            key={`${cur.heatId}|${cur.riderId}|${cur.run}|${existing?.opId ?? "new"}`}
            event={event}
            heat={heat}
            riderId={cur.riderId}
            run={cur.run}
            judgeId={judgeId}
            existing={existing}
            log={view}
            onDone={(m) => {
              setPick(null);
              setNotice(m);
            }}
          />
          {pick ? (
            <button
              className="inline-flex min-h-11 items-center text-sm font-bold underline"
              onClick={() => setPick(null)}
            >
              Back to the rider on the feature
            </button>
          ) : null}
        </>
      ) : (
        <Card testId="judge-idle">
          <p className="font-bold">No heat is running.</p>
          <p className="mt-1 text-sm text-[#14202e]/75">
            Your sheet opens on the rider on the feature as soon as the
            organizer starts a heat. You can still correct a score from the list
            below.
          </p>
        </Card>
      )}
      <Card
        title="Your scores"
        testId="judge-mine"
        aside={<Chip>{mine.length}</Chip>}
      >
        {mine.length === 0 ? (
          <p className="text-sm text-[#14202e]/80">
            Nothing scored on this phone yet.
          </p>
        ) : (
          <ul className="divide-y divide-[#e7ecf3]">
            {mine.slice(0, 12).map((s) => {
              const r = event.riders.find((x) => x.id === s.riderId);
              const h = event.heats.find((x) => x.id === s.heatId);
              const n = historyOf(view, s).length;
              return (
                <li
                  key={s.opId}
                  data-testid="judge-mine-row"
                  className="flex items-center gap-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">
                      #{r?.bib} {r?.name} · run {s.run}
                    </p>
                    <p className="text-xs text-[#14202e]/80">
                      {h?.name} ·{" "}
                      {pending.has(s.opId) ? "waiting to send" : "sent"}
                      {n > 1 ? ` · corrected ${n - 1}×` : ""}
                    </p>
                  </div>
                  <span className="text-xl font-black tabular-nums">
                    {fmt(s.total)}
                  </span>
                  <Btn
                    small
                    kind="ghost"
                    testId="judge-correct"
                    onClick={() => {
                      setPick({
                        heatId: s.heatId,
                        riderId: s.riderId,
                        run: s.run,
                      });
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    Correct
                  </Btn>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="text-center text-sm">
        <Link
          href={`${rjBase}/${event.id}/judge`}
          className="inline-flex min-h-11 items-center underline"
        >
          All judges
        </Link>
      </p>
    </Page>
  );
}
