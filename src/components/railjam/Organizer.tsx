"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  addHighlight,
  addSponsor,
  addJudge,
  advance,
  assignJudges,
  back,
  buildHeats,
  checkIn,
  confirmSponsor,
  makeFinals,
  moveHeat,
  moveRider,
  moveRiderToHeat,
  publish,
  publishIssues,
  registerRider,
  removeJudge,
  schedule,
  setCriteria,
  setStatus,
  startHeat,
  toTemplate,
  unpublish,
  updateDetails,
  withdraw,
  type Out,
} from "@/domain/railjam/operations";
import {
  boards,
  corrections,
  currentScores,
  runScores,
  runningHeat,
} from "@/domain/railjam/scoring";
import type { Criterion, RailEvent } from "@/domain/railjam/types";
import {
  Btn,
  Card,
  Chip,
  dateWords,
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
  Tabs,
} from "./kit";
import { History } from "./Judge";
import { newId, useRailJam } from "./store";

type Tab = "overview" | "riders" | "judges" | "heats" | "results" | "extras";

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

export function Organizer({ eventId }: { eventId: string }) {
  const rj = useRailJam();
  const { ready, eventById, logOf, update } = rj;
  const [tab, setTab] = useState<Tab>("overview");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  if (!ready)
    return (
      <Page nav="organizer">
        <Loading />
      </Page>
    );
  const event = eventById(eventId);
  if (!event)
    return (
      <Page nav="organizer">
        <NotFound what="event" />
      </Page>
    );
  const log = logOf(eventId);
  /** Run an operation and say what happened, in one place. */
  const run: Run = (f, ok) => {
    const r = update(eventId, f);
    setMsg(r.ok ? { ok } : { error: r.error });
    return r.ok;
  };
  const heat = runningHeat(event.heats);
  return (
    <Page event={event} nav="organizer" wide>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wider text-[#14202e]/60 uppercase">
            Organizer · {dateWords(event.date)}
            {event.demo ? " (demonstration date)" : ""}
          </p>
          <h1
            data-testid="org-title"
            className="text-3xl font-black tracking-tight"
          >
            {event.title}
          </h1>
          <div className="mt-1 flex flex-wrap gap-2">
            <Chip tone="accent">
              {event.status === "setup"
                ? "Setting up"
                : event.status === "registration"
                  ? "Registration open"
                  : event.status === "live"
                    ? "Live"
                    : "Finished"}
            </Chip>
            {event.resultsPublished ? (
              <Chip tone="ok">Results official</Chip>
            ) : null}
          </div>
        </div>
        <Btn href={`${rjBase}/${event.id}`} kind="ghost">
          Open the public page
        </Btn>
      </div>
      {event.demo ? <DemoBar eventId={eventId} /> : null}
      <Tabs
        label="Organizer sections"
        value={tab}
        onChange={(t) => {
          setTab(t);
          setMsg({});
        }}
        tabs={[
          ["overview", "Overview"],
          ["riders", "Riders & check-in"],
          ["judges", "Judges & criteria"],
          ["heats", "Heats & order"],
          ["results", "Results"],
          ["extras", "Sponsors & more"],
        ]}
      />
      <Say error={msg.error} ok={msg.ok} />
      {tab === "overview" ? <Overview event={event} run={run} /> : null}
      {tab === "riders" ? <RidersTab event={event} run={run} /> : null}
      {tab === "judges" ? <JudgesTab event={event} run={run} /> : null}
      {tab === "heats" ? (
        <HeatsTab event={event} run={run} heatNow={!!heat} />
      ) : null}
      {tab === "results" ? (
        <ResultsTab event={event} log={log} run={run} />
      ) : null}
      {tab === "extras" ? <ExtrasTab event={event} run={run} /> : null}
    </Page>
  );
}

type Run = (
  f: (
    e: RailEvent,
    now: string,
    log: import("@/domain/railjam/types").ScoreEntry[],
  ) => Out,
  ok?: string,
) => boolean;

function DemoBar({ eventId }: { eventId: string }) {
  const { resetDemo, otherJudgesScore, setOffline } = useRailJam();
  const [say, setSay] = useState<string | null>(null);
  return (
    <div
      data-testid="demo-bar"
      className="space-y-2 rounded-2xl border border-dashed border-[#b9c4d3] bg-white p-3 text-sm"
    >
      <p className="font-extrabold">
        Demo controls{" "}
        <span className="font-normal text-[#14202e]/60">
          (not part of a real event)
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Btn
          small
          kind="ghost"
          testId="demo-other"
          onClick={() => {
            const r = otherJudgesScore(eventId);
            setSay(
              r.ok
                ? "The other judges' phones scored the rider on the feature."
                : r.error,
            );
          }}
        >
          Other judges score the current rider
        </Btn>
        <Btn
          small
          kind="ghost"
          testId="demo-reset-before"
          onClick={() => {
            setOffline(false);
            resetDemo("before");
            setSay("Reset: registration open, nobody checked in.");
          }}
        >
          Reset: before the event
        </Btn>
        <Btn
          small
          kind="ghost"
          testId="demo-reset-live"
          onClick={() => {
            setOffline(false);
            resetDemo("live");
            setSay("Reset: mid-event, a heat running.");
          }}
        >
          Reset: mid-event
        </Btn>
        <Btn
          small
          kind="ghost"
          testId="demo-reset-finished"
          onClick={() => {
            setOffline(false);
            resetDemo("finished");
            setSay("Reset: finished, results official.");
          }}
        >
          Reset: finished
        </Btn>
      </div>
      {say ? (
        <p role="status" className="text-[#17532e]">
          {say}
        </p>
      ) : (
        <p className="text-xs text-[#14202e]/60">
          The demo keeps everything on this device. Judge phones on other
          devices would need the shared event server (see limitations).
        </p>
      )}
    </div>
  );
}

function Overview({ event, run }: { event: RailEvent; run: Run }) {
  const { saveTemplate } = useRailJam();
  const [d, setD] = useState({
    title: event.title,
    date: event.date,
    startTime: event.startTime,
    venue: event.venue,
    heatSize: event.heatSize,
    heatMinutes: event.heatMinutes,
    finalCut: event.finalCut,
  });
  const checked = event.riders.filter((r) => r.status === "checked-in").length;
  const reg = event.riders.filter((r) => r.status !== "withdrawn").length;
  const steps: [string, boolean][] = [
    [
      "Divisions and criteria set",
      event.divisions.length > 0 && event.criteria.length > 0,
    ],
    ["Judges on the panel", event.judges.length > 0],
    [`Riders registered (${reg})`, reg > 0],
    [`Riders checked in (${checked})`, checked > 0],
    ["Heats built", event.heats.length > 0],
    ["Event live", event.status === "live" || event.status === "complete"],
    ["Results published", event.resultsPublished],
  ];
  const locked = event.heats.some((h) => h.status !== "scheduled");
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-5">
        <Card title="Event day checklist" testId="org-checklist">
          <ol className="space-y-1.5">
            {steps.map(([l, done]) => (
              <li key={l} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden
                  className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-black ${done ? "bg-[#1b6b3a] text-white" : "bg-[#e7ecf3]"}`}
                >
                  {done ? "✓" : ""}
                </span>
                <span className={done ? "" : "text-[#14202e]/70"}>{l}</span>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            {event.status === "setup" ? (
              <Btn
                testId="org-open-reg"
                onClick={() =>
                  run(
                    (e, n) => setStatus(e, "registration", n),
                    "Registration is open.",
                  )
                }
              >
                Open registration
              </Btn>
            ) : null}
            {event.status === "registration" ? (
              <Btn
                testId="org-go-live"
                onClick={() =>
                  run((e, n) => setStatus(e, "live", n), "The event is live.")
                }
              >
                Go live
              </Btn>
            ) : null}
            {event.status === "live" ? (
              <Btn
                testId="org-finish"
                kind="dark"
                onClick={() =>
                  run(
                    (e, n) => setStatus(e, "complete", n),
                    "The event is finished.",
                  )
                }
              >
                Finish the event
              </Btn>
            ) : null}
          </div>
        </Card>
        <Card title="Event details">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <input
                className={inputCls}
                value={d.title}
                onChange={(e) => setD({ ...d, title: e.target.value })}
              />
            </Field>
            <Field label="Date">
              <input
                type="date"
                className={inputCls}
                value={d.date}
                onChange={(e) => setD({ ...d, date: e.target.value })}
              />
            </Field>
            <Field label="First ride">
              <input
                type="time"
                className={inputCls}
                value={d.startTime}
                onChange={(e) => setD({ ...d, startTime: e.target.value })}
              />
            </Field>
            <Field label="Feature / venue">
              <input
                className={inputCls}
                value={d.venue}
                onChange={(e) => setD({ ...d, venue: e.target.value })}
              />
            </Field>
            <Field
              label="Riders per heat"
              hint={locked ? "Locked: a heat has started" : undefined}
            >
              <input
                type="number"
                className={inputCls}
                value={d.heatSize}
                disabled={locked}
                onChange={(e) =>
                  setD({ ...d, heatSize: Number(e.target.value) })
                }
              />
            </Field>
            <Field label="Minutes per heat">
              <input
                type="number"
                className={inputCls}
                value={d.heatMinutes}
                onChange={(e) =>
                  setD({ ...d, heatMinutes: Number(e.target.value) })
                }
              />
            </Field>
            <Field
              label="Final: top riders per division"
              hint="0 means no final"
            >
              <input
                type="number"
                className={inputCls}
                value={d.finalCut}
                disabled={locked}
                onChange={(e) =>
                  setD({ ...d, finalCut: Number(e.target.value) })
                }
              />
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn
              testId="org-save-details"
              onClick={() =>
                run(
                  (e, n) =>
                    updateDetails(
                      e,
                      {
                        ...d,
                        heatSize: locked ? undefined : d.heatSize,
                        finalCut: locked ? undefined : d.finalCut,
                      },
                      n,
                    ),
                  "Details saved.",
                )
              }
            >
              Save details
            </Btn>
            <Btn
              kind="ghost"
              testId="org-save-template"
              onClick={() => {
                saveTemplate(
                  toTemplate(
                    event,
                    `custom-${event.id}`,
                    `${event.title} (my template)`,
                  ),
                );
              }}
            >
              Save as my template
            </Btn>
          </div>
          <p className="mt-2 text-xs text-[#14202e]/60">
            Format: {event.divisions.map((x) => x.label).join(" · ")} ·{" "}
            {event.runs} runs,{" "}
            {event.scoring === "best-run"
              ? "best run counts"
              : "best two runs added"}{" "}
            · {event.criteria.length} criteria.
          </p>
        </Card>
      </div>
      <div className="space-y-5">
        <Card title="Share this event">
          <div className="grid grid-cols-2 gap-3">
            <Qr
              path={`${rjBase}/${event.id}`}
              size={120}
              label="Live standings"
            />
            <Qr
              path={`${rjBase}/${event.id}/register`}
              size={120}
              label="Register"
            />
          </div>
          <p className="mt-3 text-xs text-[#14202e]/65">
            Print these for the base area. Both open in any phone browser:
            nothing to install.
          </p>
        </Card>
      </div>
    </div>
  );
}

function RidersTab({ event, run }: { event: RailEvent; run: Run }) {
  const [q, setQ] = useState("");
  const [add, setAdd] = useState({
    name: "",
    sport: "snowboard" as "ski" | "snowboard",
    divisionId: event.divisions[0]?.id ?? "",
  });
  const rs = event.riders.filter((r) =>
    r.name.toLowerCase().includes(q.toLowerCase()),
  );
  const here = event.riders.filter((r) => r.status === "checked-in").length;
  const tot = event.riders.filter((r) => r.status !== "withdrawn").length;
  return (
    <div className="space-y-5">
      <Card
        title="Check-in"
        aside={
          <Chip tone="ok">
            {here} of {tot} here
          </Chip>
        }
        testId="org-riders"
      >
        <input
          aria-label="Find a rider"
          placeholder="Find a rider by name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={`${inputCls} mb-3`}
        />
        <ul className="divide-y divide-[#e7ecf3]">
          {rs.map((r) => (
            <li
              key={r.id}
              data-testid="org-rider"
              className="flex flex-wrap items-center gap-3 py-2"
            >
              <span
                className="grid h-9 w-9 place-items-center rounded-full text-sm font-black text-white"
                style={{ background: "var(--rj-accent)" }}
              >
                {r.bib}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">
                  {r.name}{" "}
                  {r.status === "withdrawn" ? (
                    <Chip tone="warn">withdrawn</Chip>
                  ) : null}
                </p>
                <p className="text-xs text-[#14202e]/60">
                  {sportWord(r.sport)} ·{" "}
                  {event.divisions.find((d) => d.id === r.divisionId)?.label}
                </p>
              </div>
              {r.status === "checked-in" ? (
                <>
                  <Chip tone="ok">Checked in</Chip>
                  <Btn
                    small
                    kind="ghost"
                    onClick={() => run((e, n) => checkIn(e, r.id, n, true))}
                  >
                    Undo
                  </Btn>
                </>
              ) : r.status === "registered" ? (
                <>
                  <Btn
                    small
                    testId={`checkin-${r.id}`}
                    onClick={() =>
                      run(
                        (e, n) => checkIn(e, r.id, n),
                        `${r.name} is checked in.`,
                      )
                    }
                  >
                    Check in
                  </Btn>
                  <Btn
                    small
                    kind="ghost"
                    onClick={() =>
                      run(
                        (e, n) => withdraw(e, r.id, n),
                        `${r.name} withdrawn.`,
                      )
                    }
                  >
                    Withdraw
                  </Btn>
                </>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Btn
            small
            kind="ghost"
            testId="org-checkin-all"
            onClick={() => {
              for (const r of event.riders.filter(
                (x) => x.status === "registered",
              ))
                run((e, n) => checkIn(e, r.id, n));
            }}
          >
            Check in everyone registered
          </Btn>
          <Btn
            small
            kind="ghost"
            onClick={() =>
              download(
                `${event.id}-riders.csv`,
                [
                  "bib,name,sport,division,status,contact",
                  ...event.riders.map((r) =>
                    [
                      r.bib,
                      r.name,
                      r.sport,
                      r.divisionId,
                      r.status,
                      r.contact ?? "",
                    ]
                      .map(csvCell)
                      .join(","),
                  ),
                ].join("\n"),
              )
            }
          >
            Download roster (CSV, includes contacts)
          </Btn>
        </div>
      </Card>
      <Card title="Add a rider at the desk">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Name">
            <input
              data-testid="org-add-name"
              className={inputCls}
              value={add.name}
              onChange={(e) => setAdd({ ...add, name: e.target.value })}
            />
          </Field>
          <Field label="Ski or board">
            <select
              className={inputCls}
              value={add.sport}
              onChange={(e) =>
                setAdd({ ...add, sport: e.target.value as "ski" | "snowboard" })
              }
            >
              <option value="snowboard">Snowboard</option>
              <option value="ski">Ski</option>
            </select>
          </Field>
          <Field label="Division">
            <select
              className={inputCls}
              value={add.divisionId}
              onChange={(e) => setAdd({ ...add, divisionId: e.target.value })}
            >
              {event.divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <Btn
              testId="org-add-rider"
              onClick={() => {
                if (
                  run(
                    (e, n) =>
                      registerRider(
                        e,
                        { ...add, waiverAccepted: true },
                        newId(),
                        n,
                      ),
                    `${add.name} added.`,
                  )
                )
                  setAdd({ ...add, name: "" });
              }}
            >
              Add and register
            </Btn>
          </div>
        </div>
        <p className="mt-2 text-xs text-[#14202e]/60">
          Adding at the desk records that the rider accepted the waiver in
          person.
        </p>
      </Card>
    </div>
  );
}

function CriteriaEditor({ event, run }: { event: RailEvent; run: Run }) {
  const [cs, setCs] = useState<Criterion[]>([...event.criteria]);
  const locked = event.heats.some((h) => h.status !== "scheduled");
  const set = (i: number, p: Partial<Criterion>) =>
    setCs(cs.map((c, j) => (j === i ? { ...c, ...p } : c)));
  return (
    <Card title="Judging criteria" testId="org-criteria">
      <p className="mb-3 text-sm text-[#14202e]/70">
        Each judge marks every criterion from 0 to 10. A run&apos;s total is the
        weighted average, so a higher weight counts for more.{" "}
        {locked ? "Locked: scoring has started." : ""}
      </p>
      <ul className="space-y-2">
        {cs.map((c, i) => (
          <li
            key={c.id}
            className="grid gap-2 sm:grid-cols-[1fr_1.4fr_90px_auto]"
          >
            <input
              aria-label="Criterion name"
              disabled={locked}
              className={inputCls}
              value={c.label}
              onChange={(e) => set(i, { label: e.target.value })}
            />
            <input
              aria-label="What judges look for"
              disabled={locked}
              className={inputCls}
              value={c.hint}
              onChange={(e) => set(i, { hint: e.target.value })}
            />
            <input
              aria-label="Weight"
              type="number"
              min={1}
              disabled={locked}
              className={inputCls}
              value={c.weight}
              onChange={(e) => set(i, { weight: Number(e.target.value) })}
            />
            <Btn
              small
              kind="ghost"
              disabled={locked || cs.length < 2}
              onClick={() => setCs(cs.filter((_, j) => j !== i))}
            >
              Remove
            </Btn>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Btn
          small
          kind="ghost"
          disabled={locked}
          onClick={() =>
            setCs([
              ...cs,
              {
                id: `c${newId().slice(0, 6)}`,
                label: "New criterion",
                hint: "",
                weight: 1,
              },
            ])
          }
        >
          Add a criterion
        </Btn>
        <Btn
          small
          testId="org-save-criteria"
          disabled={locked}
          onClick={() =>
            run((e, n) => setCriteria(e, cs, n), "Judging criteria saved.")
          }
        >
          Save criteria
        </Btn>
      </div>
    </Card>
  );
}

function JudgesTab({ event, run }: { event: RailEvent; run: Run }) {
  const [name, setName] = useState("");
  return (
    <div className="space-y-5">
      <Card title="Judging panel" testId="org-judges">
        <ul className="divide-y divide-[#e7ecf3]">
          {event.judges.map((j) => (
            <li key={j.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 font-bold">{j.name}</span>
              <Btn
                small
                kind="ghost"
                href={`${rjBase}/${event.id}/judge/${j.id}`}
              >
                Open sheet
              </Btn>
              <Btn
                small
                kind="ghost"
                onClick={() =>
                  run((e, n) => removeJudge(e, j.id, n), "Judge removed.")
                }
              >
                Remove
              </Btn>
            </li>
          ))}
          {event.judges.length === 0 ? (
            <li className="py-2 text-sm text-[#14202e]/70">No judges yet.</li>
          ) : null}
        </ul>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1">
            <Field label="Add a judge">
              <input
                data-testid="org-judge-name"
                className={inputCls}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
              />
            </Field>
          </div>
          <Btn
            testId="org-add-judge"
            onClick={() => {
              if (
                run(
                  (e, n) => addJudge(e, name, newId(), n),
                  `${name} added to the panel.`,
                )
              )
                setName("");
            }}
          >
            Add judge
          </Btn>
        </div>
        <p className="mt-2 text-xs text-[#14202e]/60">
          With five or more judges the highest and lowest marks on a run are
          dropped. Assign judges to individual heats under Heats & order.
        </p>
      </Card>
      <CriteriaEditor
        key={event.criteria.map((c) => c.id + c.weight).join()}
        event={event}
        run={run}
      />
    </div>
  );
}

function HeatsTab({
  event,
  run,
  heatNow,
}: {
  event: RailEvent;
  run: Run;
  heatNow: boolean;
}) {
  const { otherJudgesScore, logOf } = useRailJam();
  const log = logOf(event.id);
  const sched = schedule(event);
  const rs = runScores(event, log);
  const running = runningHeat(event.heats);
  const started = event.heats.some((h) => h.status !== "scheduled");
  return (
    <div className="space-y-5">
      {running ? (
        <RunControl
          event={event}
          heatId={running.id}
          run={run}
          scored={(() => {
            const rid = running.riderIds[running.pos]!;
            return (
              rs.find(
                (r) =>
                  r.riderId === rid &&
                  r.heatId === running.id &&
                  r.run === running.run,
              )?.judged ?? 0
            );
          })()}
          onOther={() => otherJudgesScore(event.id)}
        />
      ) : null}
      <Card title="Build the heats" testId="org-build">
        <p className="text-sm text-[#14202e]/75">
          Heats are built from the riders who have checked in: even-sized, by
          division, at most {event.heatSize} riders each.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Btn
            testId="org-build-bib"
            disabled={started}
            onClick={() =>
              run(
                (e, n) => buildHeats(e, { order: "bib" }, n),
                "Heats built in bib order.",
              )
            }
          >
            Build in bib order
          </Btn>
          <Btn
            testId="org-build-draw"
            kind="ghost"
            disabled={started}
            onClick={() =>
              run(
                (e, n) =>
                  buildHeats(e, { order: "draw", seed: Date.now() % 9973 }, n),
                "Heats built from a random draw.",
              )
            }
          >
            Random draw
          </Btn>
          {event.finalCut > 0 ? (
            <Btn
              testId="org-make-finals"
              kind="dark"
              onClick={() =>
                run((e, n, l) => makeFinals(e, l, n), "Finals set.")
              }
            >
              Set the finals (top {event.finalCut})
            </Btn>
          ) : null}
        </div>
      </Card>
      <ol data-testid="org-heats" className="space-y-3">
        {sched.map(({ heat, time }, i) => (
          <li key={heat.id}>
            <Card
              className={
                heat.status === "running" ? "border-2 border-[#b3261e]" : ""
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black tabular-nums">{time}</span>
                <span className="font-extrabold">{heat.name}</span>
                {heat.status === "running" ? (
                  <Chip tone="live">Running</Chip>
                ) : heat.status === "done" ? (
                  <Chip tone="ok">Done</Chip>
                ) : (
                  <Chip>Scheduled</Chip>
                )}
                <span className="ml-auto flex gap-1">
                  <Btn
                    small
                    kind="ghost"
                    disabled={i === 0 || heat.status !== "scheduled"}
                    onClick={() => run((e, n) => moveHeat(e, heat.id, -1, n))}
                  >
                    Earlier ↑
                  </Btn>
                  <Btn
                    small
                    kind="ghost"
                    disabled={
                      i === sched.length - 1 || heat.status !== "scheduled"
                    }
                    onClick={() => run((e, n) => moveHeat(e, heat.id, 1, n))}
                  >
                    Later ↓
                  </Btn>
                  {heat.status === "scheduled" ? (
                    <Btn
                      small
                      testId={`start-${heat.id}`}
                      disabled={heatNow}
                      onClick={() =>
                        run(
                          (e, n) => startHeat(e, heat.id, n),
                          `${heat.name} started.`,
                        )
                      }
                    >
                      Start heat
                    </Btn>
                  ) : null}
                </span>
              </div>
              <ol className="mt-3 space-y-1">
                {heat.riderIds.map((rid, k) => {
                  const r = event.riders.find((x) => x.id === rid)!;
                  const ridingNow = heat.status === "running" && heat.pos === k;
                  const others = event.heats.filter(
                    (h) =>
                      h.id !== heat.id &&
                      h.divisionId === heat.divisionId &&
                      h.round === heat.round &&
                      h.status === "scheduled",
                  );
                  return (
                    <li
                      key={rid}
                      className={`flex flex-wrap items-center gap-2 rounded-lg px-2 py-1 text-sm ${ridingNow ? "bg-[#fff5f4] font-bold" : ""}`}
                    >
                      <span className="w-6 text-[#14202e]/50">{k + 1}</span>
                      <span className="min-w-0 flex-1 truncate">
                        #{r.bib} {r.name}{" "}
                        <span className="text-xs text-[#14202e]/60">
                          {sportWord(r.sport)}
                        </span>
                      </span>
                      {heat.status === "scheduled" ? (
                        <>
                          <Btn
                            small
                            kind="ghost"
                            onClick={() =>
                              run((e, n) => moveRider(e, heat.id, rid, -1, n))
                            }
                          >
                            ↑
                          </Btn>
                          <Btn
                            small
                            kind="ghost"
                            onClick={() =>
                              run((e, n) => moveRider(e, heat.id, rid, 1, n))
                            }
                          >
                            ↓
                          </Btn>
                          {others.length ? (
                            <select
                              aria-label={`Move ${r.name} to another heat`}
                              className="min-h-9 rounded-lg border border-[#b9c4d3] px-2 text-xs"
                              value=""
                              onChange={(e) =>
                                e.target.value &&
                                run(
                                  (ev, n) =>
                                    moveRiderToHeat(ev, rid, e.target.value, n),
                                  `${r.name} moved.`,
                                )
                              }
                            >
                              <option value="">Move to…</option>
                              {others.map((h) => (
                                <option key={h.id} value={h.id}>
                                  {h.name}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              {heat.status === "scheduled" && event.judges.length > 1 ? (
                <fieldset className="mt-3 border-t border-[#e7ecf3] pt-2">
                  <legend className="text-xs font-bold tracking-wider text-[#14202e]/60 uppercase">
                    Panel
                  </legend>
                  <div className="flex flex-wrap gap-3 text-sm">
                    {event.judges.map((j) => (
                      <label
                        key={j.id}
                        className="flex min-h-9 items-center gap-1.5"
                      >
                        <input
                          type="checkbox"
                          checked={heat.judgeIds.includes(j.id)}
                          onChange={(e) =>
                            run((ev, n) =>
                              assignJudges(
                                ev,
                                heat.id,
                                e.target.checked
                                  ? [...heat.judgeIds, j.id]
                                  : heat.judgeIds.filter((x) => x !== j.id),
                                n,
                              ),
                            )
                          }
                        />
                        {j.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
            </Card>
          </li>
        ))}
        {sched.length === 0 ? (
          <li className="rounded-xl bg-white p-5 text-sm">
            No heats yet. Check riders in, then build.
          </li>
        ) : null}
      </ol>
    </div>
  );
}

function RunControl({
  event,
  heatId,
  run,
  scored,
  onOther,
}: {
  event: RailEvent;
  heatId: string;
  run: Run;
  scored: number;
  onOther: () => void;
}) {
  const heat = event.heats.find((h) => h.id === heatId)!;
  const rider = event.riders.find((r) => r.id === heat.riderIds[heat.pos])!;
  const last = heat.run === event.runs && heat.pos === heat.riderIds.length - 1;
  return (
    <Card testId="org-run-control" className="border-2 border-[#b3261e]">
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="live">● Running</Chip>
        <span className="font-bold">
          {heat.name} · run {heat.run} of {event.runs}
        </span>
      </div>
      <p
        data-testid="org-on-feature"
        className="mt-1 text-3xl font-black tracking-tight"
      >
        #{rider.bib} {rider.name}
      </p>
      <p className="text-sm text-[#14202e]/70">
        Judges scored: <strong data-testid="org-judged">{scored}</strong> of{" "}
        {heat.judgeIds.length}
        {scored < heat.judgeIds.length ? " · waiting" : " · all in"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn
          testId="org-next"
          onClick={() => run((e, n) => advance(e, heatId, n))}
        >
          {last ? "Finish heat" : "Next rider ▶"}
        </Btn>
        <Btn kind="ghost" onClick={() => run((e, n) => back(e, heatId, n))}>
          ◀ Back
        </Btn>
        {event.demo ? (
          <Btn kind="ghost" testId="org-other-judges" onClick={onOther}>
            Demo: other judges score
          </Btn>
        ) : null}
      </div>
      {scored < heat.judgeIds.length ? (
        <p className="mt-2 text-xs text-[#14202e]/60">
          You can move on before every judge is in: a score sent late (for
          example from a phone that was offline) still lands on the right run.
        </p>
      ) : null}
    </Card>
  );
}

function ResultsTab({
  event,
  log,
  run,
}: {
  event: RailEvent;
  log: import("@/domain/railjam/types").ScoreEntry[];
  run: Run;
}) {
  const [by, setBy] = useState("");
  const [force, setForce] = useState(false);
  const issues = publishIssues(event, log);
  const bs = boards(event, log);
  const cs = corrections(log);
  const nameOf = (id: string) =>
    event.riders.find((r) => r.id === id)?.name ?? "?";
  const judgeOf = (id: string) =>
    event.judges.find((j) => j.id === id)?.name ?? "?";
  return (
    <div className="space-y-5">
      <Card title="Publish results" testId="org-publish">
        {event.resultsPublished ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#17532e]">
              Official results are public. Spectators and riders see them as
              final.
            </p>
            <Btn
              kind="ghost"
              onClick={() =>
                run(
                  (e, n) => unpublish(e, by, n),
                  "Results withdrawn for correction.",
                )
              }
            >
              Withdraw for correction
            </Btn>
          </div>
        ) : (
          <div className="space-y-3">
            {issues.length ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-[#6b4b00]">
                {issues.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#17532e]">
                Every heat has run. Ready to publish.
              </p>
            )}
            <Field label="Published by">
              <input
                data-testid="org-publish-by"
                className={inputCls}
                value={by}
                onChange={(e) => setBy(e.target.value)}
                placeholder="Your name"
              />
            </Field>
            {issues.length ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={force}
                  onChange={(e) => setForce(e.target.checked)}
                />{" "}
                Publish anyway (I understand some heats are unfinished)
              </label>
            ) : null}
            <Btn
              testId="org-publish-go"
              onClick={() =>
                run(
                  (e, n, l) => publish(e, l, by, n, force),
                  "Results published. They are now official.",
                )
              }
            >
              Publish official results
            </Btn>
          </div>
        )}
      </Card>
      <Card title="Standings" testId="org-standings">
        {bs.map((b) => (
          <div key={b.divisionId} className="mb-3">
            <h3 className="font-extrabold">{b.label}</h3>
            <ol className="mt-1 text-sm">
              {b.rows.length ? (
                b.rows.map((r) => (
                  <li
                    key={r.rider.id}
                    className="flex justify-between border-b border-[#e7ecf3] py-1"
                  >
                    <span>
                      {r.tied ? "T" : ""}
                      {r.rank}. #{r.rider.bib} {r.rider.name}
                    </span>
                    <span className="font-bold tabular-nums">
                      {fmt(r.score)}
                    </span>
                  </li>
                ))
              ) : (
                <li className="text-[#14202e]/60">No scores yet.</li>
              )}
            </ol>
          </div>
        ))}
        <Btn
          small
          kind="ghost"
          onClick={() =>
            download(
              `${event.id}-results.csv`,
              [
                "division,rank,bib,name,sport,round,score,runs",
                ...bs.flatMap((b) =>
                  b.rows.map((r) =>
                    [
                      b.label,
                      r.rank,
                      r.rider.bib,
                      r.rider.name,
                      r.rider.sport,
                      r.round,
                      fmt(r.score),
                      r.runs.map(fmt).join("/"),
                    ]
                      .map(csvCell)
                      .join(","),
                  ),
                ),
              ].join("\n"),
            )
          }
        >
          Download results (CSV)
        </Btn>
      </Card>
      <Card
        title="Score corrections and audit"
        testId="org-audit"
        aside={
          <Chip>
            {cs.length} correction{cs.length === 1 ? "" : "s"}
          </Chip>
        }
      >
        <p className="mb-2 text-sm text-[#14202e]/70">
          Nothing a judge enters is overwritten. A correction is a new entry
          that names the one it replaces and why, so the whole history stays.
        </p>
        {cs.length === 0 ? (
          <p className="text-sm">No corrections yet.</p>
        ) : (
          <ul className="space-y-3">
            {cs.slice(0, 20).map((c) => (
              <li key={c.opId} data-testid="org-correction">
                <p className="text-sm font-bold">
                  {nameOf(c.riderId)} · run {c.run} · {judgeOf(c.judgeId)}
                </p>
                <History
                  entries={log
                    .filter(
                      (s) =>
                        s.heatId === c.heatId &&
                        s.riderId === c.riderId &&
                        s.run === c.run &&
                        s.judgeId === c.judgeId,
                    )
                    .sort((a, b) => (a.at < b.at ? -1 : 1))}
                />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-[#14202e]/60">
          {currentScores(log).length} current judge marks on record,{" "}
          {log.length} entries including replaced ones. A judge makes a
          correction from their own sheet.
        </p>
      </Card>
    </div>
  );
}

function ExtrasTab({ event, run }: { event: RailEvent; run: Run }) {
  const [sp, setSp] = useState({
    name: "",
    line: "",
    tier: "community" as "title" | "presenting" | "community",
  });
  const [hl, setHl] = useState({
    riderId: event.riders[0]?.id ?? "",
    title: "",
    url: "",
  });
  const sec = (title: string, body: ReactNode) => (
    <Card title={title}>{body}</Card>
  );
  return (
    <div className="space-y-5">
      {sec(
        "Sponsors",
        <>
          <ul className="divide-y divide-[#e7ecf3]">
            {event.sponsors.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-2 py-2 text-sm"
              >
                <span className="min-w-0 flex-1">
                  <strong>{s.name}</strong> <Chip>{s.tier}</Chip>{" "}
                  {s.confirmed ? (
                    <Chip tone="ok">confirmed</Chip>
                  ) : (
                    <Chip tone="warn">not confirmed</Chip>
                  )}
                </span>
                {!s.confirmed ? (
                  <Btn
                    small
                    kind="ghost"
                    onClick={() =>
                      run(
                        (e, n) => confirmSponsor(e, s.id, n),
                        "Sponsor confirmed.",
                      )
                    }
                  >
                    Mark confirmed
                  </Btn>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_130px_auto]">
            <input
              aria-label="Sponsor name"
              placeholder="Sponsor name"
              className={inputCls}
              value={sp.name}
              onChange={(e) => setSp({ ...sp, name: e.target.value })}
            />
            <input
              aria-label="One line"
              placeholder="One line shown with it"
              className={inputCls}
              value={sp.line}
              onChange={(e) => setSp({ ...sp, line: e.target.value })}
            />
            <select
              aria-label="Tier"
              className={inputCls}
              value={sp.tier}
              onChange={(e) =>
                setSp({ ...sp, tier: e.target.value as typeof sp.tier })
              }
            >
              <option value="title">Title</option>
              <option value="presenting">Presenting</option>
              <option value="community">Community</option>
            </select>
            <Btn
              testId="org-add-sponsor"
              onClick={() =>
                run(
                  (e, n) =>
                    addSponsor(e, { ...sp, confirmed: false }, newId(), n),
                  "Sponsor added (shown as a placeholder until confirmed).",
                )
              }
            >
              Add
            </Btn>
          </div>
          <p className="mt-2 text-xs text-[#14202e]/60">
            A sponsor shows as a placeholder until they have agreed to be named.
            Nobody is credited without it.
          </p>
        </>,
      )}
      {sec(
        "Video highlights",
        <>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1.4fr_auto]">
            <select
              aria-label="Rider"
              className={inputCls}
              value={hl.riderId}
              onChange={(e) => setHl({ ...hl, riderId: e.target.value })}
            >
              {event.riders.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.bib} {r.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Highlight title"
              placeholder="Title"
              className={inputCls}
              value={hl.title}
              onChange={(e) => setHl({ ...hl, title: e.target.value })}
            />
            <input
              aria-label="Video link"
              placeholder="https:// link to the clip (optional)"
              className={inputCls}
              value={hl.url}
              onChange={(e) => setHl({ ...hl, url: e.target.value })}
            />
            <Btn
              testId="org-add-highlight"
              onClick={() =>
                run(
                  (e, n) => addHighlight(e, hl, newId(), n),
                  "Highlight added.",
                )
              }
            >
              Add
            </Btn>
          </div>
          <p className="mt-2 text-xs text-[#14202e]/60">
            Clips are linked, not hosted: the pilot stores a link to wherever
            the video already lives. {event.highlights.length} highlight
            {event.highlights.length === 1 ? "" : "s"} so far.
          </p>
        </>,
      )}
      {sec(
        "Organizer log",
        <ol
          data-testid="org-log"
          className="max-h-72 space-y-1 overflow-auto text-sm"
        >
          {[...event.audit]
            .reverse()
            .slice(0, 60)
            .map((a, i) => (
              <li key={i} className="flex gap-2">
                <span className="shrink-0 text-xs text-[#14202e]/50 tabular-nums">
                  {new Date(a.at).toLocaleTimeString("en-CA", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span>
                  <strong>{a.who}:</strong> {a.what}
                </span>
              </li>
            ))}
        </ol>,
      )}
      <p className="text-center text-sm">
        <SyncChip />{" "}
        <Link href={`${rjBase}/${event.id}/judge`} className="ml-2 underline">
          Judge sheets
        </Link>
      </p>
    </div>
  );
}
