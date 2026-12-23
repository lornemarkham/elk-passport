"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ageBandWords,
  coverage,
  dateWords,
  icsFor,
  isPublic,
  mgmtOf,
  planDay,
  money,
  registrationWindow,
  ROLE_LABEL,
  rsvpSpectator,
  spectatorCount,
  spotsIn,
  spotsTotal,
} from "@/domain/railjam/manage";
import { schedule } from "@/domain/railjam/operations";
import type { RailEvent } from "@/domain/railjam/types";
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
  Qr,
  rjBase,
  Say,
  sportWord,
  useOrigin,
} from "./kit";
import { newId, useRailJam } from "./store";

/** Download the event as a calendar file. */
export function downloadIcs(e: RailEvent, url: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([icsFor(e, url)], { type: "text/calendar" }),
  );
  a.download = `${e.id}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function spotsWords(e: RailEvent, divisionId: string): string {
  const s = spotsIn(e, divisionId);
  const t = spotsTotal(e);
  if (s.cap === null && t.cap === null) return "Open entry";
  const full =
    (s.left !== null && s.left === 0) || (t.left !== null && t.left === 0);
  if (full)
    return `Full: join the waitlist${s.waitlist ? ` (${s.waitlist} waiting)` : ""}`;
  const left = Math.min(s.left ?? Infinity, t.left ?? Infinity);
  return left <= 3 ? `Only ${left} left` : `${left} places left`;
}

export function feeWords(e: RailEvent): string {
  const f = mgmtOf(e).fee;
  return f.cents > 0 ? `${money(f.cents, f.currency)} entry` : "Free entry";
}

export function Landing({ eventId }: { eventId: string }) {
  const { ready, eventById, update } = useRailJam();
  const origin = useOrigin();
  const [rsvp, setRsvp] = useState({ name: "", party: 1 });
  const [say, setSay] = useState<{ ok?: string; error?: string }>({});
  if (!ready)
    return (
      <Page nav="event">
        <Loading what="event" />
      </Page>
    );
  const e = eventById(eventId);
  if (!e)
    return (
      <Page nav="event">
        <NotFound what="event" />
      </Page>
    );
  const m = mgmtOf(e);
  const today = todayISO();
  const pub = isPublic(e);
  const path = `${rjBase}/${e.id}/event`;
  const url = `${origin}${path}`;
  if (!pub)
    return (
      <Page event={e} nav="event">
        <Card title="Not published yet" testId="landing-unpublished">
          <p className="text-sm">
            This event hasn&apos;t been published by its organizer, so there is
            nothing to show the public yet.
          </p>
          <p className="mt-2 text-sm">
            Organizer?{" "}
            <Link
              href={`${rjBase}/${e.id}/organize`}
              className="font-bold underline"
            >
              Finish setup and approve it
            </Link>
            .
          </p>
        </Card>
      </Page>
    );
  const win = registrationWindow(e, today);
  const done = e.status === "complete";
  const sched = schedule(e);
  const plan = planDay(e);
  const short = coverage(e).filter((c) => c.short > 0);
  const sponsors = e.sponsors.filter((s) => s.confirmed || e.demo);
  const people = spectatorCount(e);
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: e.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setSay({ ok: "Link copied." });
    } catch {
      setSay({ error: "Couldn't share. Copy the address from the bar." });
    }
  };
  const watch = () => {
    const r = update(e.id, (ev, now) => rsvpSpectator(ev, rsvp, newId(), now));
    setSay(
      r.ok
        ? { ok: "Great, see you there. We've counted you in." }
        : { error: r.error },
    );
  };
  return (
    <Page event={e} nav="event">
      <section
        data-testid="landing-hero"
        className="rounded-3xl p-6 text-white sm:p-8"
        style={{ background: "var(--rj-deep)" }}
      >
        <Chip tone="accent">{e.demo ? "Demonstration event" : "Rail jam"}</Chip>
        <h1
          data-testid="landing-title"
          className="mt-3 text-3xl font-black tracking-tight sm:text-5xl"
        >
          {e.title}
        </h1>
        <p className="mt-2 text-lg font-bold text-white/90">
          {dateWords(e.date)}
          {e.demo ? " (demonstration date)" : ""} · {e.startTime}
        </p>
        <p className="text-white/80">{e.venue}</p>
        <p className="mt-3 max-w-2xl text-white/85">{e.blurb}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {done ? (
            <Btn href={`${rjBase}/${e.id}`} testId="landing-results">
              See the results
            </Btn>
          ) : win === "open" ? (
            <Btn href={`${rjBase}/${e.id}/register`} testId="landing-register">
              Register to ride
            </Btn>
          ) : (
            <Chip tone="warn">
              {win === "not-yet"
                ? m.regOpens
                  ? `Registration opens ${m.regOpens}`
                  : "Registration isn't open yet"
                : "Registration is closed"}
            </Chip>
          )}
          <Btn
            kind="ghost"
            onClick={() => downloadIcs(e, url)}
            testId="landing-calendar"
          >
            Add to calendar
          </Btn>
          <Btn kind="ghost" onClick={share} testId="landing-share">
            Share
          </Btn>
        </div>
      </section>
      <Say error={say.error} ok={say.ok} />
      <Card title="Divisions" testId="landing-divisions">
        <ul className="grid gap-3 sm:grid-cols-2">
          {e.divisions.map((d) => (
            <li
              key={d.id}
              data-testid="landing-division"
              className="rounded-xl border border-[#d5dde8] bg-white p-3"
            >
              <p className="font-extrabold">{d.label}</p>
              <p className="text-xs text-[#14202e]/65">
                {ageBandWords(d)}
                {d.skill ? ` · ${d.skill}` : ""} · ski or snowboard
              </p>
              <p className="mt-1 text-sm font-bold">{spotsWords(e, d.id)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          <strong>{feeWords(e)}.</strong>{" "}
          {m.fee.cents > 0
            ? [
                m.fee.refundPolicy,
                m.fee.fullRefundUntil
                  ? `Full refund until ${m.fee.fullRefundUntil}.`
                  : "",
                "You pay the organizer directly; Passport collects no money.",
              ]
                .filter(Boolean)
                .join(" ")
            : ""}
          {m.regCloses ? ` Registration closes ${m.regCloses}.` : ""}
        </p>
        <p className="mt-2 text-sm text-[#14202e]/75">
          Bring: a helmet (required), your own ski or board, and the check-in
          code from your rider page.
          {m.minorAge
            ? ` Riders under ${m.minorAge} need a parent or guardian's consent.`
            : ""}
        </p>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        <Card
          title="Coming to watch?"
          testId="landing-watch"
          id="landing-watch"
        >
          <p className="text-sm">
            <strong data-testid="landing-people">{people}</strong>{" "}
            {people === 1 ? "person says" : "people say"} they&apos;re coming.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Field label="First name (optional)">
              <input
                data-testid="rsvp-name"
                className={inputCls}
                value={rsvp.name}
                onChange={(x) => setRsvp({ ...rsvp, name: x.target.value })}
              />
            </Field>
            <Field label="How many of you?">
              <input
                data-testid="rsvp-party"
                type="number"
                min={1}
                max={12}
                className={inputCls}
                value={rsvp.party}
                onChange={(x) =>
                  setRsvp({ ...rsvp, party: Number(x.target.value) })
                }
              />
            </Field>
          </div>
          <div className="mt-3">
            <Btn onClick={watch} testId="rsvp-go">
              I&apos;m coming to watch
            </Btn>
          </div>
          <p className="mt-2 text-xs text-[#14202e]/60">
            We keep a first name and a headcount, nothing else. Spectators watch
            free; the live page is on your phone.
          </p>
        </Card>
        <Card title="Share this event">
          <div className="flex flex-wrap items-center gap-5">
            <Qr path={path} label="Event page" />
            <Btn kind="ghost" href={`${rjBase}/${e.id}`}>
              Live page
            </Btn>
          </div>
        </Card>
      </div>
      {sched.length ? (
        <Card title="Schedule" testId="landing-schedule">
          <ul className="text-sm">
            {sched.map(({ heat, time }) => (
              <li
                key={heat.id}
                className="flex justify-between border-b border-[#e7ecf3] py-1"
              >
                <span>{heat.name}</span>
                <span className="font-bold tabular-nums">{time}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card title="Schedule">
          <p className="text-sm text-[#14202e]/75">
            First ride at {e.startTime}. Heats are posted after check-in.
            {` ${e.runs} runs each, ${sportWord("ski")} and ${sportWord("snowboard")} together.`}
          </p>
          {plan.qualifyingHeats + plan.finals > 0 ? (
            <p
              data-testid="landing-estimate"
              className="mt-2 text-sm font-bold"
            >
              Expected schedule (an estimate): starts {plan.start}, about{" "}
              {plan.qualifyingHeats + plan.finals} heats, finishing around{" "}
              {plan.end}.
            </p>
          ) : null}
        </Card>
      )}
      {sponsors.length ? (
        <Card title="Thanks to" testId="landing-sponsors">
          <ul className="space-y-1 text-sm">
            {sponsors.map((s) => (
              <li key={s.id}>
                <strong>{s.name}</strong>{" "}
                {!s.confirmed ? <Chip tone="warn">placeholder</Chip> : null}
                <span className="text-[#14202e]/65"> · {s.line}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {short.length && !done ? (
        <Card title="Help out" testId="landing-help">
          <p className="text-sm">
            Volunteers wanted:{" "}
            {short.map((c) => `${ROLE_LABEL[c.role]} (${c.short})`).join(", ")}.
            Tell the organizer
            {m.contactEmail ? ` at ${m.contactEmail}` : ""} you&apos;re in.
          </p>
        </Card>
      ) : null}
      {done || e.status === "live" ? (
        <Card title="After the event">
          <div className="flex flex-wrap gap-2">
            <Btn href={`${rjBase}/${e.id}`} kind="ghost">
              Results
            </Btn>
            <Btn href={`${rjBase}/${e.id}/feedback`} testId="landing-feedback">
              Tell us how it went
            </Btn>
          </div>
        </Card>
      ) : null}
    </Page>
  );
}
