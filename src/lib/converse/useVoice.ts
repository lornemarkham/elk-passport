"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * **Speaking instead of typing, on whatever the phone has — and not cutting
 * people off (M1202).**
 *
 * M1183 listened with `continuous = false`, which makes the browser end the
 * turn at the *first* pause (about a second of quiet), and then sent whatever
 * it had three seconds later. People pause, say "um", look for the word. This
 * listens until **they** say they are done:
 *
 * - `continuous = true`, and when the browser ends a session anyway (Chrome
 *   ends one after silence, on a network blip, or around a minute) it is
 *   started again at once. The words from every session are joined, so a long
 *   thought with pauses arrives whole.
 * - Nothing is ever sent from here without a tap. **Done** hands over the
 *   words to be sent; **Stop** stops listening and hands them over to be
 *   edited, not sent. A spoken turn may run for minutes, not seconds.
 * - "um", "uh", "er" are dropped from the words; everything else stays.
 *
 * Two ways in, chosen by what this browser can do — never by guessing:
 *
 * 1. **The browser's own speech recognition** (Chrome and Edge on Android and
 *    desktop, Safari on iPhone and Mac). Free, words appear as they are
 *    spoken. The audio goes to the browser maker's speech service, not to us.
 * 2. **A recording, transcribed on our server** — only where the browser has
 *    no recognition of its own and the server says it can
 *    (`GET /api/labs/converse/transcribe`). The OpenAI key stays on the
 *    server. Up to two minutes per turn.
 *
 * With neither, `mode` is `"none"` and the page offers the keyboard.
 */
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<
          ArrayLike<{ transcript: string; confidence?: number }> & {
            isFinal: boolean;
          }
        >;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function recognitionCtor(): (new () => Recognition) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export type VoiceMode = "browser" | "server" | "none";
export type VoiceStatus = "idle" | "listening" | "transcribing";

export interface VoiceHeard {
  readonly text: string;
  readonly via: "browser" | "server";
  readonly ms: number;
  /** Done sends it; Stop only hands it over to be edited. */
  readonly send: boolean;
  readonly confidence?: number;
  readonly costUsd?: number | null;
}

const MESSAGES: Readonly<Record<string, string>> = {
  "not-allowed":
    "The microphone is blocked for this site. Allow it in your browser's site settings — or just type.",
  "service-not-allowed":
    "This browser won't let the site use speech here. Type instead, or try Chrome or Safari.",
  "audio-capture": "No microphone was found on this device.",
  network:
    "The speech service couldn't be reached. Check the connection, or type.",
  aborted: "",
  server: "The transcription didn't come back. Try again, or type.",
  empty: "I didn't hear anything. Tap the mic and try again.",
};

/** Errors that mean the session ended, not that listening is impossible. */
const RESTARTABLE = new Set(["no-speech", "aborted", "network"]);
/** Listening gives up after this long with nothing said, so a forgotten mic closes. */
const IDLE_LIMIT_MS = 90_000;
/** One spoken turn, at most. */
const TURN_LIMIT_MS = 5 * 60_000;
const SERVER_LIMIT_MS = 120_000;

