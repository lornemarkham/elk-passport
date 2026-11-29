import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tidy, useSpeech, useVoice, type VoiceHeard } from "./useVoice";

/**
 * **Speaking for a minute with natural pauses (M1202).** A fake
 * `SpeechRecognition` that behaves the way Chrome's does: it ends its own
 * session on a pause or after a while, and the hook must carry on listening
 * until the person says Done.
 */
type Result = { transcript: string; isFinal: boolean };
class FakeRecognition {
  static all: FakeRecognition[] = [];
  lang = "";
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  constructor() {
    FakeRecognition.all.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    queueMicrotask(() => this.onend?.());
  }
  abort() {
    this.onend = null;
  }
  say(results: Result[]) {
    this.onresult?.({
      resultIndex: 0,
      results: results.map((r) =>
        Object.assign([{ transcript: r.transcript, confidence: 0.9 }], {
          isFinal: r.isFinal,
        }),
      ),
    });
  }
  /** The browser ends the session by itself — a pause, a minute, a blip. */
  browserEnds() {
    this.onend?.();
  }
}

beforeEach(() => {
  FakeRecognition.all = [];
  (
    window as unknown as { webkitSpeechRecognition: unknown }
  ).webkitSpeechRecognition = FakeRecognition;
});
afterEach(() => {
  delete (window as unknown as { webkitSpeechRecognition?: unknown })
    .webkitSpeechRecognition;
});

describe("tidy", () => {
  it("drops hesitation noises and nothing else", () => {
    expect(tidy("so, um, we want, uh... hmm, hot chocolate")).toBe(
      "so, we want, hot chocolate",
    );
    expect(tidy("umbrella and error")).toBe("umbrella and error");
  });
});

describe("listening until the person is done", () => {
  it("listens continuously and sends nothing on its own", async () => {
    const heard: VoiceHeard[] = [];
    const { result } = renderHook(() => useVoice((h) => heard.push(h)));
    expect(result.current.mode).toBe("browser");
    act(() => result.current.start());
    const r = FakeRecognition.all[0]!;
    expect(r.continuous).toBe(true);
    expect(r.interimResults).toBe(true);
    act(() =>
      r.say([{ transcript: "I want to take my niece out", isFinal: true }]),
    );
    expect(result.current.interim).toBe("I want to take my niece out");
    expect(heard).toEqual([]);
    expect(result.current.status).toBe("listening");
  });

  it("carries on through the browser ending its sessions, and joins every part", async () => {
    const heard: VoiceHeard[] = [];
    const { result } = renderHook(() => useVoice((h) => heard.push(h)));
    act(() => result.current.start());
    // A minute of talk with pauses: the browser ends three sessions on its own.
    const parts = [
      "so I was thinking about this weekend",
      "um she's five and she loves animals",
      "but it's cold so maybe indoors",
      "and we'd rather not spend too much",
    ];
    for (const [i, part] of parts.entries()) {
      const r = FakeRecognition.all[i]!;
      act(() => r.say([{ transcript: part, isFinal: true }]));
      if (i < parts.length - 1) act(() => r.browserEnds());
    }
    expect(FakeRecognition.all).toHaveLength(4);
    expect(FakeRecognition.all.every((r) => r.started)).toBe(true);
    expect(heard).toEqual([]);
    expect(result.current.status).toBe("listening");
    expect(result.current.interim).toBe(
      "so I was thinking about this weekend she's five and she loves animals but it's cold so maybe indoors and we'd rather not spend too much",
    );

    await act(async () => {
      result.current.done();
      await Promise.resolve();
    });
    expect(heard).toHaveLength(1);
    expect(heard[0]!.send).toBe(true);
    expect(heard[0]!.text).toBe(
      "so I was thinking about this weekend she's five and she loves animals but it's cold so maybe indoors and we'd rather not spend too much",
    );
    expect(result.current.status).toBe("idle");
  });

  it("a silent stretch ('no-speech') does not end the turn", () => {
    const heard: VoiceHeard[] = [];
    const { result } = renderHook(() => useVoice((h) => heard.push(h)));
    act(() => result.current.start());
    act(() => {
      FakeRecognition.all[0]!.onerror?.({ error: "no-speech" });
      FakeRecognition.all[0]!.browserEnds();
    });
    expect(FakeRecognition.all).toHaveLength(2);
    expect(result.current.status).toBe("listening");
    expect(result.current.error).toBeNull();
  });

  it("Stop hands the words over to be edited and sends nothing", async () => {
    const heard: VoiceHeard[] = [];
    const { result } = renderHook(() => useVoice((h) => heard.push(h)));
    act(() => result.current.start());
    act(() =>
      FakeRecognition.all[0]!.say([
        { transcript: "hot chocolate", isFinal: false },
      ]),
    );
    await act(async () => {
      result.current.stop();
      await Promise.resolve();
    });
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatchObject({ text: "hot chocolate", send: false });
  });

  it("a blocked microphone is a message, not a dead button", () => {
    const { result } = renderHook(() => useVoice(() => {}));
    act(() => result.current.start());
    act(() => FakeRecognition.all[0]!.onerror?.({ error: "not-allowed" }));
    expect(result.current.error).toMatch(/blocked/);
  });
});

describe("interrupting a spoken reply", () => {
  const spoken: string[] = [];
  const cancel = vi.fn();
  beforeEach(() => {
    spoken.length = 0;
    cancel.mockClear();
    const speak = (u: { text: string }) => spoken.push(u.text);
    Object.assign(window, {
      speechSynthesis: { speak, cancel, getVoices: () => [] },
      SpeechSynthesisUtterance: class {
        text: string;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    });
  });

  it("says a reply a sentence at a time, so it can be stopped between them", () => {
    const { result } = renderHook(() => useSpeech());
    act(() => result.current.say("Try the park. It is close! Want a map?"));
    expect(spoken).toEqual(["Try the park.", "It is close!", "Want a map?"]);
    expect(result.current.speaking).toBe(true);
  });

  it("stops talking the moment the person does something", () => {
    const { result } = renderHook(() => useSpeech());
    act(() => result.current.say("One. Two. Three."));
    cancel.mockClear();
    act(() => result.current.stop());
    expect(cancel).toHaveBeenCalled();
    expect(result.current.speaking).toBe(false);
  });
});
