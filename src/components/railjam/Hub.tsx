"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createFromTemplate } from "@/domain/railjam/operations";
import { discoverable, manage, publicRiderName } from "@/domain/railjam/manage";
import { feeWords, spotsWords } from "./Landing";
import { todayISO } from "./manage/common";
import { seasonTable } from "@/domain/railjam/scoring";
import {
  BRANDS,
  brandOf,
  TEMPLATES,
  templateById,
} from "@/domain/railjam/types";
import {
  Btn,
  Card,
  Chip,
  dateWords,
  Field,
  inputCls,
  Loading,
  Page,
  Qr,
  rjBase,
  Say,
} from "./kit";
import { newId, useRailJam } from "./store";

export function Hub() {
  const { ready, events, templates, addEvent, demoId } = useRailJam();
  const router = useRouter();
  const [f, setF] = useState({
    resort: "silverstar",
    template: "classic",
    title: "",
    date: "",
  });
  const [err, setErr] = useState<string | null>(null);
  if (!ready)
    return (
      <Page nav="hub">
        <Loading what="rail jam hub" />
      </Page>
    );
  const demo = events.find((e) => e.id === demoId);
  const create = () => {
    setErr(null);
    const t = templateById(f.template, templates);
    if (!t) return setErr("Pick a template.");
    const out = createFromTemplate({
      id: newId(),
      resortId: f.resort,
      title: f.title,
      date: f.date,
      template: t,
      now: new Date().toISOString(),
    });
    if (!out.ok) return setErr(out.error);
    const now = new Date().toISOString();
    const mg = manage(out.event, "Organizer", now);
    const r = addEvent(mg.ok ? mg.event : out.event);
    if (!r.ok) return setErr(r.error);
    router.push(`${rjBase}/${out.event.id}/organize`);
  };
  return (
    <Page event={demo ?? null} nav="hub">
      <section
        className="rounded-3xl p-6 text-white sm:p-8"
        style={{ background: "var(--rj-deep)" }}
      >
        <Chip tone="accent">Sesh Wars · Rail Jam pilot</Chip>
        <h1
          data-testid="hub-title"
          className="mt-3 text-3xl font-black tracking-tight sm:text-5xl"
        >
          Run a rail jam from your phone.
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-white/85">
          Registration and check-in, heats and rider order, judges scoring on
          their phones even with no signal, and live standings every spectator
          can open from a QR code. Resort-branded, repeatable, built for the way
          these events are already run.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Btn href={`${rjBase}/${demoId}/organize`} testId="hub-walkthrough">
            Walk through it as a coordinator · 10 min
          </Btn>
          <Btn href={`${rjBase}/${demoId}`} kind="ghost" testId="hub-live">
            See the live event
          </Btn>
          <Btn
            href={`${rjBase}/${demoId}/organize`}
            kind="ghost"
            testId="hub-organize"
          >
            Run it as the organizer
          </Btn>
          <Btn
            href={`${rjBase}/${demoId}/judge`}
            kind="ghost"
            testId="hub-judge"
          >
            Score as a judge
          </Btn>
        </div>
      </section>
      <Card title="A demonstration, clearly labelled" testId="hub-honesty">
        <p className="text-sm">
          Everything on this page is a <strong>demonstration</strong>: the
          riders, judges and sponsors are fictional, the date is a placeholder,
          and no resort has agreed to host, sponsor or endorse it. The colours
          are styling only, with no resort logo. It exists so an organizer can
          see and touch the software before deciding anything.
        </p>
        <p className="mt-2 text-sm">
          <Link
            href={`${rjBase}/about`}
            data-testid="hub-about"
            className="inline-flex min-h-11 items-center font-extrabold underline"
          >
            What this is, and what it isn&apos;t yet →
          </Link>
        </p>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Try it as…" testId="hub-roles">
          <ul className="space-y-3 text-sm">
            <li>
              <Link
                href={`${rjBase}/${demoId}/organize`}
                className="inline-flex min-h-11 items-center font-extrabold underline"
              >
                Organizer
              </Link>
              : check riders in, build heats, set the order, run the day,
              publish results.
            </li>
            <li>
              <Link
                href={`${rjBase}/${demoId}/judge`}
                className="inline-flex min-h-11 items-center font-extrabold underline"
              >
                Judge
              </Link>
              : a mobile scoring sheet with your own criteria, corrections with
              a history, scores that wait safely when there is no signal.
            </li>
            <li>
              <Link
                href={`${rjBase}/${demoId}/register`}
                className="inline-flex min-h-11 items-center font-extrabold underline"
              >
                Rider
              </Link>
              : register in a minute, get a bib, a schedule, a profile, results
              and a share card.
            </li>
            <li>
              <Link
                href={`${rjBase}/${demoId}`}
                className="inline-flex min-h-11 items-center font-extrabold underline"
              >
                Spectator
              </Link>
              : who is riding now, standings, the schedule, highlights and
              sponsors. No app.
            </li>
          </ul>
        </Card>
        <Card title="Spectators scan, nothing to install">
          <div className="flex flex-wrap items-center gap-5">
            <Qr path={`${rjBase}/${demoId}`} label="Live standings" />
            <p className="max-w-[16rem] text-sm text-[#14202e]/75">
              On the demo this opens the same page on the phone you scan with.
              (A phone sees the event stored on its own browser until the shared
              event server is switched on.)
            </p>
          </div>
        </Card>
      </div>
      <Card title="Events" testId="hub-events">
        <ul className="divide-y divide-[#e7ecf3]">
          {events.map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-center gap-3 py-3"
              data-testid="hub-event"
            >
              <span
                className="h-8 w-2 rounded"
                style={{ background: brandOf(e.resortId).accent }}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{e.title}</p>
                <p className="text-xs text-[#14202e]/80">
                  {brandOf(e.resortId).mountain} · {dateWords(e.date)}{" "}
                  {e.demo ? "(demonstration)" : ""}
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 pl-5 sm:w-auto sm:pl-0">
                <Chip
                  tone={
                    e.status === "live"
                      ? "live"
                      : e.resultsPublished
                        ? "ok"
                        : "plain"
                  }
                >
                  {e.status === "live"
                    ? "Live"
                    : e.resultsPublished
                      ? "Official results"
                      : e.status === "setup"
                        ? "Setting up"
                        : e.status === "registration"
                          ? "Registering"
                          : "Finished"}
                </Chip>
                <Btn small kind="ghost" href={`${rjBase}/${e.id}`}>
                  Open
                </Btn>
                <Btn small kind="ghost" href={`${rjBase}/${e.id}/organize`}>
                  Organize
                </Btn>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Events you can find and join" testId="hub-discover">
        <ul className="divide-y divide-[#e7ecf3]">
          {discoverable(events, todayISO()).map((e) => (
            <li
              key={e.id}
              data-testid="hub-discover-item"
              className="flex flex-wrap items-center gap-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{e.title}</p>
                <p className="text-xs text-[#14202e]/80">
                  {brandOf(e.resortId).mountain} · {dateWords(e.date)} ·{" "}
                  {feeWords(e)} · {spotsWords(e, e.divisions[0]!.id)}
                  {e.demo ? " · demonstration" : ""}
                </p>
              </div>
              <Btn small href={`${rjBase}/${e.id}/event`}>
                Event page
              </Btn>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-[#14202e]/80">
          Your events (organize them in the list above). An event shows here
          only after its organizer approves it.
        </p>
      </Card>
      <Card title="Season championship" testId="hub-season">
        <p className="text-sm">
          Events in a series add up to a season table, per division, best three
          results counting.
        </p>
        <div className="mt-3">
          <Btn
            href={`${rjBase}/season/${demo?.series ?? "silverstar-rail-series-2026-27"}`}
            kind="ghost"
            testId="hub-season-link"
          >
            See the demonstration season
          </Btn>
        </div>
      </Card>
      <Card title="Start a new event from a template" testId="hub-new">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Resort">
            <select
              data-testid="new-resort"
              className={inputCls}
              value={f.resort}
              onChange={(e) => setF({ ...f, resort: e.target.value })}
            >
              {BRANDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.mountain} ({b.place})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Format">
            <select
              data-testid="new-template"
              className={inputCls}
              value={f.template}
              onChange={(e) => setF({ ...f, template: e.target.value })}
            >
              {[...TEMPLATES, ...templates].map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Event name">
            <input
              data-testid="new-title"
              className={inputCls}
              value={f.title}
              onChange={(e) => setF({ ...f, title: e.target.value })}
              placeholder="e.g. Spring Rail Jam"
            />
          </Field>
          <Field label="Date">
            <input
              data-testid="new-date"
              type="date"
              className={inputCls}
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
            />
          </Field>
        </div>
        <p className="mt-2 text-sm text-[#14202e]/80">
          {templateById(f.template, templates)?.blurb}
        </p>
        <div className="mt-3">
          <Say error={err} />
        </div>
        <div className="mt-3">
          <Btn testId="new-create" onClick={create}>
            Create the event
          </Btn>
        </div>
        <p className="mt-2 text-xs text-[#14202e]/80">
          Creating an event here keeps it on this device. It is not announced
          anywhere.
        </p>
      </Card>
      <p className="text-center text-xs text-[#14202e]/80">
        <Link href="/snow/sesh-wars/competitions" className="underline">
          Sesh Wars local competitions
        </Link>{" "}
        and Park Wars are unchanged.
      </p>
    </Page>
  );
}

export function Season({ series }: { series: string }) {
  const { ready, events, state } = useRailJam();
  if (!ready)
    return (
      <Page nav="hub">
        <Loading what="season" />
      </Page>
    );
  const inSeries = events
    .filter((e) => e.series === series)
    .map((e) => ({ event: e, log: state.logs[e.id] ?? [] }));
  const first = inSeries[0]?.event;
  const labels = [
    ...new Set(inSeries.flatMap((x) => x.event.divisions.map((d) => d.label))),
  ];
  const published = inSeries.filter((x) => x.event.resultsPublished).length;
  return (
    <Page event={first ?? null} nav="hub">
      <h1 className="text-3xl font-black tracking-tight">
        Season championship
      </h1>
      <p className="text-sm text-[#14202e]/75">
        {first
          ? `${brandOf(first.resortId).mountain} series · ${first.season}`
          : "No such series"}{" "}
        · {published} of {inSeries.length} events official · best three results
        count · 100, 80, 60, 50, 45, 40 points.
      </p>
      {labels.map((l) => {
        const rows = seasonTable(inSeries, l, 3, publicRiderName).slice(0, 10);
        return (
          <Card key={l} title={l} testId="season-table">
            {rows.length === 0 ? (
              <p className="text-sm">No official results yet.</p>
            ) : (
              <ol className="text-sm">
                {rows.map((r, i) => (
                  <li
                    key={r.key}
                    className="flex items-center gap-3 border-b border-[#e7ecf3] py-1.5"
                  >
                    <span className="w-6 font-black tabular-nums">{i + 1}</span>
                    <span className="flex-1 font-bold">{r.name}</span>
                    <span className="text-xs text-[#14202e]/80">
                      {r.events} event{r.events === 1 ? "" : "s"}
                    </span>
                    <span className="font-black tabular-nums">{r.points}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        );
      })}
      <Btn href={rjBase} kind="ghost">
        Back to the hub
      </Btn>
    </Page>
  );
}
