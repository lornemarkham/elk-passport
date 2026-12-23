"use client";

import { useState } from "react";
import { setStatus, type Out } from "@/domain/railjam/operations";
import { addSampleRiders } from "@/domain/railjam/seed";
import { boards, runningHeat } from "@/domain/railjam/scoring";
import type { RailEvent, ScoreEntry } from "@/domain/railjam/types";
import { Btn, rjBase } from "./kit";
import { useRailJam } from "./store";

export type WalkTab = "riders" | "heats" | "results" | "overview";

type Run = (
  f: (e: RailEvent, now: string, log: ScoreEntry[]) => Out,
  ok?: string,
) => boolean;

/** A link that opens beside this one: the judge's sheet, the public page. */
function Beside({
  href,
  children,
  testId,
}: {
  href: string;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      data-testid={testId}
      className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#b9c4d3] bg-white px-4 text-sm font-bold text-[#14202e]"
    >
      {children} ↗
    </a>
  );
}

/**
 * **The coordinator walk-through (M2283).** One path through the sample event,
 * eight steps, each with the one or two taps that do it. Every step runs the
 * real operation the organizer would use; the only stand-ins are labelled
 * ("sample riders", "sample judges"). Shown on the demo event only.
 */
export function Walkthrough({
  event,
  log,
  run,
  go,
}: {
  event: RailEvent;
  log: readonly ScoreEntry[];
  run: Run;
  go: (t: WalkTab) => void;
}) {
  const { resetDemo, setOffline, finishHeat } = useRailJam();
  const [say, setSay] = useState<{ ok?: string; error?: string }>({});
  const riders = event.riders.filter((r) => r.status !== "withdrawn");
  const here = riders.filter((r) => r.status === "checked-in").length;
  const heat = runningHeat(event.heats);
  const qualifying = event.heats.filter((h) => h.round === "qualifying");
  const finals = event.heats.filter((h) => h.round === "final");
  const allRun =
    event.heats.length > 0 && event.heats.every((h) => h.status === "done");
  const ranked = boards(event, log).some((b) => b.rows.length > 0);
  const base = `${rjBase}/${event.id}`;
  const steps: {
    id: string;
    title: string;
    done: boolean;
    body: React.ReactNode;
  }[] = [
    {
      id: "create",
      title: "Create the event",
      done: true,
      body: (
        <>
          <p>
            The sample event is already made from the “classic heats and a
            final” template: divisions, judging panel, waiver and fee. A real
            event starts from <strong>Start a new event</strong> on the Rail Jam
            page.
          </p>
          <div className="flex flex-wrap gap-2">
            <Btn
              small
              kind="ghost"
              testId="walk-reset"
              onClick={() => {
                setOffline(false);
                resetDemo("start");
                setSay({
                  ok: "Sample event reset: set up, nobody registered.",
                });
              }}
            >
              Reset the sample event
            </Btn>
            <Btn small kind="ghost" href={rjBase}>
              Start a new event
            </Btn>
          </div>
        </>
      ),
    },
    {
      id: "open",
      title: "Open registration",
      done: event.status !== "setup",
      body: (
        <>
          <p>Until it is open, the sign-up form turns riders away.</p>
          <Btn
            small
            testId="walk-open"
            onClick={() =>
              run(
                (e, n) => setStatus(e, "registration", n),
                "Registration is open.",
              )
            }
          >
            Open registration
          </Btn>
        </>
      ),
    },
    {
      id: "register",
      title: `Register riders (${riders.length})`,
      done: riders.length >= 2,
      body: (
        <>
          <p>
            Sign one rider up yourself on the form riders see, then fill the
            field with eight fictional sample riders.
          </p>
          <div className="flex flex-wrap gap-2">
            <Beside href={`${base}/register`} testId="walk-register-form">
              Rider sign-up form
            </Beside>
            <Btn
              small
              testId="walk-sample-riders"
              onClick={() =>
                run(
                  (e) => addSampleRiders(e, Date.now()),
                  "Eight fictional sample riders registered and paid.",
                )
              }
            >
              Add 8 sample riders
            </Btn>
          </div>
        </>
      ),
    },
    {
      id: "checkin",
      title: `Check riders in (${here} of ${riders.length})`,
      done: here >= 2,
      body: (
        <>
          <p>
            At the desk: find a rider, tap Check in. Anyone with an unsigned
            waiver or unpaid fee is held back until you let them through.
          </p>
          <Btn small testId="walk-go-riders" onClick={() => go("riders")}>
            Go to Riders &amp; check-in
          </Btn>
        </>
      ),
    },
    {
      id: "heats",
      title: "Build heats and the run order",
      done: event.heats.length > 0,
      body: (
        <>
          <p>
            Heats are built from who checked in. Move a rider up or down, or to
            another heat, until you start.
          </p>
          <Btn small testId="walk-go-heats" onClick={() => go("heats")}>
            Go to Heats &amp; order
          </Btn>
        </>
      ),
    },
    {
      id: "judge",
      title: "Go live and judge",
      done:
        event.status === "live" || event.status === "complete"
          ? qualifying.length > 0 &&
            qualifying.every((h) => h.status === "done") &&
            (event.finalCut <= 0 || finals.length > 0) &&
            allRun
          : false,
      body: (
        <>
          <p>
            Go live, start a heat, then open a judge&apos;s sheet in a second
            tab (or on a second phone in the same browser) and score the rider
            on the feature. The sample judges score the rest. When qualifying is
            done, set the final and run it the same way.
          </p>
          <div className="flex flex-wrap gap-2">
            {event.status === "registration" ? (
              <Btn
                small
                testId="walk-go-live"
                onClick={() =>
                  run((e, n) => setStatus(e, "live", n), "The event is live.")
                }
              >
                Go live
              </Btn>
            ) : null}
            <Beside href={`${base}/judge`} testId="walk-judge">
              Judge&apos;s sheet
            </Beside>
            {heat ? (
              <Btn
                small
                kind="ghost"
                testId="walk-finish-heat"
                onClick={() => {
                  const r = finishHeat(event.id);
                  setSay(
                    r.ok
                      ? { ok: `Sample judges finished ${heat.name}.` }
                      : { error: r.error },
                  );
                }}
              >
                Sample judges finish this heat
              </Btn>
            ) : null}
            <Btn small kind="ghost" onClick={() => go("heats")}>
              Go to Heats &amp; order
            </Btn>
          </div>
        </>
      ),
    },
    {
      id: "board",
      title: "Watch the live leaderboard",
      done: ranked,
      body: (
        <>
          <p>
            The page spectators open from the QR code: who is on the feature,
            standings marked provisional until you publish.
          </p>
          <Beside href={base} testId="walk-live">
            Live leaderboard
          </Beside>
        </>
      ),
    },
    {
      id: "publish",
      title: "Publish and export the results",
      done: event.resultsPublished,
      body: (
        <>
          <p>
            Publish with your name; the leaderboard turns official. Download a
            CSV or print the results sheet.
          </p>
          <Btn small testId="walk-go-results" onClick={() => go("results")}>
            Go to Results
          </Btn>
        </>
      ),
    },
  ];
  const next = steps.findIndex((s) => !s.done);
  // a step the coordinator opened stays open until the walk moves on
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState(next);
  if (seen !== next) {
    setSeen(next);
    setOpen(null);
  }
  const shown = open ?? steps[next === -1 ? steps.length - 1 : next]!.id;
  return (
    <section
      data-testid="walkthrough"
      className="rounded-2xl border-2 bg-white p-4 shadow-sm"
      style={{ borderColor: "var(--rj-accent)" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-extrabold tracking-tight">
          Coordinator walk-through
        </h2>
        <span className="text-sm font-bold text-[#14202e]/80">
          {next === -1
            ? "All eight steps done"
            : `Step ${next + 1} of ${steps.length}`}
        </span>
      </div>
      <p className="mt-1 text-sm text-[#14202e]/80">
        The whole day on the sample event, about ten minutes. Fictional riders
        and judges; nothing leaves this device.{" "}
        <a className="font-semibold underline" href={`${rjBase}/about`}>
          What this is and isn&apos;t yet
        </a>
      </p>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => {
          const isOpen = s.id === shown;
          return (
            <li
              key={s.id}
              data-testid={`walk-step-${s.id}`}
              data-done={s.done ? "1" : "0"}
              className={`rounded-xl border ${isOpen ? "border-[#14202e]/40 bg-[#f4f7fb]" : "border-[#e7ecf3]"}`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(s.id)}
                className="flex min-h-11 w-full items-center gap-3 px-3 text-left"
              >
                <span
                  aria-hidden
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-black ${s.done ? "bg-[#1b6b3a] text-white" : i === next ? "text-white" : "bg-[#e7ecf3]"}`}
                  style={
                    !s.done && i === next
                      ? { background: "var(--rj-accent)" }
                      : undefined
                  }
                >
                  {s.done ? "✓" : i + 1}
                </span>
                <span className="font-bold">{s.title}</span>
                {i === next ? (
                  <span className="ml-auto text-xs font-extrabold tracking-wide uppercase">
                    Next
                  </span>
                ) : null}
              </button>
              {isOpen ? (
                <div className="space-y-2 px-3 pb-3 text-sm">{s.body}</div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {say.ok || say.error ? (
        <p
          role={say.error ? "alert" : "status"}
          className={`mt-2 text-sm font-semibold ${say.error ? "text-[#b3261e]" : "text-[#17532e]"}`}
        >
          {say.error ?? say.ok}
        </p>
      ) : null}
    </section>
  );
}
