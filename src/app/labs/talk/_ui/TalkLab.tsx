"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Action } from "@/lib/converse/actions";
import type { ConverseView, Suggestion } from "@/lib/converse/respond";
import { EMPTY, type ConverseState } from "@/lib/converse/session";
import { profileChips } from "@/lib/converse/profile";
import { useSpeech, useVoice, type VoiceHeard } from "@/lib/converse/useVoice";
import { useLocation } from "@/lib/location/useLocation";
import { useIdeas } from "@/lib/pocket/useIdeas";
import { StopsMap } from "@/components/adventures/journey/StopsMap";
import {
  CardRail,
  CompareSheet,
  FocusSheet,
  PlanPanel,
  Picture,
} from "./parts";

/**
 * **Passport Lab: say it, see it, save it, build the evening.**
 *
 * One conversation, three ways in — typing, speaking, tapping — and one
 * engine behind them (`/api/labs/converse`, `lib/converse`). The page holds
 * the session in this tab; the server holds nothing.
 */
const KEY = "gh.talk.session.v1";
const SPEAK_KEY = "gh.talk.speak";
/** The corpus warm-up has been sent for this page load (once is the point). */
let warmed = false;

interface Meter {
  readonly by: "words" | "model" | "tap";
  readonly model: string | null;
  readonly modelCalls?: number;
  readonly tokensIn?: number;
  readonly tokensOut?: number;
  /** Replies the output cap cut short this turn (none of them were used). */
  readonly modelCut?: number;
  readonly childAge?: number;
  readonly atlasMs: number;
  readonly modelMs: number;
  readonly totalMs: number;
  readonly costUsd: number;
  readonly poolSize: number;
}

interface TurnMeter extends Meter {
  readonly roundTripMs: number;
  readonly heardVia: "typed" | "browser" | "server" | "tap";
  readonly transcribeMs?: number;
  readonly transcribeCostUsd?: number | null;
  readonly confidence?: number;
}

const STARTERS: readonly Suggestion[] = [
  { label: "Cozy hot chocolate", say: "Find somewhere cozy for hot chocolate" },
  {
    label: "3 hours, 2 kids, Christmassy",
    say: "We have three hours tonight, two kids, and don't want to spend much. Find something Christmassy.",
  },
  {
    label: "A night for two",
    say: "Plan a night for the two of us with dinner and another activity, from 5pm until 10pm",
  },
  {
    label: "I'm at SilverStar",
    say: "I'm at SilverStar. What's interesting within walking distance?",
  },
  { label: "Surprise me", say: "Surprise me" },
];

