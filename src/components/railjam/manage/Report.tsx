"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  eventReport,
  money,
  mgmtOf,
  recurringDates,
  repeatEvent,
  reportText,
  type Every,
} from "@/domain/railjam/manage";
import { Btn, Card, Chip, Field, inputCls, Qr, rjBase, Say } from "../kit";
import { newId, useRailJam } from "../store";
import { todayISO, type TabProps } from "./common";

const stars = (n: number) =>
  "★".repeat(Math.round(n)) + "☆".repeat(5 - Math.round(n));

export function ReportTab({ event, run, log }: TabProps) {
  const router = useRouter();
  const { addEvent, events } = useRailJam();
  const [say, setSay] = useState<{ error?: string; ok?: string }>({});
  const [again, setAgain] = useState({ date: "", title: "" });
  const [season, setSeason] = useState({
    first: "",
    every: "two-weeks" as Every,
    count: 4,
  });
  const r = eventReport(event, log, todayISO(), events);
  const cur = mgmtOf(event).fee.currency;
  const fbPath = `${rjBase}/${event.id}/feedback`;
  const series =
    event.series ?? `${event.resortId}-rail-series-${event.season}`;

  const repeatOne = () => {
    const out = repeatEvent(
      event,
      { id: newId(), date: again.date, title: again.title || undefined },
      new Date().toISOString(),
    );
    if (!out.ok) return setSay({ error: out.error });
    const res = addEvent(out.event);
    if (!res.ok) return setSay({ error: res.error });
    router.push(`${rjBase}/${out.event.id}/organize`);
  };

  const makeSeason = () => {
    const dates = recurringDates(season.first, season.every, season.count);
    if (dates.length < 2) return setSay({ error: "Pick the first date." });
    const made = [];
    for (const [i, date] of dates.entries()) {
      const out = repeatEvent(
        event,
        {
          id: newId(),
          date,
          title: `${event.title} #${i + 1}`,
          every: season.every,
          series,
        },
        new Date().toISOString(),
      );
      if (!out.ok) return setSay({ error: `${date}: ${out.error}` });
      made.push(out.event);
    }
    if (!event.series) run((e) => ({ ok: true, event: { ...e, series } }));
    for (const ev of made) {
      const res = addEvent(ev);
      if (!res.ok) return setSay({ error: res.error });
    }
    setSay({
      ok: `${made.length} draft events created in the series. Nothing is listed until you approve each one.`,
    });
  };

  return (
    <div className="space-y-5">
      <Card
        title="Post-event report"
        testId="report"
        aside={
          <div className="flex gap-2 print:hidden">
            <Btn
              small
              testId="report-copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(reportText(event, r));
                  setSay({ ok: "Report copied." });
                } catch {
                  setSay({ error: "Your browser wouldn't copy." });
                }
              }}
            >
              Copy report as text
            </Btn>
            <Btn small kind="ghost" onClick={() => window.print()}>
              Print
            </Btn>
          </div>
        }
      >
        <Say error={say.error} ok={say.ok} />
        {event.status !== "complete" ? (
          <p className="my-2 rounded-lg bg-[#fff1c7] p-2 text-sm">
            The event isn&apos;t finished, so this is the report so far.
          </p>
        ) : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Registered", r.registered],
            ["Came", `${r.attended} (${r.attendanceRate}%)`],
            ["No-shows", r.noShows],
            ["Withdrew", r.withdrawn],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-[#f2f5f9] p-3">
              <p className="text-xs font-bold uppercase">{k}</p>
              <p className="text-2xl font-black">{v}</p>
            </div>
          ))}
        </div>
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase">
              <th>Division</th>
              <th>Registered</th>
              <th>Came</th>
              <th>Limit</th>
            </tr>
          </thead>
          <tbody>
            {r.divisions.map((d) => (
              <tr key={d.label} className="border-t border-[#e7ecf3]">
                <td className="py-1">{d.label}</td>
                <td>{d.registered}</td>
                <td>{d.attended}</td>
                <td>{d.cap ?? "none"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <h3 className="font-extrabold">Entry fees</h3>
            <p>
              Collected {money(r.money.collectedCents, cur)}, refunded{" "}
              {money(r.money.refundedCents, cur)}, net{" "}
              <strong>{money(r.money.netCents, cur)}</strong>
              {r.money.outstandingCents
                ? `, ${money(r.money.outstandingCents, cur)} still outstanding`
                : ""}
              .
            </p>
          </div>
          <div>
            <h3 className="font-extrabold">Sponsors</h3>
            <p>
              {r.sponsors.confirmed.map((s) => s.name).join(", ") ||
                "None confirmed"}{" "}
              ({money(r.sponsors.confirmedCents, cur)})
            </p>
          </div>
          <div>
            <h3 className="font-extrabold">Team</h3>
            <p>
              {r.volunteers.confirmed} volunteers confirmed across{" "}
              {r.volunteers.roles} roles. {r.spectators} spectators said they
              were coming.
              {r.newRiders !== null ? (
                <span data-testid="report-new-riders">
                  {" "}
                  {r.newRiders} of the {r.attended} riders who came were new to
                  the series.
                </span>
              ) : null}
            </p>
          </div>
          <div>
            <h3 className="font-extrabold">Scoring</h3>
            <p>
              {r.scoring.runsScored} runs scored by {r.scoring.judges} judges,{" "}
              {r.scoring.corrections} corrected (all on the record).
            </p>
          </div>
        </div>
        {r.winners.length ? (
          <div className="mt-4 text-sm">
            <h3 className="font-extrabold">Winners</h3>
            <ul>
              {r.winners.map((w) => (
                <li key={w.division}>
                  {w.division}: <strong>{w.name}</strong> ({w.score.toFixed(1)})
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-4 text-sm">
          <h3 className="font-extrabold">Feedback</h3>
          {r.feedback.count ? (
            <>
              <p>
                <span aria-label={`${r.feedback.average} out of 5`}>
                  {stars(r.feedback.average)}
                </span>{" "}
                {r.feedback.average}/5 from {r.feedback.count} ·{" "}
                {r.feedback.wouldReturnPct}% would come again
              </p>
              <ul className="mt-1 list-disc pl-5">
                {r.feedback.liked.slice(0, 4).map((t, i) => (
                  <li key={`l${i}`}>&ldquo;{t}&rdquo;</li>
                ))}
                {r.feedback.better.slice(0, 4).map((t, i) => (
                  <li key={`b${i}`}>
                    <Chip>to improve</Chip> &ldquo;{t}&rdquo;
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>None yet. Share the link below.</p>
          )}
        </div>
        {r.lessons.length ? (
          <div className="mt-4 rounded-lg bg-[#e8f1fb] p-3 text-sm">
            <h3 className="font-extrabold">For next time</h3>
            <ul className="list-disc pl-5">
              {r.lessons.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card title="Ask for feedback" aside={<span />}>
        <div className="flex flex-wrap items-center gap-4">
          <Qr path={fbPath} label="Feedback form" size={120} />
          <p className="max-w-md text-sm">
            Riders, spectators, volunteers and parents can say how it went in
            two minutes. Send the link from Reminders (&ldquo;Thanks, and tell
            us how it went&rdquo;) or show this code at the finish.
          </p>
        </div>
      </Card>

      <Card title="Run it again">
        <p className="mb-3 text-sm">
          Copies the format, divisions, criteria, capacity, fee, waiver wording
          and volunteer needs to a new date. Nobody is registered, the waiver
          and the public listing need your approval again, and sponsors must
          re-confirm.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="New date">
            <input
              type="date"
              data-testid="repeat-date"
              className={inputCls}
              value={again.date}
              onChange={(e) => setAgain({ ...again, date: e.target.value })}
            />
          </Field>
          <Field label="Name (optional)">
            <input
              className={inputCls}
              value={again.title}
              onChange={(e) => setAgain({ ...again, title: e.target.value })}
            />
          </Field>
          <div className="flex items-end">
            <Btn testId="repeat-go" onClick={repeatOne}>
              Create the next event
            </Btn>
          </div>
        </div>
      </Card>

      <Card title="Create the whole season">
        <p className="mb-3 text-sm">
          Makes a run of draft events in one series, so points add up in a
          season championship. The first date must be after this event.
        </p>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="First date">
            <input
              type="date"
              className={inputCls}
              value={season.first}
              onChange={(e) => setSeason({ ...season, first: e.target.value })}
            />
          </Field>
          <Field label="Every">
            <select
              className={inputCls}
              value={season.every}
              onChange={(e) =>
                setSeason({ ...season, every: e.target.value as Every })
              }
            >
              <option value="week">week</option>
              <option value="two-weeks">two weeks</option>
              <option value="month">month</option>
            </select>
          </Field>
          <Field label="How many (2 to 12)">
            <input
              type="number"
              min={2}
              max={12}
              className={inputCls}
              value={season.count}
              onChange={(e) =>
                setSeason({
                  ...season,
                  count: Math.max(2, Math.min(12, Number(e.target.value))),
                })
              }
            />
          </Field>
          <div className="flex items-end gap-2">
            <Btn testId="season-go" onClick={makeSeason}>
              Create
            </Btn>
          </div>
        </div>
        <p className="mt-3 text-sm">
          <Btn small kind="ghost" href={`${rjBase}/season/${series}`}>
            Season table
          </Btn>
        </p>
      </Card>
    </div>
  );
}
