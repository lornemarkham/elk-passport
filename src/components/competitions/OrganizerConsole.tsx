"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { sampleTimingCsv } from "@/domain/competitions/demo";
import type { Action } from "@/domain/competitions/engine";
import {
  canOpenRegistration,
  isJudged,
  isPaid,
  isTimed,
  paymentWords,
  placesTaken,
  publishIssues,
  teamsShort,
} from "@/domain/competitions/rules";
import {
  boards,
  formatCs,
  parseTime,
  parseTimingCsv,
} from "@/domain/competitions/scoring";
import { awards } from "@/domain/competitions/season";
import {
  DISCIPLINES,
  DIVISIONS,
  METHODS,
  SPORTS,
  type Competition,
  type PaymentState,
  type Registration,
  type TimeStatus,
} from "@/domain/competitions/types";
import { MOUNTAINS } from "@/domain/snow/mountains";
import { Btn, Card, Field, Say, StatusBadge, inputCls, titleCase } from "./kit";
import { COMPETITIONS_PATH } from "./CompetitionsHub";
import { useCompetitions } from "./store";

export function OrganizerConsole({ id }: { id: string }) {
  const store = useCompetitions();
  const c = store.mine.find((x) => x.id === id);
  if (!store.hydrated)
    return <div className="mx-auto max-w-4xl px-4 py-10">Loading…</div>;
  if (!c)
    return (
      <div
        className="mx-auto max-w-3xl px-4 py-10"
        data-testid="organizer-missing"
      >
        <Card>
          <h1 className="text-2xl font-black">
            That competition isn&apos;t on this device.
          </h1>
          <p className="mt-2 text-sm">
            Organizer tools open only on the device that made the competition.
          </p>
          <Link
            className="mt-3 inline-block font-bold underline"
            href={`${COMPETITIONS_PATH}/organize`}
          >
            Your competitions
          </Link>
        </Card>
      </div>
    );
  const regs = store.data.regs.filter((r) => r.competitionId === c.id);
  const editable = c.status === "draft" || c.status === "proposed";
  return (
    <div
      className="mx-auto max-w-4xl space-y-5 px-4 py-8"
      data-testid="organizer-console"
    >
      <header className="space-y-2">
        <p className="text-xs font-black tracking-[0.22em] text-[#a8322d] uppercase">
          <Link href={`${COMPETITIONS_PATH}/organize`} className="underline">
            Organizer
          </Link>{" "}
          · {c.title || "Untitled"}
        </p>
        <h1 className="font-[family-name:var(--font-sesh-display)] text-3xl uppercase sm:text-4xl">
          Run the event
        </h1>
        <StatusBadge c={c} />
        <p className="text-sm">
          <Link
            className="font-bold underline"
            href={`${COMPETITIONS_PATH}/${c.id}`}
            data-testid="public-view"
          >
            See the public page
          </Link>
        </p>
      </header>

      <Lifecycle c={c} />
      <Details c={c} editable={editable} />
      {regs.length || c.status !== "draft" ? (
        <Riders c={c} regs={regs} />
      ) : null}
      {isJudged(c) && (c.status === "live" || c.status === "complete") ? (
        <Judging c={c} regs={regs} />
      ) : null}
      {isTimed(c) && (c.status === "live" || c.status === "complete") ? (
        <Timing c={c} regs={regs} />
      ) : null}
      {c.status !== "draft" && c.status !== "proposed" ? (
        <Moderation c={c} />
      ) : null}
      {c.status === "live" || c.status === "complete" ? (
        <ResultsPanel c={c} />
      ) : null}
    </div>
  );
}

function useAct() {
  const store = useCompetitions();
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const act = (a: Action, done?: string) => {
    const r = store.dispatch(a);
    setErr(r.ok ? null : r.error);
    setOk(r.ok ? (done ?? null) : null);
    return r.ok;
  };
  return { act, err, ok, store };
}

// ----------------------------------------------------------------- lifecycle

