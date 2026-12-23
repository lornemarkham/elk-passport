"use client";

import { useState } from "react";
import { submitFeedback } from "@/domain/railjam/manage";
import type { FeedbackEntry } from "@/domain/railjam/types";
import {
  Btn,
  Card,
  Field,
  inputCls,
  Loading,
  NotFound,
  Page,
  rjBase,
  Say,
} from "./kit";
import { newId, useRailJam } from "./store";

export function Feedback({ eventId }: { eventId: string }) {
  const { ready, eventById, update } = useRailJam();
  const [f, setF] = useState({
    who: "rider" as FeedbackEntry["who"],
    rating: 0,
    wouldReturn: true,
    liked: "",
    better: "",
  });
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  if (!ready)
    return (
      <Page nav="feedback">
        <Loading />
      </Page>
    );
  const e = eventById(eventId);
  if (!e)
    return (
      <Page nav="feedback">
        <NotFound what="event" />
      </Page>
    );
  const open = e.demo || e.status === "live" || e.status === "complete";
  const submit = () => {
    setErr(null);
    const r = update(eventId, (ev, now) =>
      submitFeedback(
        ev,
        {
          who: f.who,
          rating: f.rating as FeedbackEntry["rating"],
          wouldReturn: f.wouldReturn,
          liked: f.liked,
          better: f.better,
        },
        newId(),
        now,
      ),
    );
    if (!r.ok) return setErr(r.error);
    setSent(true);
  };
  return (
    <Page event={e} nav="feedback">
      <h1 className="text-3xl font-black tracking-tight">How was {e.title}?</h1>
      {!open ? (
        <Card>
          <p className="text-sm">
            Feedback opens once the event is under way. Come back on the day.
          </p>
        </Card>
      ) : sent ? (
        <Card title="Thank you" testId="fb-thanks">
          <p className="text-sm">
            The organizer reads every one. See you at the next one.
          </p>
          <div className="mt-3">
            <Btn href={`${rjBase}/${e.id}/event`} kind="ghost">
              Back to the event
            </Btn>
          </div>
        </Card>
      ) : (
        <Card>
          <form
            className="space-y-4"
            onSubmit={(x) => {
              x.preventDefault();
              submit();
            }}
          >
            <Field label="You were a…">
              <select
                data-testid="fb-who"
                className={inputCls}
                value={f.who}
                onChange={(x) =>
                  setF({ ...f, who: x.target.value as FeedbackEntry["who"] })
                }
              >
                <option value="rider">Rider</option>
                <option value="spectator">Spectator</option>
                <option value="volunteer">Volunteer or judge</option>
                <option value="parent">Parent or guardian</option>
              </select>
            </Field>
            <div role="radiogroup" aria-label="Rating" className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={f.rating === n}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  data-testid={`fb-star-${n}`}
                  onClick={() => setF({ ...f, rating: n })}
                  className={`min-h-14 min-w-14 rounded-2xl text-2xl font-black ${f.rating >= n ? "bg-[var(--rj-accent)] text-white" : "bg-[#e7ecf3]"}`}
                >
                  {n}★
                </button>
              ))}
            </div>
            <label className="flex items-center gap-3 text-sm font-bold">
              <input
                type="checkbox"
                data-testid="fb-return"
                className="h-5 w-5"
                checked={f.wouldReturn}
                onChange={(x) => setF({ ...f, wouldReturn: x.target.checked })}
              />
              I&apos;d come again
            </label>
            <Field label="What did you like?">
              <textarea
                className={inputCls}
                maxLength={400}
                value={f.liked}
                onChange={(x) => setF({ ...f, liked: x.target.value })}
              />
            </Field>
            <Field label="What should be better?">
              <textarea
                className={inputCls}
                maxLength={400}
                value={f.better}
                onChange={(x) => setF({ ...f, better: x.target.value })}
              />
            </Field>
            <Say error={err} />
            <Btn type="submit" testId="fb-submit">
              Send feedback
            </Btn>
          </form>
        </Card>
      )}
    </Page>
  );
}
