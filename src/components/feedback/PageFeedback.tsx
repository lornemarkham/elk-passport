"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { deviceToken } from "@/components/contributions/device";

/**
 * **Report a problem / suggest something**, on every page (RG-8). Mounted
 * once by the root layout. Sends the page path and the words, nothing else:
 * no name, no email, no location. Goes to the community queue the
 * administrator reviews (`/api/feedback/report`).
 */
export function PageFeedback() {
  const path = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"problem" | "suggestion">("problem");
  const [text, setText] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const opened = useRef(0);

  useEffect(() => {
    if (open) opened.current = Date.now();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send() {
    setError(null);
    if (text.trim().length < 4) return setError("Tell us a few words first.");
    setBusy(true);
    try {
      const r = await fetch("/api/feedback/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          text,
          page: window.location.pathname,
          company: trap,
          device: deviceToken(),
          openedFor: Date.now() - opened.current,
        }),
      });
      const data = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setError(data.error ?? "That didn't send — try again.");
        return;
      }
      setSent(true);
      setText("");
    } catch {
      setError("That didn't send — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="px-4 py-4 text-center" data-page={path}>
      <button
        type="button"
        data-testid="page-feedback-open"
        onClick={() => {
          setSent(false);
          setOpen(true);
        }}
        className="min-h-11 rounded-full px-4 text-sm font-semibold underline underline-offset-4 opacity-70 hover:opacity-100"
      >
        Report a problem or suggest something
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/50 sm:items-center"
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Report a problem or suggest something"
            data-testid="page-feedback-sheet"
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-[#fbf8f2] p-5 text-left text-[#111] shadow-2xl sm:max-w-lg sm:rounded-[28px]"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-extrabold">
                Report a problem or suggest something
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="h-11 w-11 rounded-full ring-1 ring-black/15"
              >
                ×
              </button>
            </div>
            {sent ? (
              <p
                data-testid="page-feedback-thanks"
                className="mt-4 font-semibold"
              >
                Thanks — we&apos;ve got it, and a person will read it.
              </p>
            ) : (
              <>
                <p className="mt-1 text-sm text-black/60">
                  We&apos;ll note this page ({path}). No name or email needed.
                </p>
                <div className="mt-3 flex gap-2" role="radiogroup">
                  {(
                    [
                      ["problem", "Something's wrong"],
                      ["suggestion", "I have an idea"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={kind === id}
                      onClick={() => setKind(id)}
                      className={`min-h-11 rounded-full px-4 text-sm font-bold ring-1 ring-black/20 ${kind === id ? "bg-[#111] text-white" : ""}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <textarea
                  data-testid="page-feedback-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={4}
                  maxLength={1000}
                  placeholder={
                    kind === "problem"
                      ? "What's wrong or out of date?"
                      : "What would make this better?"
                  }
                  className="mt-3 w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-base"
                />
                <input
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                  name="company"
                  className="absolute -left-[9999px] h-0 w-0 opacity-0"
                />
                {error && (
                  <p
                    role="alert"
                    className="mt-2 text-sm font-semibold text-red-700"
                  >
                    {error}
                  </p>
                )}
                <button
                  type="button"
                  data-testid="page-feedback-send"
                  disabled={busy}
                  onClick={send}
                  className="mt-3 min-h-12 w-full rounded-full bg-[#111] px-5 font-bold text-white disabled:opacity-60"
                >
                  {busy ? "Sending…" : "Send"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