/** Hesitation noises out; every other word stays. */
export function tidy(text: string): string {
  return text
    .replace(/\b(?:u+m+|u+h+|e+r+m*|h+m+|m{2,})\b[,.…]*/gi, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

export function useVoice(onHeard: (heard: VoiceHeard) => void) {
  const [mode, setMode] = useState<VoiceMode | null>(null);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const lastWord = useRef(0);
  const wanted = useRef(false);
  /** The browser said why it stopped; that message stands. */
  const failed = useRef(false);
  const sendOnEnd = useRef(true);
  /** Everything from sessions that have already ended. */
  const banked = useRef("");
  /** This session's words so far (final + still-forming). */
  const session = useRef("");
  const confidence = useRef<number | undefined>(undefined);
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  }, [onHeard]);

  useEffect(() => {
    let live = true;
    if (recognitionCtor()) {
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- capability is only knowable after hydration */
      setMode("browser");
      return;
    }
    if (
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setMode("none");
      return;
    }
    fetch("/api/labs/converse/transcribe")
      .then((r) => (r.ok ? r.json() : { available: false }))
      .then((b: { available?: boolean }) => {
        if (live) setMode(b.available ? "server" : "none");
      })
      .catch(() => live && setMode("none"));
    return () => {
      live = false;
    };
  }, []);

  // A clock, so a long turn shows it is still being listened to.
  useEffect(() => {
    if (status !== "listening") return;
    const t = window.setInterval(
      () =>
        setSeconds(Math.round((performance.now() - started.current) / 1000)),
      500,
    );
    return () => {
      window.clearInterval(t);
      setSeconds(0);
    };
  }, [status]);

  const finish = useCallback((via: "browser" | "server") => {
    const text = tidy(`${banked.current} ${session.current}`);
    banked.current = "";
    session.current = "";
    setInterim("");
    setStatus("idle");
    if (!text) {
      if (sendOnEnd.current && !failed.current) setError(MESSAGES.empty!);
      return;
    }
    heard.current({
      text,
      via,
      ms: Math.round(performance.now() - started.current),
      send: sendOnEnd.current,
      ...(confidence.current !== undefined
        ? { confidence: confidence.current }
        : {}),
    });
  }, []);

  const startBrowser = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    banked.current = "";
    session.current = "";
    confidence.current = undefined;
    wanted.current = true;
    failed.current = false;
    sendOnEnd.current = true;
    started.current = performance.now();
    lastWord.current = performance.now();
    setError(null);
    setStatus("listening");

    const open = () => {
      const r = new Ctor();
      r.lang = "en-CA";
      r.interimResults = true;
      r.continuous = true;
      r.maxAlternatives = 1;
      r.onresult = (e) => {
        let text = "";
        for (let i = 0; i < e.results.length; i++) {
          const result = e.results[i]!;
          const alt = result[0];
          if (!alt) continue;
          text += alt.transcript;
          if (
            result.isFinal &&
            typeof alt.confidence === "number" &&
            alt.confidence > 0
          )
            confidence.current = alt.confidence;
        }
        session.current = text.trim();
        lastWord.current = performance.now();
        setInterim(tidy(`${banked.current} ${session.current}`));
      };
      r.onerror = (e) => {
        if (RESTARTABLE.has(e.error)) return; // onend restarts
        wanted.current = false;
        failed.current = true;
        const message =
          MESSAGES[e.error] ??
          `Speech stopped (${e.error}). Try again, or type.`;
        if (message) setError(message);
      };
      r.onend = () => {
        recognition.current = null;
        const now = performance.now();
        const keep =
          wanted.current &&
          now - started.current < TURN_LIMIT_MS &&
          now - lastWord.current < IDLE_LIMIT_MS;
        if (keep) {
          // The browser ended its session; the person has not ended theirs.
          banked.current = `${banked.current} ${session.current}`.trim();
          session.current = "";
          try {
            open();
            return;
          } catch {
            // Fall through: hand over what there is.
          }
        }
        wanted.current = false;
        finish("browser");
      };
      recognition.current = r;
      try {
        r.start();
      } catch {
        wanted.current = false;
        recognition.current = null;
        setStatus("idle");
        setError("The microphone couldn't start. Try again, or type.");
      }
    };
    open();
  }, [finish]);

  const startServer = useCallback(async () => {
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      const name = (e as { name?: string }).name;
      setError(
        name === "NotAllowedError"
          ? MESSAGES["not-allowed"]!
          : MESSAGES["audio-capture"]!,
      );
      return;
    }
    const type = [
      "audio/webm;codecs=opus",
      "audio/ogg;codecs=opus",
      "audio/mp4",
    ].find((t) => MediaRecorder.isTypeSupported?.(t));
    const rec = new MediaRecorder(
      stream,
      type ? { mimeType: type } : undefined,
    );
    const chunks: Blob[] = [];
    sendOnEnd.current = true;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      const clip = (performance.now() - started.current) / 1000;
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      if (blob.size === 0) {
        setStatus("idle");
        setError(MESSAGES.empty!);
        return;
      }
      setStatus("transcribing");
      const sent = performance.now();
      try {
        const res = await fetch("/api/labs/converse/transcribe", {
          method: "POST",
          headers: {
            "Content-Type": blob.type.split(";")[0] || "audio/webm",
            "X-Clip-Seconds": clip.toFixed(1),
          },
          body: blob,
        });
        const body = (await res.json().catch(() => ({}))) as {
          text?: string;
          costUsd?: number | null;
        };
        if (!res.ok || !body.text) throw new Error("no text");
        heard.current({
          text: tidy(body.text),
          via: "server",
          ms: Math.round(performance.now() - sent),
          send: true,
          costUsd: body.costUsd ?? null,
        });
      } catch {
        setError(MESSAGES.server!);
      } finally {
        setStatus("idle");
      }
    };
    recorder.current = rec;
    started.current = performance.now();
    setStatus("listening");
    rec.start();
    window.setTimeout(() => {
      if (recorder.current === rec && rec.state === "recording") rec.stop();
    }, SERVER_LIMIT_MS);
  }, []);

  /** Start listening. */
  const start = useCallback(() => {
    if (status !== "idle") return;
    if (mode === "browser") startBrowser();
    else if (mode === "server") void startServer();
    else
      setError(
        "This browser can't listen here. Type instead — your keyboard's own mic button works too.",
      );
  }, [status, mode, startBrowser, startServer]);

  /** **Done**: that is my whole thought — send it. */
  const done = useCallback(() => {
    sendOnEnd.current = true;
    wanted.current = false;
    if (recognition.current) recognition.current.stop();
    else if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  /**
   * **Stop**: stop listening, keep the words in the box to edit, send
   * nothing. With a recording there are no words yet, so it is dropped.
   */
  const stop = useCallback(() => {
    sendOnEnd.current = false;
    wanted.current = false;
    if (recognition.current) recognition.current.stop();
    else if (recorder.current?.state === "recording") {
      recorder.current.ondataavailable = null;
      recorder.current.onstop = null;
      recorder.current.stream.getTracks().forEach((t) => t.stop());
      recorder.current.stop();
      recorder.current = null;
      setStatus("idle");
    }
  }, []);

  const cancel = useCallback(() => {
    wanted.current = false;
    recognition.current?.abort();
    recognition.current = null;
    if (recorder.current?.state === "recording") {
      recorder.current.ondataavailable = null;
      recorder.current.onstop = null;
      recorder.current.stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
    }
    banked.current = "";
    session.current = "";
    setStatus("idle");
    setInterim("");
  }, []);

  useEffect(() => cancel, [cancel]);

  return {
    mode,
    status,
    interim,
    error,
    seconds,
    start,
    done,
    stop,
    cancel,
    clearError: () => setError(null),
  };
}

/**
 * **Saying the reply out loud**, with the phone's own voice
 * (`speechSynthesis`): free, offline-capable, nothing sent anywhere. Stopped
 * the moment the person starts talking again.
 */
export function useSpeech() {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const token = useRef(0);
  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- capability is only knowable after hydration */
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
  }, []);

  const pickVoice = () => {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang === "en-CA") ??
      voices.find(
        (v) =>
          /en-(US|GB)/.test(v.lang) &&
          /natural|premium|enhanced|google/i.test(v.name),
      ) ??
      voices.find((v) => v.lang.startsWith("en"))
    );
  };

  /**
   * Said a sentence at a time: Chrome silently stops a single long utterance
   * after about fifteen seconds, and a sentence boundary is also where an
   * interruption lands cleanly.
   */
  const say = useCallback((text: string) => {
    if (!("speechSynthesis" in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const mine = ++token.current;
    const parts = text
      .replace(/[“”]/g, "")
      .match(/[^.!?]+[.!?]*/g)
      ?.map((p) => p.trim())
      .filter(Boolean) ?? [text];
    const voice = pickVoice();
    setSpeaking(true);
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? "en-CA";
      u.rate = 1.03;
      const over = () => {
        if (token.current === mine && i === parts.length - 1)
          setSpeaking(false);
      };
      u.onend = over;
      u.onerror = over;
      window.speechSynthesis.speak(u);
    });
  }, []);

  /** Stop talking, now — the person has something to say. */
  const stop = useCallback(() => {
    token.current++;
    setSpeaking(false);
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  /** iOS only speaks after a tap has spoken once; call inside a tap. */
  const unlock = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }, []);

  return { supported, speaking, say, stop, unlock };
}