function Lifecycle({ c }: { c: Competition }) {
  const { act, err, ok, store } = useAct();
  const [by, setBy] = useState(c.approval?.by ?? "");
  const [authorised, setAuthorised] = useState(false);
  const [paidOk, setPaidOk] = useState(false);
  const issues = publishIssues(c, store.today);
  const stage = c.status;
  const openWhy = canOpenRegistration(c);

  return (
    <Card className="space-y-4" testId="lifecycle">
      <h2 className="text-lg font-black uppercase">1 · Approve, open, run</h2>
      {stage === "draft" || stage === "proposed" ? (
        <>
          <p className="text-sm">
            Nothing is announced until you approve it, and you can&apos;t
            approve it until this list is empty.
          </p>
          <ul className="space-y-1 text-sm" data-testid="checklist">
            {issues.length === 0 ? (
              <li className="font-bold text-[#4b5320]">
                ✓ Everything required is in place.
              </li>
            ) : (
              issues.map((i) => <li key={i}>☐ {i}</li>)
            )}
          </ul>
          <Field label="Your name (the person authorised to announce this)">
            <input
              className={inputCls}
              value={by}
              onChange={(e) => setBy(e.target.value)}
              data-testid="approve-by"
            />
          </Field>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-5"
              checked={authorised}
              onChange={(e) => setAuthorised(e.target.checked)}
              data-testid="approve-confirm"
            />
            I&apos;m authorised to announce this event, the resort has given
            permission, and I&apos;m responsible for running it safely.
          </label>
          <Btn
            disabled={issues.length > 0 || !authorised || !by.trim()}
            onClick={() =>
              act(
                { t: "approve", id: c.id, by },
                "Approved. It can now be announced; open registration when you're ready.",
              )
            }
            testId="approve"
          >
            Approve & announce
          </Btn>
        </>
      ) : (
        <p className="text-sm">
          Approved by <strong>{c.approval?.by ?? "—"}</strong>
          {c.approval ? ` on ${c.approval.at.slice(0, 10)}` : ""}.
        </p>
      )}

      {isPaid(c) &&
      c.approval &&
      !c.approval.paidApproved &&
      (stage === "approved" || stage === "open") ? (
        <div
          className="space-y-2 rounded-lg bg-white p-3"
          data-testid="paid-approval"
        >
          <p className="text-sm font-bold">
            Paid entry needs your separate approval.
          </p>
          <p className="text-sm">{paymentWords(c)}</p>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-5"
              checked={paidOk}
              onChange={(e) => setPaidOk(e.target.checked)}
              data-testid="paid-confirm"
            />
            I approve charging this fee. I will collect it myself and I own the
            refund policy.
          </label>
          <Btn
            disabled={!paidOk}
            onClick={() =>
              act(
                { t: "approvePaid", id: c.id, by: c.approval!.by },
                "Paid entry approved.",
              )
            }
            testId="approve-paid"
          >
            Approve paid entry
          </Btn>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {stage === "approved" ? (
          <Btn
            onClick={() =>
              act({ t: "openRegistration", id: c.id }, "Registration is open.")
            }
            disabled={!!openWhy}
            testId="open-reg"
          >
            Open registration
          </Btn>
        ) : null}
        {stage === "open" || stage === "approved" ? (
          <Btn
            kind="ghost"
            onClick={() => act({ t: "start", id: c.id }, "The event is live.")}
            testId="go-live"
          >
            Go live
          </Btn>
        ) : null}
        {stage === "live" ? (
          <Btn
            kind="ghost"
            onClick={() => act({ t: "complete", id: c.id }, "Event finished.")}
            testId="finish"
          >
            Finish the event
          </Btn>
        ) : null}
        {stage !== "complete" && stage !== "cancelled" ? (
          <Btn
            kind="danger"
            onClick={() => act({ t: "cancel", id: c.id }, "Cancelled.")}
          >
            Cancel the event
          </Btn>
        ) : null}
        {stage === "draft" || stage === "proposed" || stage === "cancelled" ? (
          <Btn kind="ghost" onClick={() => act({ t: "remove", id: c.id })}>
            Delete
          </Btn>
        ) : null}
      </div>
      {stage === "approved" && openWhy ? (
        <p className="text-sm">{openWhy}</p>
      ) : null}
      <Say error={err} ok={ok} />
    </Card>
  );
}

// ------------------------------------------------------------------- details

const EDIT_KEYS = [
  "title",
  "blurb",
  "mountainId",
  "discipline",
  "method",
  "format",
  "team",
  "sports",
  "divisions",
  "date",
  "startTime",
  "registrationOpens",
  "registrationCloses",
  "capacity",
  "venue",
  "organizer",
  "fee",
  "allowMinors",
  "waiver",
  "safety",
  "permission",
  "timing",
  "judges",
  "judgedPct",
  "sponsors",
  "prizes",
  "series",
] as const satisfies readonly (keyof Competition)[];

function Details({ c, editable }: { c: Competition; editable: boolean }) {
  const { act, err, ok } = useAct();
  const [f, setF] = useState<Competition>(c);
  const set = <K extends keyof Competition>(k: K, v: Competition[K]) =>
    setF((x) => ({ ...x, [k]: v }));
  const lock = !editable;
  const free = new Set([
    "blurb",
    "startTime",
    "sponsors",
    "prizes",
    "judges",
    "capacity",
    "registrationCloses",
  ]);
  const dis = (k: string) => lock && !free.has(k);

  const save = () => {
    const patch: Partial<Competition> = {};
    for (const k of EDIT_KEYS)
      if (JSON.stringify(f[k]) !== JSON.stringify(c[k]))
        (patch as Record<string, unknown>)[k] = f[k];
    if (Object.keys(patch).length === 0) return;
    act({ t: "update", id: c.id, patch }, "Saved.");
  };
  const toggle = <T extends string>(list: readonly T[], v: T): T[] =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  return (
    <Card className="space-y-4" testId="details">
      <h2 className="text-lg font-black uppercase">2 · The event</h2>
      {lock ? (
        <p className="text-sm">
          Announced: only the description, start time, capacity, registration
          close, judges, sponsors and prizes can change.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name">
          <input
            className={inputCls}
            value={f.title}
            disabled={dis("title")}
            onChange={(e) => set("title", e.target.value)}
            data-testid="f-title"
          />
        </Field>
        <Field label="Mountain">
          <select
            className={inputCls}
            value={f.mountainId}
            disabled={dis("mountainId")}
            onChange={(e) => set("mountainId", e.target.value)}
          >
            {MOUNTAINS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="What it is">
            <textarea
              className={inputCls}
              rows={3}
              value={f.blurb}
              onChange={(e) => set("blurb", e.target.value)}
              data-testid="f-blurb"
            />
          </Field>
        </div>
        <Field label="Discipline">
          <select
            className={inputCls}
            value={f.discipline}
            disabled={dis("discipline")}
            onChange={(e) =>
              set("discipline", e.target.value as Competition["discipline"])
            }
          >
            {DISCIPLINES.map((d) => (
              <option key={d} value={d}>
                {titleCase(d)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Decided by">
          <select
            className={inputCls}
            value={f.method}
            disabled={dis("method")}
            onChange={(e) =>
              set("method", e.target.value as Competition["method"])
            }
            data-testid="f-method"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {
                  {
                    judged: "Judges",
                    community: "Community vote",
                    blended: "Judges + community vote",
                    timed: "Official timing",
                  }[m]
                }
              </option>
            ))}
          </select>
        </Field>
        <Field label="Individual or team">
          <select
            className={inputCls}
            value={f.format}
            disabled={dis("format")}
            onChange={(e) => {
              const format = e.target.value as Competition["format"];
              setF((x) => ({
                ...x,
                format,
                team:
                  format === "team"
                    ? (x.team ?? { min: 2, max: 3, counting: 2 })
                    : undefined,
              }));
            }}
            data-testid="f-format"
          >
            <option value="individual">Individual</option>
            <option value="team">Teams</option>
          </select>
        </Field>
        {f.format === "team" ? (
          <Field label="Team: min / max riders / results counting">
            <div className="flex gap-2">
              {(["min", "max", "counting"] as const).map((k) => (
                <input
                  key={k}
                  type="number"
                  min={1}
                  aria-label={k}
                  className={inputCls}
                  disabled={dis("team")}
                  value={f.team?.[k] ?? ""}
                  onChange={(e) =>
                    set("team", {
                      min: 2,
                      max: 3,
                      counting: 2,
                      ...f.team,
                      [k]: Number(e.target.value),
                    })
                  }
                />
              ))}
            </div>
          </Field>
        ) : null}
        <Field label="Ski & snowboard">
          <div className="flex gap-4">
            {SPORTS.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5"
                  disabled={dis("sports")}
                  checked={f.sports.includes(s)}
                  onChange={() => set("sports", toggle(f.sports, s))}
                />
                {titleCase(s)}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Divisions">
          <div className="flex flex-wrap gap-4">
            {DIVISIONS.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-5"
                  disabled={dis("divisions")}
                  checked={f.divisions.includes(s)}
                  onChange={() => set("divisions", toggle(f.divisions, s))}
                />
                {titleCase(s)}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Date">
          <input
            type="date"
            className={inputCls}
            value={f.date}
            disabled={dis("date")}
            onChange={(e) => set("date", e.target.value)}
            data-testid="f-date"
          />
        </Field>
        <Field label="Start time">
          <input
            type="time"
            className={inputCls}
            value={f.startTime ?? ""}
            onChange={(e) => set("startTime", e.target.value || undefined)}
          />
        </Field>
        <Field label="Registration opens">
          <input
            type="date"
            className={inputCls}
            value={f.registrationOpens}
            disabled={dis("registrationOpens")}
            onChange={(e) => set("registrationOpens", e.target.value)}
          />
        </Field>
        <Field label="Registration closes">
          <input
            type="date"
            className={inputCls}
            value={f.registrationCloses}
            onChange={(e) => set("registrationCloses", e.target.value)}
            data-testid="f-closes"
          />
        </Field>
        <Field label="Capacity (blank for no limit)">
          <input
            type="number"
            min={1}
            className={inputCls}
            value={f.capacity ?? ""}
            onChange={(e) =>
              set(
                "capacity",
                e.target.value ? Number(e.target.value) : undefined,
              )
            }
          />
        </Field>
        <Field label="Feature or course (the resort's name for it)">
          <input
            className={inputCls}
            value={f.venue}
            disabled={dis("venue")}
            onChange={(e) => set("venue", e.target.value)}
            data-testid="f-venue"
          />
        </Field>
        <Field label="Organizer name">
          <input
            className={inputCls}
            value={f.organizer.name}
            disabled={dis("organizer")}
            onChange={(e) =>
              set("organizer", { ...f.organizer, name: e.target.value })
            }
            data-testid="f-org"
          />
        </Field>
        <Field label="Organizer is a">
          <select
            className={inputCls}
            value={f.organizer.kind}
            disabled={dis("organizer")}
            onChange={(e) =>
              set("organizer", {
                ...f.organizer,
                kind: e.target.value as Competition["organizer"]["kind"],
              })
            }
          >
            {(["resort", "ski-shop", "club", "independent"] as const).map(
              (k) => (
                <option key={k} value={k}>
                  {titleCase(k)}
                </option>
              ),
            )}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="size-5"
            disabled={dis("allowMinors")}
            checked={f.allowMinors}
            onChange={(e) => set("allowMinors", e.target.checked)}
          />
          Allow riders under 18 (each needs a parent or guardian&apos;s consent)
        </label>
      </div>

      <Group title="Entry fee">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fee in dollars (0 for free)">
            <input
              type="number"
              min={0}
              step="0.01"
              className={inputCls}
              disabled={dis("fee")}
              value={f.fee.cents / 100}
              onChange={(e) =>
                set("fee", {
                  ...f.fee,
                  cents: Math.round(Number(e.target.value || 0) * 100),
                })
              }
              data-testid="f-fee"
            />
          </Field>
          <Field label="Currency">
            <select
              className={inputCls}
              disabled={dis("fee")}
              value={f.fee.currency}
              onChange={(e) =>
                set("fee", {
                  ...f.fee,
                  currency: e.target.value as "CAD" | "USD",
                })
              }
            >
              <option>CAD</option>
              <option>USD</option>
            </select>
          </Field>
          <Field label="Refund policy">
            <input
              className={inputCls}
              disabled={dis("fee")}
              value={f.fee.refundPolicy}
              onChange={(e) =>
                set("fee", { ...f.fee, refundPolicy: e.target.value })
              }
              data-testid="f-refund"
            />
          </Field>
          <Field
            label="How riders pay you"
            hint="Passport takes no payment. Say how: e-transfer, at the desk."
          >
            <input
              className={inputCls}
              disabled={dis("fee")}
              value={f.fee.howToPay}
              onChange={(e) =>
                set("fee", { ...f.fee, howToPay: e.target.value })
              }
              data-testid="f-howtopay"
            />
          </Field>
        </div>
      </Group>

      <Group title="Waiver, safety and the resort's permission">
        <Field label="Waiver riders accept (you write it)">
          <textarea
            className={inputCls}
            rows={4}
            disabled={dis("waiver")}
            value={f.waiver}
            onChange={(e) => set("waiver", e.target.value)}
            data-testid="f-waiver"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First-aid / ski-patrol contact for the day">
            <input
              className={inputCls}
              disabled={dis("safety")}
              value={f.safety.firstAid}
              onChange={(e) =>
                set("safety", { ...f.safety, firstAid: e.target.value })
              }
              data-testid="f-firstaid"
            />
          </Field>
          <div className="space-y-2 self-end">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5"
                disabled={dis("safety")}
                checked={f.safety.courseInspection}
                onChange={(e) =>
                  set("safety", {
                    ...f.safety,
                    courseInspection: e.target.checked,
                  })
                }
                data-testid="f-inspect"
              />
              The course or feature is inspected before riders use it
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5"
                disabled={dis("safety")}
                checked={f.safety.insuranceConfirmed}
                onChange={(e) =>
                  set("safety", {
                    ...f.safety,
                    insuranceConfirmed: e.target.checked,
                  })
                }
                data-testid="f-insured"
              />
              Insurance or the resort&apos;s sanction covers this event
            </label>
          </div>
          <Field label="Resort permission">
            <select
              className={inputCls}
              disabled={dis("permission")}
              value={f.permission.status}
              onChange={(e) =>
                set("permission", {
                  ...f.permission,
                  status: e.target.value as Competition["permission"]["status"],
                })
              }
              data-testid="f-perm"
            >
              <option value="not-asked">Not asked yet</option>
              <option value="requested">Requested</option>
              <option value="granted">Granted</option>
            </select>
          </Field>
          <Field label="Given by (name, role)">
            <input
              className={inputCls}
              disabled={dis("permission")}
              value={f.permission.by ?? ""}
              onChange={(e) =>
                set("permission", { ...f.permission, by: e.target.value })
              }
              data-testid="f-permby"
            />
          </Field>
          <Field label="Reference (email date, permit number)">
            <input
              className={inputCls}
              disabled={dis("permission")}
              value={f.permission.ref ?? ""}
              onChange={(e) =>
                set("permission", { ...f.permission, ref: e.target.value })
              }
              data-testid="f-permref"
            />
          </Field>
        </div>
      </Group>

      {f.method === "timed" ? (
        <Group title="Official timing">
          <p className="text-sm">
            There is no stopwatch in Passport. Name the timekeeper and the
            resort-run race course; you&apos;ll import or enter their official
            times.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Timekeeper">
              <input
                className={inputCls}
                disabled={dis("timing")}
                value={f.timing?.timekeeper ?? ""}
                onChange={(e) =>
                  set("timing", {
                    runs: 2,
                    sanctioned: false,
                    course: "",
                    ...f.timing,
                    timekeeper: e.target.value,
                  })
                }
                data-testid="f-timekeeper"
              />
            </Field>
            <Field label="Course">
              <input
                className={inputCls}
                disabled={dis("timing")}
                value={f.timing?.course ?? ""}
                onChange={(e) =>
                  set("timing", {
                    runs: 2,
                    sanctioned: false,
                    timekeeper: "",
                    ...f.timing,
                    course: e.target.value,
                  })
                }
                data-testid="f-course"
              />
            </Field>
            <Field label="Timing system (optional)">
              <input
                className={inputCls}
                disabled={dis("timing")}
                value={f.timing?.system ?? ""}
                onChange={(e) =>
                  set("timing", {
                    runs: 2,
                    sanctioned: false,
                    timekeeper: "",
                    course: "",
                    ...f.timing,
                    system: e.target.value,
                  })
                }
              />
            </Field>
            <Field label="Runs per rider (best counts)">
              <input
                type="number"
                min={1}
                max={4}
                className={inputCls}
                disabled={dis("timing")}
                value={f.timing?.runs ?? 2}
                onChange={(e) =>
                  set("timing", {
                    sanctioned: false,
                    timekeeper: "",
                    course: "",
                    ...f.timing,
                    runs: Number(e.target.value),
                  })
                }
              />
            </Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                className="size-5"
                disabled={dis("timing")}
                checked={!!f.timing?.sanctioned}
                onChange={(e) =>
                  set("timing", {
                    runs: 2,
                    timekeeper: "",
                    course: "",
                    ...f.timing,
                    sanctioned: e.target.checked,
                  })
                }
                data-testid="f-sanctioned"
              />
              This is a designated, resort-run race course
            </label>
          </div>
        </Group>
      ) : null}

      {f.method !== "timed" && f.method !== "community" ? (
        <Group title="Judges">
          <Field label="Judges, one per line">
            <textarea
              className={inputCls}
              rows={3}
              value={f.judges.join("\n")}
              onChange={(e) =>
                set(
                  "judges",
                  e.target.value
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                )
              }
              data-testid="f-judges"
            />
          </Field>
          {f.method === "blended" ? (
            <Field
              label={`Judges count ${f.judgedPct}%, the crowd ${100 - f.judgedPct}%`}
            >
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={f.judgedPct}
                disabled={dis("judgedPct")}
                onChange={(e) => set("judgedPct", Number(e.target.value))}
                className="w-full"
              />
            </Field>
          ) : null}
        </Group>
      ) : null}

      <Group title="Sponsors & prizes">
        <p className="text-sm">
          A sponsor is named only after they&apos;ve confirmed it. Say prize
          values in your own words.
        </p>
        {f.sponsors.map((s, i) => (
          <div key={s.id} className="flex flex-wrap items-center gap-2">
            <input
              aria-label="Sponsor name"
              className={`${inputCls} max-w-xs`}
              value={s.name}
              onChange={(e) =>
                set(
                  "sponsors",
                  f.sponsors.map((x, j) =>
                    j === i ? { ...x, name: e.target.value } : x,
                  ),
                )
              }
            />
            <select
              aria-label="Tier"
              className={`${inputCls} max-w-[9rem]`}
              value={s.tier}
              onChange={(e) =>
                set(
                  "sponsors",
                  f.sponsors.map((x, j) =>
                    j === i
                      ? { ...x, tier: e.target.value as typeof s.tier }
                      : x,
                  ),
                )
              }
            >
              <option value="title">Title</option>
              <option value="prize">Prize</option>
              <option value="community">Community</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={s.confirmed}
                onChange={(e) =>
                  set(
                    "sponsors",
                    f.sponsors.map((x, j) =>
                      j === i ? { ...x, confirmed: e.target.checked } : x,
                    ),
                  )
                }
              />
              They&apos;ve confirmed
            </label>
            <Btn
              kind="ghost"
              onClick={() =>
                set(
                  "sponsors",
                  f.sponsors.filter((_, j) => j !== i),
                )
              }
            >
              Remove
            </Btn>
          </div>
        ))}
        <Btn
          kind="ghost"
          testId="add-sponsor"
          onClick={() =>
            set("sponsors", [
              ...f.sponsors,
              {
                id: `s${Date.now()}`,
                name: "",
                tier: "prize",
                confirmed: false,
              },
            ])
          }
        >
          Add a sponsor
        </Btn>
        {f.prizes.map((p, i) => (
          <div key={p.id} className="flex flex-wrap items-center gap-2">
            <input
              aria-label="Prize"
              className={`${inputCls} max-w-xs`}
              value={p.title}
              onChange={(e) =>
                set(
                  "prizes",
                  f.prizes.map((x, j) =>
                    j === i ? { ...x, title: e.target.value } : x,
                  ),
                )
              }
            />
            <select
              aria-label="Prize for"
              className={`${inputCls} max-w-[11rem]`}
              value={p.for}
              onChange={(e) =>
                set(
                  "prizes",
                  f.prizes.map((x, j) =>
                    j === i ? { ...x, for: e.target.value as typeof p.for } : x,
                  ),
                )
              }
            >
              <option value="place-1">1st place</option>
              <option value="place-2">2nd place</option>
              <option value="place-3">3rd place</option>
              <option value="community">Crowd favourite</option>
              <option value="participation">Everyone who rides</option>
            </select>
            <select
              aria-label="Sponsored by"
              className={`${inputCls} max-w-[11rem]`}
              value={p.sponsorId ?? ""}
              onChange={(e) =>
                set(
                  "prizes",
                  f.prizes.map((x, j) =>
                    j === i
                      ? { ...x, sponsorId: e.target.value || undefined }
                      : x,
                  ),
                )
              }
            >
              <option value="">No sponsor</option>
              {f.sponsors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name || "Unnamed"}
                </option>
              ))}
            </select>
            <Btn
              kind="ghost"
              onClick={() =>
                set(
                  "prizes",
                  f.prizes.filter((_, j) => j !== i),
                )
              }
            >
              Remove
            </Btn>
          </div>
        ))}
        <Btn
          kind="ghost"
          testId="add-prize"
          onClick={() =>
            set("prizes", [
              ...f.prizes,
              { id: `p${Date.now()}`, title: "", for: "place-1" },
            ])
          }
        >
          Add a prize
        </Btn>
      </Group>

      <Say error={err} ok={ok} />
      <Btn onClick={save} testId="save-details">
        Save
      </Btn>
    </Card>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-xl border-2 border-[#2b2a27]/40 p-3">
      <legend className="px-2 text-sm font-black uppercase">{title}</legend>
      {children}
    </fieldset>
  );
}

// -------------------------------------------------------------------- riders

const csvCell = (s: string | number | undefined) => {
  const t = String(s ?? "");
  const safe = /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

function Riders({ c, regs }: { c: Competition; regs: Registration[] }) {
  const { act, err } = useAct();
  const { data } = useCompetitions();
  const taken = placesTaken(c, data.regs);
  const short = teamsShort(c, data.regs);
  const exportCsv = () => {
    const rows = [
      [
        "bib",
        "name",
        "age",
        "sport",
        "division",
        "team",
        "status",
        "payment",
        "guardian",
        "contact",
      ],
    ];
    for (const r of regs)
      rows.push([
        String(r.bib ?? ""),
        r.name,
        r.ageBand,
        r.sport,
        r.division,
        r.teamName ?? "",
        r.status,
        r.payment,
        r.guardian?.name ?? "",
        r.contact ?? "",
      ]);
    const blob = new Blob(
      [rows.map((r) => r.map(csvCell).join(",")).join("\n")],
      { type: "text/csv" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${c.id}-riders.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <Card className="space-y-3" testId="riders">
      <h2 className="text-lg font-black uppercase">3 · Riders</h2>
      <p className="text-sm">
        {c.capacity
          ? `${taken} of ${c.capacity} places taken`
          : `${taken} registered`}
        {regs.filter((r) => r.status === "waitlist").length
          ? ` · ${regs.filter((r) => r.status === "waitlist").length} waitlisted`
          : ""}
      </p>
      {short.length ? (
        <p className="text-sm font-bold text-[#a8322d]">
          Teams below the minimum: {short.join(", ")}
        </p>
      ) : null}
      {regs.length === 0 ? (
        <p className="text-sm">Nobody yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase">
                <th className="py-1 pr-2">Bib</th>
                <th className="pr-2">Rider</th>
                <th className="pr-2">Class</th>
                {isPaid(c) ? <th className="pr-2">Payment</th> : null}
                <th className="pr-2">Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {regs.map((r) => (
                <tr
                  key={r.id}
                  className="border-t border-[#2b2a27]/20"
                  data-testid={`rider-${r.bib}`}
                >
                  <td className="py-2 pr-2 font-black">{r.bib}</td>
                  <td className="pr-2">
                    {r.name}
                    {r.ageBand !== "adult"
                      ? ` (${r.ageBand === "teen" ? "13–17" : "under 13"}, guardian ${r.guardian?.name ?? "?"})`
                      : ""}
                    {r.contact ? (
                      <span className="block text-xs opacity-70">
                        {r.contact}
                      </span>
                    ) : null}
                  </td>
                  <td className="pr-2">
                    {titleCase(r.sport)} · {titleCase(r.division)}
                    {r.teamName ? ` · ${r.teamName}` : ""}
                  </td>
                  {isPaid(c) ? (
                    <td className="pr-2">
                      <select
                        aria-label={`Payment for ${r.name}`}
                        className="min-h-11 rounded-lg border-2 border-[#2b2a27] bg-white px-2"
                        value={r.payment}
                        onChange={(e) =>
                          act({
                            t: "payment",
                            regId: r.id,
                            state: e.target.value as PaymentState,
                          })
                        }
                      >
                        {(["due", "paid", "waived", "refunded"] as const).map(
                          (p) => (
                            <option key={p} value={p}>
                              {titleCase(p)}
                            </option>
                          ),
                        )}
                      </select>
                    </td>
                  ) : null}
                  <td className="pr-2">{titleCase(r.status)}</td>
                  <td className="space-x-2 whitespace-nowrap">
                    {r.status === "registered" ? (
                      <Btn
                        kind="ghost"
                        onClick={() => act({ t: "checkIn", regId: r.id })}
                      >
                        Check in
                      </Btn>
                    ) : null}
                    {r.status !== "withdrawn" ? (
                      <Btn
                        kind="ghost"
                        onClick={() => act({ t: "withdraw", regId: r.id })}
                      >
                        Remove
                      </Btn>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Say error={err} />
      {regs.length ? (
        <Btn kind="ghost" onClick={exportCsv} testId="export-riders">
          Download rider list (CSV, for you only)
        </Btn>
      ) : null}
    </Card>
  );
}

// ------------------------------------------------------------------- judging

function Judging({ c, regs }: { c: Competition; regs: Registration[] }) {
  const { act, err } = useAct();
  const { data } = useCompetitions();
  const runs = c.timing?.runs ?? 2;
  const [run, setRun] = useState(1);
  const field = regs.filter(
    (r) => r.status === "registered" || r.status === "checked-in",
  );
  return (
    <Card className="space-y-3" testId="judging">
      <h2 className="text-lg font-black uppercase">4 · Judging</h2>
      <p className="text-sm">
        Scores are 0 to 10, one decimal. With five or more judges the highest
        and lowest are dropped. A rider&apos;s best run counts.
      </p>
      <Field label="Run">
        <select
          className={`${inputCls} max-w-[8rem]`}
          value={run}
          onChange={(e) => setRun(Number(e.target.value))}
        >
          {Array.from({ length: runs }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              Run {i + 1}
            </option>
          ))}
        </select>
      </Field>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase">
              <th className="py-1 pr-2">Rider</th>
              {c.judges.map((j) => (
                <th key={j} className="pr-2">
                  {j}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {field.map((r) => (
              <tr key={r.id} className="border-t border-[#2b2a27]/20">
                <td className="py-2 pr-2">
                  #{r.bib} {r.name}
                </td>
                {c.judges.map((j) => {
                  const cur = data.scores.find(
                    (s) => s.regId === r.id && s.judge === j && s.run === run,
                  );
                  return (
                    <td key={j} className="pr-2">
                      <input
                        key={`${cur?.value ?? ""}`}
                        aria-label={`${j} score for ${r.name}`}
                        data-testid={`score-${r.bib}-${j}`}
                        inputMode="decimal"
                        defaultValue={cur?.value ?? ""}
                        className="min-h-11 w-20 rounded-lg border-2 border-[#2b2a27] bg-white px-2"
                        disabled={c.resultsOfficial}
                        onBlur={(e) => {
                          const v = e.currentTarget.value.trim();
                          if (v === "" || Number(v) === cur?.value) return;
                          act({
                            t: "score",
                            regId: r.id,
                            judge: j,
                            run,
                            value: Number(v),
                          });
                        }}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Say error={err} />
    </Card>
  );
}

// -------------------------------------------------------------------- timing

function Timing({ c, regs }: { c: Competition; regs: Registration[] }) {
  const { act, err, ok } = useAct();
  const { data } = useCompetitions();
  const [text, setText] = useState("");
  const runs = c.timing?.runs ?? 2;
  const parsed = text.trim() ? parseTimingCsv(text, regs, runs) : null;
  const mine = data.results.filter((r) => r.competitionId === c.id);
  const field = regs.filter(
    (r) => r.status === "registered" || r.status === "checked-in",
  );
  const [m, setM] = useState({
    regId: "",
    run: 1,
    time: "",
    status: "ok" as TimeStatus,
  });
  const nameOf = (id: string) => regs.find((r) => r.id === id);

  return (
    <Card className="space-y-4" testId="timing">
      <h2 className="text-lg font-black uppercase">4 · Official timing</h2>
      <p className="text-sm">
        Times come from <strong>{c.timing?.timekeeper}</strong> on{" "}
        <strong>{c.timing?.course}</strong>. Paste or upload the timing
        system&apos;s export (<code>bib, run, time</code>; <code>DNF</code>,{" "}
        <code>DNS</code>, <code>DSQ</code> allowed). Nothing here starts a
        clock.
      </p>
      <textarea
        className={inputCls}
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Timing export"
        data-testid="timing-text"
        placeholder={"bib,run,time\n1,1,41.20"}
      />
      <div className="flex flex-wrap gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-[#2b2a27] px-5 text-sm font-extrabold uppercase">
          Upload a file
          <input
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="sr-only"
            data-testid="timing-file"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
              e.currentTarget.value = "";
            }}
          />
        </label>
        {c.demo ? (
          <Btn
            kind="ghost"
            onClick={() => setText(sampleTimingCsv())}
            testId="timing-sample"
          >
            Use the sample file
          </Btn>
        ) : null}
      </div>
      {parsed ? (
        <div
          className="space-y-2 rounded-lg bg-white p-3 text-sm"
          data-testid="timing-preview"
        >
          <p className="font-bold">
            {parsed.rows.length} time{parsed.rows.length === 1 ? "" : "s"} ready
            to import
            {parsed.errors.length ? `, ${parsed.errors.length} skipped` : ""}.
          </p>
          {parsed.errors.length ? (
            <ul className="list-disc pl-5 text-[#a8322d]">
              {parsed.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : null}
          <Btn
            disabled={parsed.rows.length === 0 || c.resultsOfficial}
            testId="timing-import"
            onClick={() => {
              if (
                act(
                  { t: "import", competitionId: c.id, rows: parsed.rows },
                  `Imported ${parsed.rows.length} official times.`,
                )
              )
                setText("");
            }}
          >
            Import {parsed.rows.length}
          </Btn>
        </div>
      ) : null}

      <Group title="Or enter one official time">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Rider">
            <select
              className={inputCls}
              value={m.regId}
              onChange={(e) => setM({ ...m, regId: e.target.value })}
              data-testid="manual-rider"
            >
              <option value="">Choose…</option>
              {field.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.bib} {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Run">
            <select
              className={inputCls}
              value={m.run}
              onChange={(e) => setM({ ...m, run: Number(e.target.value) })}
            >
              {Array.from({ length: runs }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Result">
            <select
              className={inputCls}
              value={m.status}
              onChange={(e) =>
                setM({ ...m, status: e.target.value as TimeStatus })
              }
            >
              <option value="ok">Time</option>
              <option value="dnf">DNF</option>
              <option value="dns">DNS</option>
              <option value="dsq">DSQ</option>
            </select>
          </Field>
          {m.status === "ok" ? (
            <Field label="Time (m:ss.hh)">
              <input
                className={inputCls}
                value={m.time}
                onChange={(e) => setM({ ...m, time: e.target.value })}
                data-testid="manual-time"
              />
            </Field>
          ) : null}
          <Btn
            disabled={!m.regId}
            testId="manual-save"
            onClick={() =>
              act(
                {
                  t: "time",
                  regId: m.regId,
                  run: m.run,
                  cs: m.status === "ok" ? parseTime(m.time) : null,
                  status: m.status,
                },
                "Time recorded.",
              )
            }
          >
            Record
          </Btn>
        </div>
      </Group>
      <Say error={err} ok={ok} />
      {mine.length ? (
        <ul
          className="grid gap-1 text-sm sm:grid-cols-2"
          data-testid="timing-results"
        >
          {mine
            .sort(
              (a, b) =>
                (nameOf(a.regId)?.bib ?? 0) - (nameOf(b.regId)?.bib ?? 0) ||
                a.run - b.run,
            )
            .map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2"
              >
                <span>
                  #{nameOf(r.regId)?.bib} {nameOf(r.regId)?.name} · run {r.run}:{" "}
                  <strong>
                    {r.cs !== null ? formatCs(r.cs) : r.status.toUpperCase()}
                  </strong>{" "}
                  <span className="text-xs opacity-60">({r.source})</span>
                </span>
                {!c.resultsOfficial ? (
                  <button
                    type="button"
                    className="min-h-11 px-2 text-xs underline"
                    onClick={() => act({ t: "clearResult", id: r.id })}
                  >
                    clear
                  </button>
                ) : null}
              </li>
            ))}
        </ul>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------- moderation

function Moderation({ c }: { c: Competition }) {
  const { act, err } = useAct();
  const { data } = useCompetitions();
  const list = data.entries.filter(
    (e) => e.competitionId === c.id && e.status !== "rejected",
  );
  return (
    <Card className="space-y-3" testId="moderation">
      <h2 className="text-lg font-black uppercase">5 · Photos & clips</h2>
      <p className="text-sm">
        Every submission waits for you. Look for faces of anyone who hasn&apos;t
        agreed, plates, contact details or anything unsafe, and reject it.
      </p>
      {list.length === 0 ? (
        <p className="text-sm">Nothing submitted.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-3">
          {list.map((e) => {
            const r = data.regs.find((x) => x.id === e.regId);
            return (
              <li key={e.id} className="space-y-1 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={e.image}
                  alt={`Submission by ${r?.name ?? "rider"}`}
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <p>
                  <strong>{r?.name}</strong> · {e.status}
                  {e.caption ? ` · ${e.caption}` : ""}
                </p>
                <div className="flex gap-2">
                  {e.status === "pending" ? (
                    <Btn
                      testId={`approve-entry-${e.id}`}
                      onClick={() =>
                        act({
                          t: "moderate",
                          entryId: e.id,
                          status: "approved",
                        })
                      }
                    >
                      Approve
                    </Btn>
                  ) : null}
                  <Btn
                    kind="ghost"
                    onClick={() =>
                      act({ t: "moderate", entryId: e.id, status: "rejected" })
                    }
                  >
                    Reject
                  </Btn>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Say error={err} />
    </Card>
  );
}

// ------------------------------------------------------------------- results

function ResultsPanel({ c }: { c: Competition }) {
  const { act, err, ok } = useAct();
  const { data } = useCompetitions();
  const bs = boards(c, data);
  const aw = awards(c, data);
  return (
    <Card className="space-y-3" testId="results-panel">
      <h2 className="text-lg font-black uppercase">
        6 · Confirm results & awards
      </h2>
      <p className="text-sm">
        The public board is provisional until you confirm. Confirming locks
        scores, times and voting, gives the awards, and counts the event toward
        the season.
      </p>
      {bs.map((b) => (
        <div key={b.id}>
          <h3 className="text-sm font-black uppercase">{b.label}</h3>
          <ol className="text-sm">
            {b.rows.slice(0, 3).map((r) => (
              <li key={r.key}>
                {r.rank ?? "–"}. {r.name}: {r.display}
              </li>
            ))}
          </ol>
        </div>
      ))}
      {c.resultsOfficial ? (
        <p className="text-sm font-bold text-[#4b5320]" data-testid="official">
          Official. {aw.length} awards given.{" "}
          <Link
            className="underline"
            href={`${COMPETITIONS_PATH}/${c.id}?tab=results`}
          >
            See them
          </Link>
        </p>
      ) : (
        <Btn
          onClick={() =>
            act(
              { t: "confirmResults", id: c.id },
              "Results confirmed. Awards are out.",
            )
          }
          testId="confirm-results"
        >
          Confirm results as official
        </Btn>
      )}
      <Say error={err} ok={ok} />
    </Card>
  );
}
