"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * **Speaking instead of typing, on whatever the phone has.**
 *
 * Two ways in, chosen by what this browser can do — never by guessing:
 *
 * 1. **The browser's own speech recognition** (Chrome and Edge on Android and
 *    desktop, Safari on iPhone and Mac). Free, fast, words appear as they are
 *    spoken. The audio goes to the browser maker's speech service, not to us.
 * 2. **A short recording, transcribed on our server** — only where the
 *    browser has no recognition of its own (Firefox, some in-app browsers)
 *    *and* the server says it can (`GET /api/labs/converse/transcribe`). The
 *    OpenAI key stays on the server.
 *
 * With neither, `mode` is `"none"` and the page offers the keyboard: the
 * phone's own keyboard dictation still works there.
 *
 * Every failure is a state with words for it — blocked microphone, nothing
 * heard, no network — never a silent dead button. The transcript is handed
 * back for editing; nothing is sent from here.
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
  readonly confidence?: number;
  readonly costUsd?: number | null;
}

const MESSAGES: Readonly<Record<string, string>> = {
  "not-allowed":
    "The microphone is blocked for this site. Allow it in your browser's site settings — or just type.",
  "service-not-allowed":
    "This browser won't let the site use speech here. Type instead, or try Chrome or Safari.",
  "no-speech": "I didn't hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone was found on this device.",
  network:
    "The speech service couldn't be reached. Check the connection, or type.",
  aborted: "",
  server: "The transcription didn't come back. Try again, or type.",
};

export function useVoice(onHeard: (heard: VoiceHeard) => void) {
  const [mode, setMode] = useState<VoiceMode | null>(null);
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const started = useRef(0);
  const finalText = useRef("");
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

  const stopBrowser = useCallback(() => recognition.current?.stop(), []);

  const startBrowser = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "en-CA";
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    finalText.current = "";
    confidence.current = undefined;
    r.onresult = (e) => {
      let interimText = "";
      let done = "";
      for (let i = 0; i < e.results.length; i++) {
        const result = e.results[i]!;
        const alt = result[0];
        if (!alt) continue;
        if (result.isFinal) {
          done += alt.transcript;
          if (typeof alt.confidence === "number" && alt.confidence > 0)
            confidence.current = alt.confidence;
        } else interimText += alt.transcript;
      }
      finalText.current = done;
      setInterim(`${done}${interimText}`.trim());
    };
    r.onerror = (e) => {
      const message =
        MESSAGES[e.error] ?? `Speech stopped (${e.error}). Try again, or type.`;
      if (message) setError(message);
    };
    r.onend = () => {
      recognition.current = null;
      setStatus("idle");
      const text = finalText.current.trim();
      setInterim("");
      if (text)
        heard.current({
          text,
          via: "browser",
          ms: Math.round(performance.now() - started.current),
          ...(confidence.current !== undefined
            ? { confidence: confidence.current }
            : {}),
        });
    };
    recognition.current = r;
    started.current = performance.now();
    setError(null);
    setStatus("listening");
    try {
      r.start();
    } catch {
      setStatus("idle");
      setError("The microphone couldn't start. Try again, or type.");
    }
  }, []);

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
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
      const seconds = (performance.now() - started.current) / 1000;
      const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
      if (blob.size === 0) {
        setStatus("idle");
        setError(MESSAGES["no-speech"]!);
        return;
      }
      setStatus("transcribing");
      const sent = performance.now();
      try {
        const res = await fetch("/api/labs/converse/transcribe", {
          method: "POST",
          headers: {
            "Content-Type": blob.type.split(";")[0] || "audio/webm",
            "X-Clip-Seconds": seconds.toFixed(1),
          },
          body: blob,
        });
        const body = (await res.json().catch(() => ({}))) as {
          text?: string;
          costUsd?: number | null;
        };
        if (!res.ok || !body.text) throw new Error("no text");
        heard.current({
          text: body.text,
          via: "server",
          ms: Math.round(performance.now() - sent),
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
    // A turn is a sentence or two, not a speech.
    window.setTimeout(() => {
      if (recorder.current === rec && rec.state === "recording") rec.stop();
    }, 20_000);
  }, []);

  /** Tap once to listen, again to stop. */
  const toggle = useCallback(() => {
    if (status === "listening") {
      if (recognition.current) stopBrowser();
      else recorder.current?.stop();
      return;
    }
    if (status === "transcribing") return;
    if (mode === "browser") startBrowser();
    else if (mode === "server") void startServer();
    else
      setError(
        "This browser can't listen here. Type instead — your keyboard's own mic button works too.",
      );
  }, [status, mode, startBrowser, startServer, stopBrowser]);

  const cancel = useCallback(() => {
    recognition.current?.abort();
    recognition.current = null;
    if (recorder.current?.state === "recording") {
      recorder.current.ondataavailable = null;
      recorder.current.onstop = null;
      recorder.current.stream.getTracks().forEach((t) => t.stop());
      recorder.current = null;
    }
    setStatus("idle");
    setInterim("");
  }, []);

  useEffect(() => cancel, [cancel]);

  return {
    mode,
    status,
    interim,
    error,
    toggle,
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

  const say = useCallback((text: string) => {
    if (!("speechSynthesis" in window) || !text.trim()) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[“”]/g, ""));
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-CA";
    u.rate = 1.03;
    window.speechSynthesis.speak(u);
  }, []);

  const stop = useCallback(() => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  /** iOS only speaks after a tap has spoken once; call inside a tap. */
  const unlock = useCallback(() => {
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  }, []);

  return { supported, say, stop, unlock };
}
