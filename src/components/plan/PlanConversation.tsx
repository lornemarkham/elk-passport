"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { PlanAnswer, PlanStopView } from "@/lib/converse/plan/answer";
import type { PlanRequest } from "@/lib/converse/plan/request";
import type { Theme } from "@/lib/converse/plan/scopes";
import {
  EMPTY_PLAN,
  PLAN_STORE,
  decodePlan,
  encodePlan,
  planHref,
  type Plan,
} from "@/domain/silverstar/plan";
import { DAY_CHANGED } from "@/components/silverstar/front/StopActions";

/**
 * **Say the day you want; get a real one back** (M1983) — the shared face of
 * `/api/plan`, for any experience: a mountain page, a town, Christmas, Date
 * Night. Not a chatbot (doctrine §3): a sentence goes in, and what comes back
 * is the day itself — what was understood, timed stops that are Atlas records,
 * the honest money and the gaps — with taps to change it and a box to say
 * what to change. Every refinement keeps the rest of the day.
 *
 * - **+ My day** adds one stop; **Add the whole day** adds them all. On a
 *   mountain with a village guide that is the guide's own day (`PLAN_STORE`,
 *   kept on the date the plan is for); elsewhere it opens Build a Day (`/go`)
 *   with the stops and the date.
 * - **Swap** shows the next Atlas candidate for that part of the day, in
 *   place. **Not this** tells the planner, which leaves it out from then on.
 * - The conversation lives in this tab (`sessionStorage`), so changing the
 *   page's date or category keeps it.
 */
export interface PlanConversationProps {
  /** A scope id: a mountain (`silverstar`) or a Discovery town (`vernon`). */
  readonly at: string;
  readonly name: string;
  readonly theme?: Theme;
  /** The day the page is showing (`YYYY-MM-DD`). */
  readonly date: string;
  /** Where "My day" lives: the village guide's day, or Build a Day. */
  readonly myDay: "village" | "builder";
  /** A sentence to answer straight away (from the page's ask box). */
  readonly ask?: { readonly said: string; readonly n: number };
  /** Told when the words name a different day, so the page can follow. */
  readonly onDate?: (date: string) => void;
  readonly onClose?: () => void;
}

interface Meter {
  readonly by: "model" | "words";
  readonly model: string | null;
  readonly via?: string | null;
  readonly paused?: string;
  readonly modelCalls: number;
  readonly costUsd: number;
  readonly totalMs: number;
}

interface Saved {
  readonly history: readonly string[];
  readonly request: PlanRequest;
  readonly answer: PlanAnswer;
  readonly meter?: Meter;
}

const storeKey = (at: string) => `plan-conversation:${at}`;

function readSaved(at: string): Saved | undefined {
  try {
    const raw = sessionStorage.getItem(storeKey(at));
    return raw ? (JSON.parse(raw) as Saved) : undefined;
  } catch {
    return undefined;
  }
}

function readDay(): Plan {
  try {
    return decodePlan(localStorage.getItem(PLAN_STORE));
  } catch {
    return EMPTY_PLAN;
  }
}

function writeDay(p: Plan) {
  try {
    localStorage.setItem(PLAN_STORE, encodePlan(p));
  } catch {
    /* private mode: the link still carries the day */
  }
  window.dispatchEvent(new Event(DAY_CHANGED));
}

const minutesOf = (clock: string): number => {
  const m = /^(\d{1,2}):(\d{2})\s*([ap])/.exec(clock);
  if (!m) return 15 * 60;
  const h = (Number(m[1]) % 12) + (m[3] === "p" ? 12 : 0);
  return h * 60 + Number(m[2]);
};

