"use client";

import { useState } from "react";
import { selfCheckIn } from "@/domain/railjam/manage";
import { todayISO } from "./manage/common";
import {
  Btn,
  Card,
  Chip,
  Field,
  inputCls,
  Loading,
  NotFound,
  Page,
  rjBase,
  Say,
} from "./kit";
import { useRailJam } from "./store";

/** Public names here are first name + bib: the rider's own code unlocks the check-in. */
export function CheckIn({ eventId }: { eventId: string }) {
  const { ready, eventById, update } = useRailJam();
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [say, setSay] = useState<{ ok?: string; error?: string }>({});
  if (!ready)
    return (
      <Page nav="checkin">
        <Loading />
      </Page>
    );
  const e = eventById(eventId);
  if (!e)
    return (
      <Page nav="checkin">
        <NotFound what="event" />
      </Page>
    );
  const term = q.trim().toLowerCase();
  const found =
    term.length < 2
      ? []
      : e.riders
          .filter(
            (r) =>
              r.status !== "withdrawn" &&
              (r.name.toLowerCase().includes(term) || String(r.bib) === term),
          )
          .slice(0, 8);
  const go = () => {
    if (!pick) return setSay({ error: "Find yourself first." });
    const r = update(eventId, (ev, now) =>
      selfCheckIn(ev, pick, code, now, todayISO()),
    );
    setSay(
      r.ok
        ? { ok: "You're checked in. Good luck out there." }
        : { error: r.error },
    );
  };
  const me = e.riders.find((r) => r.id === pick);
  return (
    <Page event={e} nav="checkin">
      <h1 className="text-3xl font-black tracking-tight">Check in</h1>
      <p className="text-sm text-[#14202e]/75">
        {e.title}. Find yourself, then type the 4-character code from your rider
        page.
      </p>
      <Card>
        <Field label="Your name or bib number">
          <input
            data-testid="checkin-search"
            className={inputCls}
            value={q}
            onChange={(x) => {
              setQ(x.target.value);
              setPick(null);
            }}
            autoComplete="off"
          />
        </Field>
        <ul className="mt-3 space-y-2">
          {found.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                data-testid={`checkin-pick-${r.id}`}
                onClick={() => {
                  setPick(r.id);
                  setSay({});
                }}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-3 text-left ${pick === r.id ? "border-[var(--rj-accent)]" : "border-[#d5dde8]"}`}
              >
                <span className="font-black">#{r.bib}</span>
                <span className="font-bold">{r.name.split(/\s+/)[0]}</span>
                {r.status === "checked-in" ? <Chip tone="ok">Here</Chip> : null}
              </button>
            </li>
          ))}
        </ul>
        {me ? (
          <div className="mt-4 space-y-3">
            <Field label={`Code for #${me.bib}`}>
              <input
                data-testid="checkin-code"
                className={`${inputCls} uppercase`}
                maxLength={4}
                value={code}
                onChange={(x) => setCode(x.target.value)}
                autoComplete="off"
              />
            </Field>
            <Btn onClick={go} testId="checkin-go">
              Check me in
            </Btn>
          </div>
        ) : null}
        <div className="mt-3">
          <Say error={say.error} ok={say.ok} />
        </div>
      </Card>
      <p className="text-sm">
        Can&apos;t find yourself or something needs sorting? See the desk.{" "}
        <a className="font-bold underline" href={`${rjBase}/${e.id}/event`}>
          Event page
        </a>
      </p>
    </Page>
  );
}