export function TalkLab({
  signedIn,
  atlas,
}: {
  signedIn: boolean;
  atlas: boolean;
}) {
  const [state, setState] = useState<ConverseState>(EMPTY);
  const [view, setView] = useState<ConverseView | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // A turn still out after a moment says so: a first read for a new child's
  // age is Atlas's whole corpus, several seconds, and a still screen reads as broken.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const t = window.setTimeout(() => setSlow(true), 1500);
    return () => window.clearTimeout(t);
  }, [busy]);
  const [meter, setMeter] = useState<TurnMeter | null>(null);
  const [sessionCost, setSessionCost] = useState(0);
  const [speakOn, setSpeakOn] = useState(true);
  const [showMap, setShowMap] = useState(false);
  const [said, setSaid] = useState<string[]>([]);
  const pendingVoice = useRef<VoiceHeard | null>(null);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const location = useLocation();
  const ideas = useIdeas(signedIn);
  const speech = useSpeech();
  const top = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  // Opening the page starts Atlas reading its corpus (10–18 s cold, M1228),
  // so the first thing said joins a read already under way. Nothing is shown
  // or kept for it; a failure is the first turn's to report, honestly.
  useEffect(() => {
    if (!atlas || warmed) return;
    warmed = true;
    void fetch("/api/labs/converse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: {}, warm: true }),
      keepalive: true,
    }).catch(() => {});
  }, [atlas]);

  // The session survives a reload of this tab, and nothing else.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as {
          state: ConverseState;
          view: ConverseView | null;
          said: string[];
        };
        /* eslint-disable react-hooks/set-state-in-effect -- read once from this tab, after hydration */
        setState(saved.state);
        setView(saved.view);
        setSaid(saved.said ?? []);
      }
      setSpeakOn(window.localStorage.getItem(SPEAK_KEY) !== "off");
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch {
      // Private mode: the session lasts as long as the page.
    }
  }, []);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify({ state, view, said }));
    } catch {
      // Full or private storage.
    }
  }, [state, view, said]);

  // Where they are: the one remembered place (ADR 020), unless they share more.
  const townId = location.townId;
  const withPlace = useCallback(
    (s: ConverseState): ConverseState =>
      s.townId || !townId ? s : { ...s, townId },
    [townId],
  );

  const run = useCallback(
    async (
      body: { said: string } | { action: Action } | { refresh: true },
      heardVia: TurnMeter["heardVia"],
      voice?: VoiceHeard,
    ) => {
      setBusy(true);
      setSlow(false);
      setProblem(null);
      const sent = performance.now();
      try {
        const res = await fetch("/api/labs/converse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state: withPlace(stateRef.current), ...body }),
        });
        if (res.status === 429)
          throw new Error("Easy — give it a few seconds and try again.");
        if (res.status === 503)
          throw new Error(
            "Atlas isn't answering right now, so there's nothing real to show. Try again in a minute.",
          );
        if (!res.ok) throw new Error("That didn't go through. Try again.");
        const out = (await res.json()) as {
          state: ConverseState;
          view: ConverseView;
          held?: boolean;
          meter: Meter;
        };
        const before = new Set(stateRef.current.saved);
        setState(out.state);
        setView(out.view);
        const roundTripMs = Math.round(performance.now() - sent);
        setMeter({
          ...out.meter,
          roundTripMs,
          heardVia,
          ...(voice ? { transcribeMs: voice.ms } : {}),
          ...(voice?.costUsd !== undefined
            ? { transcribeCostUsd: voice.costUsd }
            : {}),
          ...(voice?.confidence !== undefined
            ? { confidence: voice.confidence }
            : {}),
        });
        setSessionCost((c) => c + out.meter.costUsd + (voice?.costUsd ?? 0));
        // Hesitation or an unfinished thought: nothing was kept, so the words stay in the box.
        if (out.held && "said" in body) setDraft(body.said);
        else if ("said" in body) setSaid((s) => [...s, body.said].slice(-12));
        // A signed-in person's saves land in My Stuff too — the Pocket's boards.
        if (signedIn)
          for (const id of out.state.saved)
            if (!before.has(id)) void ideas.save(id).catch(() => {});
        if (
          speakOn &&
          (voice || heardVia === "browser" || heardVia === "server")
        )
          speech.say(out.view.reply);
        top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (e) {
        setProblem(e instanceof Error ? e.message : "That didn't go through.");
      } finally {
        setBusy(false);
      }
    },
    [withPlace, signedIn, ideas, speakOn, speech],
  );

  const send = useCallback(
    (action: Action) => void run({ action }, "tap"),
    [run],
  );
  const submit = useCallback(
    (text: string, voice?: VoiceHeard) => {
      const t = text.trim();
      if (!t || busy) return;
      speech.stop();
      setDraft("");
      pendingVoice.current = null;
      void run({ said: t }, voice ? voice.via : "typed", voice);
    },
    [run, busy, speech],
  );

  // **Heard, then yours to send.** Done sends what was said; Stop leaves it
  // in the box to edit. Nothing is ever sent because of a pause.
  const onHeard = useCallback(
    (heard: VoiceHeard) => {
      setDraft(heard.text);
      pendingVoice.current = heard;
      if (heard.send) submit(heard.text, heard);
    },
    [submit],
  );
  const voice = useVoice(onHeard);

  const mic = () => {
    // Talking over a reply is how people interrupt: it stops at once.
    speech.stop();
    speech.unlock();
    voice.start();
  };

  const toggleSpeak = () => {
    const next = !speakOn;
    setSpeakOn(next);
    if (!next) speech.stop();
    try {
      window.localStorage.setItem(SPEAK_KEY, next ? "on" : "off");
    } catch {
      // Remembered for this page only.
    }
  };

  const shareLocation = () => {
    if (!navigator.geolocation) {
      setProblem(
        "This browser can't share a location. Say a town instead — “I'm in Kelowna”.",
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const next = {
          ...stateRef.current,
          here: {
            lat: Math.round(p.coords.latitude * 1000) / 1000,
            lng: Math.round(p.coords.longitude * 1000) / 1000,
          },
        };
        setState(next);
        stateRef.current = next;
        if (next.said.length > 0) void run({ refresh: true }, "tap");
      },
      (e) =>
        setProblem(
          e.code === 1
            ? "Location is blocked for this site. Allow it in settings, or just say where you are."
            : "Couldn't find where you are. Say a town instead.",
        ),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const savedIds = useMemo(() => new Set(state.saved), [state.saved]);
  const planIds = useMemo(
    () => new Set(view?.plan?.stops.map((s) => s.card.id) ?? []),
    [view],
  );
  const lead = view?.focus ?? view?.cards[0];
  const suggestions = view?.suggestions ?? STARTERS;
  const pins = (view?.cards ?? []).flatMap((c, i) =>
    c.at ? [{ n: i + 1, name: c.title, at: c.at }] : [],
  );
  const listening = voice.status === "listening";

  return (
    <main className="relative min-h-[100svh] overflow-x-hidden bg-[#0e1014] text-white">
      {/* The backdrop is the lead picture, slowly breathing. Decoration only. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="sticky top-0 h-[100svh] w-full overflow-hidden">
          {lead?.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- Atlas-hosted
            <img
              key={lead.image.src}
              src={lead.image.src}
              alt=""
              className="talk-backdrop h-full w-full object-cover opacity-45"
            />
          ) : (
            <div className="talk-aurora h-full w-full" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-[#0e1014]/70 via-[#0e1014]/80 to-[#0e1014]" />
        </div>
      </div>

      <div
        ref={top}
        className="relative mx-auto max-w-6xl px-4 pt-5 pb-[230px] sm:px-6"
      >
        <header className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-white/60 uppercase">
            Passport Labs · Say it{" "}
            <span className="ml-1 rounded-full border border-white/25 px-2 py-0.5 tracking-normal normal-case">
              Experimental
            </span>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={shareLocation}
              data-testid="talk-where"
              className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur hover:bg-white/20"
            >
              📍{" "}
              {view?.where.label ??
                (location.town
                  ? `around ${location.town.name.replace(/,\s*BC$/, "")}`
                  : "Where?")}
              {view?.where.radiusKm ? ` · ${view.where.radiusKm} km` : ""}
              {(view?.where.approximate ?? location.approximate)
                ? " · tap to use my location"
                : ""}
            </button>
            {speech.supported && (
              <button
                type="button"
                onClick={toggleSpeak}
                aria-pressed={speakOn}
                data-testid="talk-speak"
                className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur hover:bg-white/20"
              >
                {speakOn ? "🔊 Replies aloud" : "🔈 Replies muted"}
              </button>
            )}
          </div>
        </header>

        {!atlas && (
          <p className="mt-6 rounded-2xl bg-[#fff4e5] p-4 text-sm text-[#7a4a00]">
            Atlas isn&apos;t configured here, so there is nothing real to
            discover. Everything on this page comes from Atlas.
          </p>
        )}

        <section aria-live="polite" className="mt-8 max-w-3xl">
          {!view ? (
            <>
              <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
                What kind of night are you after?
              </h1>
              <p className="mt-4 max-w-xl text-lg text-white/70">
                Say it out loud, type it, or tap an idea. Then keep talking —
                “the second one”, “save that”, “something closer”, “build me an
                evening with those”.
              </p>
            </>
          ) : (
            <>
              {said.length > 0 && (
                <p
                  className="mb-2 text-sm text-white/50"
                  data-testid="talk-you-said"
                >
                  You: “{said.at(-1)}”
                </p>
              )}
              <p
                data-testid="talk-reply"
                className="talk-in text-2xl leading-snug font-medium sm:text-3xl"
              >
                {view.reply}
              </p>
              {view.heard.length > 0 && (
                <ul
                  className="mt-3 flex flex-wrap gap-1.5"
                  data-testid="talk-heard"
                >
                  {view.heard.map((h, i) => (
                    <li
                      key={`${h.kind}${i}`}
                      className="talk-in rounded-full bg-white/12 px-2.5 py-1 text-xs text-white/80"
                      style={{ animationDelay: `${i * 80}ms` }}
                    >
                      <span className="mr-1 font-semibold tracking-wide text-[#fdba74] uppercase">
                        {h.kind.replace("-", " ")}
                      </span>
                      {h.text.length > 80 ? `${h.text.slice(0, 77)}…` : h.text}
                    </li>
                  ))}
                </ul>
              )}
              {profileChips(state.profile).length > 0 && (
                <p
                  className="mt-3 text-xs text-white/55"
                  data-testid="talk-remembered"
                >
                  <span className="mr-1.5 font-semibold tracking-wide text-white/70 uppercase">
                    I&apos;ve got
                  </span>
                  {profileChips(state.profile).join(" · ")}
                </p>
              )}
              {speech.supported && (
                <button
                  type="button"
                  onClick={() => speech.say(view.reply)}
                  className="mt-3 text-xs text-white/50 underline"
                >
                  Say it again
                </button>
              )}
            </>
          )}
          {busy && slow && (
            <p
              role="status"
              data-testid="talk-waiting"
              className="mt-4 text-sm text-white/70"
            >
              Asking Atlas — the first answer to something new can take a few
              seconds.
            </p>
          )}
          {problem && (
            <p
              role="alert"
              className="mt-4 rounded-2xl bg-[#7f1d1d]/70 p-3 text-sm"
            >
              {problem}
            </p>
          )}
        </section>

        {view?.plan && (
          <div className="mt-8">
            <PlanPanel plan={view.plan} send={send} />
          </div>
        )}

        {view && view.cards.length > 0 && (
          <section className="mt-8">
            <div className="mb-3 flex items-end justify-between gap-3">
              <h2 className="text-sm font-semibold tracking-wide text-white/70">
                {view.heading ?? "Ideas"}
              </h2>
              {pins.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMap((m) => !m)}
                  data-testid="talk-map-toggle"
                  className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium"
                >
                  {showMap ? "Hide map" : "Show on a map"}
                </button>
              )}
            </div>
            {showMap && pins.length > 0 && (
              <div className="mb-4 text-white [&_figcaption]:text-white/60">
                <StopsMap
                  pins={pins}
                  missing={view.cards.length - pins.length}
                  tone="#c2410c"
                  line={false}
                  className="h-[260px] sm:h-[360px]"
                  caption={`Numbers match the cards. ${view.cards.length - pins.length > 0 ? `${view.cards.length - pins.length} Atlas can't place exactly aren't on it.` : ""}`}
                />
              </div>
            )}
            <CardRail
              cards={view.cards}
              saved={savedIds}
              planIds={planIds}
              hasPlan={Boolean(view.plan)}
              send={send}
            />
            {view.note && (
              <p className="mt-3 max-w-2xl text-xs text-white/45">
                {view.note}
              </p>
            )}
            {view.gaps.map((g) => (
              <p key={g} className="mt-1 text-xs text-white/45">
                {g}
              </p>
            ))}
          </section>
        )}

        {view && view.saved.length > 0 && (
          <section className="mt-8" data-testid="talk-saved">
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-white/70">
              Saved · {view.saved.length}
              <span className="ml-2 font-normal text-white/45">
                {signedIn
                  ? "also in My Stuff"
                  : "on this phone for now — sign in to keep them in My Stuff"}
              </span>
            </h2>
            <ul className="flex gap-2 overflow-x-auto pb-1">
              {view.saved.map((c) => (
                <li
                  key={c.id}
                  className="flex w-44 shrink-0 overflow-hidden rounded-2xl bg-white/10 backdrop-blur"
                >
                  <button
                    type="button"
                    onClick={() => send({ kind: "explore", id: c.id })}
                    className="flex min-w-0 flex-1 flex-col text-left"
                  >
                    <Picture card={c} className="aspect-[16/9] w-full" />
                    <span className="truncate p-2 text-sm font-medium">
                      {c.title}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${c.title}`}
                    onClick={() => send({ kind: "remove", id: c.id })}
                    className="self-start p-2 text-white/60"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            {!view.plan && view.saved.length >= 1 && (
              <button
                type="button"
                onClick={() => send({ kind: "build-plan", ids: state.saved })}
                className="mt-3 rounded-full bg-[#c2410c] px-4 py-2 text-sm font-semibold"
              >
                Build an evening with {view.saved.length === 1 ? "it" : "these"}
              </button>
            )}
          </section>
        )}

        {view?.directions && (
          <a
            href={view.directions.href}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="talk-directions"
            className="talk-in mt-6 inline-block rounded-full bg-white px-5 py-3 font-semibold text-[#16181d]"
          >
            Open directions to {view.directions.title} ↗
          </a>
        )}

        {meter && (
          <details
            className="mt-10 max-w-xl rounded-2xl bg-white/5 p-4 text-xs text-white/60"
            data-testid="talk-meter"
          >
            <summary className="cursor-pointer font-medium text-white/70">
              How this answer was made
            </summary>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1">
              <dt>Heard</dt>
              <dd>
                {meter.heardVia === "browser"
                  ? "browser speech recognition"
                  : meter.heardVia === "server"
                    ? "server transcription"
                    : meter.heardVia}
              </dd>
              {meter.transcribeMs !== undefined && (
                <>
                  <dt>Listening → text</dt>
                  <dd>{meter.transcribeMs} ms</dd>
                </>
              )}
              {meter.confidence !== undefined && (
                <>
                  <dt>Speech confidence</dt>
                  <dd>{Math.round(meter.confidence * 100)}%</dd>
                </>
              )}
              <dt>Understood by</dt>
              <dd>
                {meter.by === "model"
                  ? `words + ${meter.model}`
                  : meter.by === "tap"
                    ? "the tap itself"
                    : meter.model
                      ? "the words (model not needed)"
                      : "the words (no model configured)"}
              </dd>
              {meter.childAge !== undefined && (
                <>
                  <dt>Atlas asked about age</dt>
                  <dd>{meter.childAge}-year-old</dd>
                </>
              )}
              {meter.modelCalls ? (
                <>
                  <dt>Model calls</dt>
                  <dd>
                    {meter.modelCalls}
                    {meter.tokensOut !== undefined
                      ? ` (${meter.tokensIn ?? 0} tokens in, ${meter.tokensOut} out${meter.modelCut ? `, ${meter.modelCut} cut short` : ""})`
                      : ""}
                  </dd>
                </>
              ) : null}
              <dt>Atlas places considered</dt>
              <dd>{meter.poolSize.toLocaleString()}</dd>
              <dt>Server</dt>
              <dd>
                {meter.totalMs} ms (Atlas {meter.atlasMs} ms
                {meter.modelMs ? `, model ${meter.modelMs} ms` : ""})
              </dd>
              <dt>Round trip</dt>
              <dd>{meter.roundTripMs} ms</dd>
              <dt>AI cost, this turn</dt>
              <dd>
                ${(meter.costUsd + (meter.transcribeCostUsd ?? 0)).toFixed(5)}{" "}
                (estimate)
              </dd>
              <dt>AI cost, this session</dt>
              <dd>${sessionCost.toFixed(5)} (estimate)</dd>
            </dl>
            <p className="mt-2">
              Every place is an Atlas record. Distances are straight lines from
              coordinates Atlas holds.
            </p>
          </details>
        )}
      </div>

      {view?.focus && (
        <FocusSheet
          card={view.focus}
          saved={savedIds.has(view.focus.id)}
          hasPlan={Boolean(view.plan)}
          others={view.cards}
          send={send}
        />
      )}
      {view?.compare && (
        <CompareSheet rows={view.compare} saved={savedIds} send={send} />
      )}

      {/* ---- the composer: always there, whatever is open */}
      <div className="fixed inset-x-0 bottom-0 z-[60] bg-gradient-to-t from-[#0e1014] via-[#0e1014]/95 to-transparent pt-8 pb-[max(14px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl px-4">
          <ul
            className="talk-rail mb-3 flex gap-2 overflow-x-auto"
            data-testid="talk-suggestions"
          >
            {suggestions.map((s) => (
              <li key={s.label} className="shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submit(s.say)}
                  className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-sm whitespace-nowrap backdrop-blur hover:bg-white/20 disabled:opacity-50"
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
          {(voice.error || (voice.mode === "none" && listening)) && (
            <p
              role="alert"
              className="mb-2 rounded-xl bg-[#7f1d1d]/80 px-3 py-2 text-sm"
              data-testid="talk-voice-error"
            >
              {voice.error}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(draft, pendingVoice.current ?? undefined);
            }}
            className="flex items-end gap-2 rounded-[26px] bg-white p-2 text-[#16181d] shadow-[0_10px_40px_-10px_rgba(0,0,0,.8)]"
          >
            <button
              type="button"
              onClick={listening ? voice.done : mic}
              disabled={voice.mode === null || voice.status === "transcribing"}
              aria-pressed={listening}
              aria-label={listening ? "Done — send what I said" : "Speak"}
              data-testid="talk-mic"
              data-voice-mode={voice.mode ?? "unknown"}
              className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-full text-white transition ${listening ? "talk-listening bg-[#dc2626]" : "bg-[#c2410c]"} disabled:opacity-50`}
            >
              {voice.status === "transcribing" ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : listening ? (
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden
                >
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="h-6 w-6"
                  fill="currentColor"
                  aria-hidden
                >
                  <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
                </svg>
              )}
            </button>
            <label className="sr-only" htmlFor="talk-input">
              Say or type what you want
            </label>
            <textarea
              id="talk-input"
              ref={input}
              data-testid="talk-input"
              rows={1}
              value={listening ? voice.interim || draft : draft}
              onChange={(e) => {
                setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (listening) voice.done();
                  else submit(draft, pendingVoice.current ?? undefined);
                }
              }}
              placeholder={
                listening
                  ? "Listening…"
                  : voice.status === "transcribing"
                    ? "Writing it down…"
                    : "Say it, or type it…"
              }
              className="max-h-32 min-h-12 flex-1 resize-none bg-transparent px-2 py-3 text-base outline-none placeholder:text-black/40"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              data-testid="talk-send"
              className="relative h-12 shrink-0 rounded-full bg-[#16181d] px-4 font-semibold text-white disabled:opacity-40"
            >
              {busy ? "…" : "Send"}
            </button>
          </form>
          {listening && (
            <div
              className="mt-2 flex items-center justify-center gap-3 text-xs text-[#fca5a5]"
              data-testid="talk-listening"
            >
              <span>
                ● Listening · {Math.floor(voice.seconds / 60)}:
                {String(voice.seconds % 60).padStart(2, "0")} — take your time,
                pauses are fine
              </span>
              <button
                type="button"
                onClick={voice.done}
                data-testid="talk-done"
                className="rounded-full bg-white px-3 py-1 font-semibold text-[#16181d]"
              >
                Done
              </button>
              <button
                type="button"
                onClick={voice.stop}
                data-testid="talk-stop"
                className="rounded-full border border-white/40 px-3 py-1 font-medium text-white"
              >
                Stop
              </button>
            </div>
          )}
          {!listening && speech.speaking && (
            <div className="mt-2 flex items-center justify-center gap-3 text-xs text-white/70">
              <span>🔊 Speaking</span>
              <button
                type="button"
                onClick={speech.stop}
                data-testid="talk-stop-speaking"
                className="rounded-full border border-white/40 px-3 py-1 font-medium text-white"
              >
                Stop talking
              </button>
              <span>or just start talking</span>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