export function PlanConversation({
  at,
  name,
  theme,
  date,
  myDay,
  ask,
  onDate,
  onClose,
}: PlanConversationProps) {
  const [saved, setSaved] = useState<Saved | undefined>(undefined);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const lastAsk = useRef<number>(-1);
  const pageDate = useRef(date);
  useEffect(() => {
    pageDate.current = date;
  }, [date]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the conversation is in this tab's sessionStorage, which the server cannot read
    setSaved(readSaved(at));
  }, [at]);

  const keep = useCallback(
    (next: Saved) => {
      setSaved(next);
      try {
        sessionStorage.setItem(storeKey(at), JSON.stringify(next));
      } catch {
        /* nothing to keep it in: it still works for this view */
      }
    },
    [at],
  );

  const send = useCallback(
    async (body: { said?: string; exclude?: string }, base?: Saved) => {
      const prior = base ?? readSaved(at);
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/plan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ...body,
            at,
            ...(theme ? { theme } : {}),
            date: pageDate.current,
            history: prior?.history ?? [],
            prior: prior?.request ?? {},
          }),
        });
        if (res.status === 429) {
          setError("That's a lot of plans in a minute — give it a moment.");
          return;
        }
        if (!res.ok) {
          const j = (await res.json().catch(() => null)) as {
            message?: string;
          } | null;
          setError(j?.message ?? "Couldn't plan that just now. Try again?");
          return;
        }
        const { answer, meter } = (await res.json()) as {
          answer: PlanAnswer;
          meter: Meter;
        };
        keep({
          history: [
            ...(prior?.history ?? []),
            ...(body.said ? [body.said] : []),
          ].slice(-6),
          request: answer.request,
          answer,
          meter,
        });
        if (answer.dateFromWords && answer.date !== pageDate.current)
          onDate?.(answer.date);
      } catch {
        setError(
          "Couldn't reach Go Have a Day. Check your connection and try again.",
        );
      } finally {
        setBusy(false);
      }
    },
    [at, theme, keep, onDate],
  );

  // A sentence handed in by the page's own ask box starts a new conversation.
  useEffect(() => {
    if (!ask || ask.n === lastAsk.current) return;
    lastAsk.current = ask.n;
    try {
      sessionStorage.removeItem(storeKey(at));
    } catch {
      /* fine */
    }
    void send(
      { said: ask.said },
      { history: [], request: {}, answer: undefined as never },
    );
  }, [ask, at, send]);

  // The page's date is the day being planned: choosing another day on the page
  // re-plans the same request for it, the words' own date set aside (M1983).
  const shownDate = useRef(date);
  useEffect(() => {
    if (shownDate.current === date) return;
    shownDate.current = date;
    const s = readSaved(at);
    if (!s?.answer || s.answer.date === date) return;
    const rest = { ...s.request };
    delete (rest as { date?: string }).date;
    delete (rest as { dateSaid?: string }).dateSaid;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a date chosen on the page is an outside event; the re-plan is a request to the server
    void send({}, { ...s, request: rest });
  }, [date, at, send]);

  const answer = saved?.answer;

  const swap = (stop: PlanStopView) => {
    if (!saved || !answer) return;
    const nextId = stop.alternatives[0];
    if (!nextId) return;
    const stops = answer.stops.map((s) =>
      s.slot === stop.slot && s.id === stop.id
        ? {
            ...s,
            id: nextId,
            why: undefined,
            cost: { kind: "unknown" as const },
            reasons: [answer.cards[nextId]?.when ?? ""].filter(Boolean),
            alternatives: [...s.alternatives.slice(1), s.id],
          }
        : s,
    );
    keep({ ...saved, answer: { ...answer, stops } });
  };

  const addOne = (id: string) => {
    if (!answer) return;
    if (myDay === "village") {
      const p = readDay();
      const day =
        p.items.length && p.date !== answer.date ? { ...EMPTY_PLAN } : p;
      if (day.items.some((i) => i.id === id)) return;
      const next: Plan = {
        date: answer.date,
        arriveMin: day.items.length
          ? day.arriveMin
          : minutesOf(answer.stops[0]?.at ?? "3:00 p.m."),
        items: [...day.items, { id }].slice(0, 12),
      };
      writeDay(next);
      toast.success(
        `${answer.cards[id]?.title ?? "That"} is in your day for ${answer.dateLabel.split(",").slice(0, 2).join(",")}.`,
        p.items.length && p.date !== answer.date
          ? {
              description:
                "Your day was for another date, so this one starts fresh.",
            }
          : undefined,
      );
    } else {
      setPicked((xs) => (xs.includes(id) ? xs : [...xs, id].slice(0, 5)));
      toast.success(`${answer.cards[id]?.title ?? "That"} is in your day.`);
    }
  };

  const builderHref = (ids: readonly string[]) => {
    const q = new URLSearchParams({
      with: ids.slice(0, 5).join(","),
      on: answer?.date ?? date,
      at,
    });
    return `/go?${q.toString()}`;
  };

  const addAll = () => {
    if (!answer) return;
    const ids = answer.stops.map((s) => s.id);
    if (myDay === "village") {
      const previous = readDay();
      const next: Plan = {
        date: answer.date,
        arriveMin: minutesOf(answer.stops[0]?.at ?? "10:00 a.m."),
        items: ids.map((id) => ({ id })),
      };
      writeDay(next);
      toast.success(
        `Your ${name} day for ${answer.dateLabel.split(",")[0]} is set: ${ids.length} stops.`,
        {
          action: {
            label: "Open it",
            onClick: () => (window.location.href = planHref(next)),
          },
          ...(previous.items.length
            ? { cancel: { label: "Undo", onClick: () => writeDay(previous) } }
            : {}),
        },
      );
    } else {
      window.location.href = builderHref(ids);
    }
  };

  const submit = (s: string) => {
    const said = s.trim();
    if (!said || busy) return;
    setText("");
    void send({ said });
  };

  return (
    <section
      aria-label={`Plan your day at ${name}`}
      className="space-y-4 rounded-3xl bg-white p-4 text-[#1b1712] shadow-[0_20px_50px_-20px_rgba(27,23,18,0.35)] ring-1 ring-black/[0.07] sm:p-6"
      data-testid="plan-conversation"
      data-by={saved?.meter?.by}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent,#b4372f)] uppercase">
            Your day, planned
          </p>
          {answer ? (
            <p
              className="mt-1 text-lg leading-snug font-bold sm:text-xl"
              aria-live="polite"
              data-testid="plan-summary"
            >
              {answer.summary}
            </p>
          ) : (
            <p className="mt-1 text-lg font-bold" aria-live="polite">
              {busy
                ? `Reading that and checking ${name}…`
                : "Tell me who's coming, when, and what you're into."}
            </p>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 shrink-0 rounded-full px-3 text-sm font-bold ring-1 ring-black/15 hover:ring-black/40"
            data-testid="plan-close"
          >
            Close
          </button>
        )}
      </div>

      {busy && answer && (
        <p
          className="text-sm text-[#1b1712]/70"
          role="status"
          data-testid="plan-busy"
        >
          Changing the day…
        </p>
      )}
      {error && (
        <p
          className="rounded-xl bg-[#fff1ee] p-3 text-sm font-semibold text-[#8a2a1d]"
          role="alert"
          data-testid="plan-error"
        >
          {error}
        </p>
      )}

      {answer && (
        <>
          <div>
            <p className="text-[11px] font-black tracking-wide text-[#1b1712]/55 uppercase">
              What I heard
            </p>
            <ul
              className="mt-1 flex flex-wrap gap-1.5"
              data-testid="plan-heard"
            >
              {answer.heard.map((h) => (
                <li
                  key={h}
                  className="rounded-full bg-[#f4efe7] px-3 py-1 text-sm font-semibold"
                >
                  {h}
                </li>
              ))}
            </ul>
          </div>

          <ol className="space-y-3" data-testid="plan-stops">
            {[
              ...answer.own.map((o) => ({
                kind: "own" as const,
                at: o.from,
                o,
              })),
              ...answer.stops.map((s) => ({
                kind: "stop" as const,
                at: s.at,
                s,
              })),
            ]
              .sort((a, b) => minutesOf(a.at) - minutesOf(b.at))
              .map((row) =>
                row.kind === "own" ? (
                  <li
                    key={`own-${row.o.from}`}
                    className="rounded-2xl border border-dashed border-black/20 p-3 text-sm"
                    data-testid="plan-own"
                  >
                    <strong>{row.o.from}</strong> · {row.o.label}, until{" "}
                    {row.o.to} — your time, no stop planned.
                  </li>
                ) : (
                  <StopRow
                    key={`${row.s.slot}-${row.s.id}`}
                    stop={row.s}
                    answer={answer}
                    onAdd={() => addOne(row.s.id)}
                    onSwap={() => swap(row.s)}
                    onRefuse={() => void send({ exclude: row.s.id })}
                    added={picked.includes(row.s.id)}
                    busy={busy}
                  />
                ),
              )}
          </ol>

          {answer.stops.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={addAll}
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--mt-accent,#b4372f)] px-5 text-sm font-black text-[var(--mt-on-accent,#fff)]"
                data-testid="plan-add-all"
              >
                Add the whole day to My day
              </button>
              {myDay === "builder" && picked.length > 0 && (
                <Link
                  href={builderHref(picked)}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ring-1 ring-black/20"
                  data-testid="plan-open-picked"
                >
                  Open my {picked.length} in Build a Day
                </Link>
              )}
            </div>
          )}

          {answer.comparison && (
            <section
              className="grid gap-3 sm:grid-cols-2"
              aria-label="Stay or drive"
              data-testid="plan-comparison"
            >
              {answer.comparison.options.map((o) => (
                <div
                  key={o.label}
                  className="rounded-2xl bg-white p-4 ring-1 ring-black/10"
                >
                  <h3 className="font-black">{o.label}</h3>
                  <ul className="mt-2 space-y-1 text-sm text-[#1b1712]/80">
                    {o.points.map((pt) => (
                      <li key={pt}>• {pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {answer.comparison.lodging.length > 0 && (
                <p className="text-sm sm:col-span-2">
                  Atlas records:{" "}
                  {answer.comparison.lodging.map((l, i) => (
                    <span key={l.id}>
                      {i > 0 && ", "}
                      <Link href={l.href} className="font-semibold underline">
                        {l.title}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </section>
          )}

          {answer.notes.length > 0 && (
            <ul
              className="space-y-1 text-sm text-[#1b1712]/75"
              data-testid="plan-notes"
            >
              {answer.notes.map((n) => (
                <li key={n}>• {n}</li>
              ))}
            </ul>
          )}
        </>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(text);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label htmlFor={`plan-say-${at}`} className="sr-only">
          {answer ? "Change the plan" : "Describe your day"}
        </label>
        <input
          id={`plan-say-${at}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={600}
          autoComplete="off"
          enterKeyHint="send"
          placeholder={
            answer
              ? "Change it: “cheaper”, “we'd rather be indoors”, “start at 11”"
              : "“Family of four, kids 6 and 10, nobody skis, $200 on Saturday”"
          }
          className="min-h-12 min-w-0 flex-1 rounded-full border border-black/15 bg-white px-5 text-base"
          data-testid="plan-input"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="min-h-12 rounded-full bg-[#1b1712] px-6 font-black text-white disabled:opacity-50"
          data-testid="plan-send"
        >
          {answer ? "Change it" : "Plan it"}
        </button>
      </form>
      {answer && (
        <ul className="flex flex-wrap gap-2" data-testid="plan-next">
          {answer.next.map((n) => (
            <li key={n}>
              <button
                type="button"
                disabled={busy}
                onClick={() => submit(n)}
                className="inline-flex min-h-10 items-center rounded-full bg-white px-3.5 text-sm font-semibold ring-1 ring-black/12 hover:ring-black/35 disabled:opacity-50"
              >
                {n}
              </button>
            </li>
          ))}
        </ul>
      )}
      {saved?.meter && (
        <p className="text-xs text-[#1b1712]/55" data-testid="plan-meter">
          {saved.meter.by === "model"
            ? `Understood with AI (${saved.meter.model}${saved.meter.via === "gateway" ? ", via Vercel AI Gateway" : ""}); every place is an Atlas record.`
            : saved.meter.paused
              ? "AI is paused for today; read by rules. Every place is an Atlas record."
              : saved.meter.model
                ? "Read by rules this time (the AI didn't answer); every place is an Atlas record."
                : "Read by rules — AI isn't switched on here yet. Every place is an Atlas record."}
        </p>
      )}
    </section>
  );
}

function StopRow({
  stop,
  answer,
  onAdd,
  onSwap,
  onRefuse,
  added,
  busy,
}: {
  readonly stop: PlanStopView;
  readonly answer: PlanAnswer;
  readonly onAdd: () => void;
  readonly onSwap: () => void;
  readonly onRefuse: () => void;
  readonly added: boolean;
  readonly busy: boolean;
}) {
  const card = answer.cards[stop.id];
  if (!card) return null;
  const cost =
    stop.cost.kind === "free"
      ? "Free"
      : stop.cost.kind === "stated"
        ? `$${stop.cost.total} for ${stop.cost.people} (listed)`
        : card.price
          ? `Listed: ${card.price.slice(0, 60)}`
          : "No price listed";
  return (
    <li
      className="grid grid-cols-[auto_1fr] gap-3 rounded-2xl bg-[#fbf8f3] p-3 ring-1 ring-black/[0.06] sm:grid-cols-[auto_120px_1fr]"
      data-testid="plan-stop"
      data-slot={stop.slot}
      data-id={stop.id}
    >
      <div className="w-16 text-right">
        <p className="text-sm font-black">
          {stop.basis === "estimate" ? "≈ " : ""}
          {stop.at}
        </p>
        <p className="text-[11px] font-bold text-[#1b1712]/55 uppercase">
          {stop.label}
        </p>
      </div>
      <div className="relative hidden aspect-[4/3] overflow-hidden rounded-xl bg-[#efe6d8] sm:block">
        {card.picture && (
          <Image
            src={card.picture.src}
            alt={card.picture.alt}
            fill
            sizes="120px"
            className="object-cover"
          />
        )}
      </div>
      <div className="col-start-2 min-w-0 sm:col-start-3">
        <Link
          href={card.href}
          className="text-base font-extrabold hover:underline"
        >
          {card.title}
        </Link>
        <p className="text-sm text-[#1b1712]/70">
          {card.subtype ?? card.kind} · {card.when}
          {card.hours ? ` · “${card.hours.slice(0, 60)}”` : ""}
        </p>
        <p className="mt-1 text-sm">{stop.why ?? stop.reasons.join(" · ")}</p>
        <p className="mt-1 text-xs font-semibold text-[#1b1712]/65">
          {cost}
          {stop.travelMin > 0
            ? ` · ${stop.travelBy === "walk" ? "walk" : "drive"} ≈ ${stop.travelMin} min`
            : ""}
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-10 items-center rounded-full bg-white px-3 text-[13px] font-bold ring-1 ring-black/15 hover:ring-black/40"
            data-testid="plan-add"
          >
            {added ? "✓ In my day" : "+ My day"}
          </button>
          {stop.alternatives.length > 0 && (
            <button
              type="button"
              onClick={onSwap}
              className="inline-flex min-h-10 items-center rounded-full bg-white px-3 text-[13px] font-bold ring-1 ring-black/15 hover:ring-black/40"
              data-testid="plan-swap"
              title={`Instead: ${answer.cards[stop.alternatives[0]!]?.title ?? ""}`}
            >
              Swap
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={onRefuse}
            className="inline-flex min-h-10 items-center rounded-full bg-white px-3 text-[13px] font-bold ring-1 ring-black/15 hover:ring-black/40 disabled:opacity-50"
            data-testid="plan-refuse"
          >
            Not this
          </button>
          {card.directions && (
            <a
              href={card.directions}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center rounded-full bg-white px-3 text-[13px] font-bold ring-1 ring-black/15 hover:ring-black/40"
            >
              Directions
            </a>
          )}
        </div>
      </div>
    </li>
  );
}
