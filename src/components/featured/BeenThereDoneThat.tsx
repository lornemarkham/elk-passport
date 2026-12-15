"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { MyStory, PublicStory } from "@/domain/featured/offbeaten/stories";
import { MAX_TEXT } from "@/domain/featured/offbeaten/stories";

export const DID_THIS_EVENT = "otbp-did-this";

interface View {
  signedIn: boolean;
  admin: boolean;
  published: PublicStory[];
  mine: MyStory | null;
  pending?: PublicStory[];
}

const field =
  "w-full rounded-xl bg-white px-4 py-3 text-base text-[#111] ring-1 ring-black/25 focus:ring-2 focus:ring-[#0b1d33] focus:outline-none";
const primary =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-[#0b1d33] px-6 text-base font-bold text-white disabled:opacity-60";
const quiet =
  "inline-flex min-h-12 items-center justify-center rounded-full px-5 text-base font-semibold ring-1 ring-black/20";

const when = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    month: "long",
    year: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });

/**
 * **Been there. Done that.** People who did the thing say so, in their own
 * words. Signed-in only; private unless the person chooses to share; shared
 * words are reviewed before they show (an administrator's show at once).
 * Text only for now; photos and video are phase two.
 */
export function BeenThereDoneThat({
  slug,
  name,
  path,
  initial,
}: {
  slug: string;
  name: string;
  path: string;
  initial: PublicStory[];
}) {
  const api = `/api/off-the-beaten-path/${slug}/stories`;
  const [view, setView] = useState<View>({
    signedIn: false,
    admin: false,
    published: initial,
    mine: null,
  });
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [doneOn, setDoneOn] = useState("");
  const [share, setShare] = useState(false);
  const [shown, setShown] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLElement>(null);

  const apply = useCallback((v: View) => {
    setView(v);
    if (v.mine) {
      setText(v.mine.text);
      setDoneOn(v.mine.doneOn ?? "");
      setShare(v.mine.share);
      setShown(v.mine.name);
    }
  }, []);

  useEffect(() => {
    let live = true;
    fetch(api, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((v: View | null) => {
        if (live && v) apply(v);
      })
      .catch(() => {})
      .finally(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [api, apply]);

  useEffect(() => {
    const open = () => {
      setEditing(true);
      root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener(DID_THIS_EVENT, open);
    if (window.location.hash === "#been-there") open();
    return () => window.removeEventListener(DID_THIS_EVENT, open);
  }, []);

  async function post(payload: Record<string, unknown>) {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMsg(
          data.message ?? data.error ?? "Something went wrong — try again.",
        );
        return null;
      }
      apply(data as View);
      return data as View;
    } catch {
      setMsg("No connection — try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const v = await post({
      action: "save",
      text,
      doneOn: doneOn || null,
      share,
      name: shown,
    });
    if (!v) return;
    setEditing(false);
    setMsg(
      !share
        ? "Saved. Only you can see this."
        : v.mine?.status === "published"
          ? "Saved and shared."
          : "Saved. It will show once it has been looked over.",
    );
  }

  async function remove() {
    if (!window.confirm("Remove your entry? Anything you shared goes too."))
      return;
    const v = await post({ action: "remove" });
    if (!v) return;
    setText("");
    setDoneOn("");
    setShare(false);
    setEditing(false);
    setMsg("Removed.");
  }

  const mine = view.mine;
  const signInHref = `/auth?next=${encodeURIComponent(path)}`;
  const status =
    mine?.share &&
    (mine.status === "published"
      ? "Shared on this page."
      : mine.status === "hidden"
        ? "Not showing: a reviewer took it down."
        : "Waiting to be looked over before it shows.");

  return (
    <section
      ref={root}
      id="been-there"
      aria-labelledby="been-there-h"
      data-testid="otbp-been-there"
      className="scroll-mt-6 rounded-3xl bg-[#f4f7fa] p-5 ring-1 ring-black/10 sm:p-8"
    >
      <h2
        id="been-there-h"
        className="ghad-display text-2xl font-extrabold tracking-[-0.02em] sm:text-3xl"
      >
        Been there. Done that.
      </h2>
      <p className="mt-2 max-w-2xl text-black/70">
        People who have done {name} in their own words. Not advice, and not a
        replacement for the{" "}
        <a className="underline" href="https://www.avalanche.ca/">
          official avalanche forecast
        </a>
        .
      </p>

      {view.published.length > 0 ? (
        <ul
          className="mt-5 grid gap-4 md:grid-cols-2"
          data-testid="otbp-stories"
        >
          {view.published.map((s) => (
            <li
              key={s.id}
              className="rounded-2xl bg-white p-5 ring-1 ring-black/10"
            >
              <p className="text-lg leading-relaxed whitespace-pre-line">
                “{s.text}”
              </p>
              <p className="mt-3 text-sm font-semibold text-black/65">
                — {s.name}
                {s.doneOn ? ` · did it ${when(s.doneOn)}` : ""}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-black/70" data-testid="otbp-stories-empty">
          Nobody has shared their day yet. If you have been, you could be first.
        </p>
      )}

      <div className="mt-6 border-t border-black/10 pt-6">
        {!loaded ? null : !view.signedIn ? (
          <p>
            <Link className={primary} href={signInHref}>
              Sign in to say you did this
            </Link>
            <span className="mt-2 block text-sm text-black/60">
              Browsing needs no account. Saving your day does.
            </span>
          </p>
        ) : !editing ? (
          <div className="space-y-3" data-testid="otbp-mine">
            {mine ? (
              <>
                <p className="flex items-center gap-2 font-bold">
                  <CheckCircle2
                    className="h-5 w-5 text-green-700"
                    aria-hidden
                  />
                  You did this{mine.doneOn ? ` · ${when(mine.doneOn)}` : ""}
                </p>
                {mine.text && (
                  <p className="max-w-2xl whitespace-pre-line text-black/80">
                    “{mine.text}”
                  </p>
                )}
                <p className="text-sm text-black/60">
                  {status || "Only you can see this."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={quiet}
                    onClick={() => setEditing(true)}
                    data-testid="otbp-edit"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={quiet}
                    onClick={remove}
                    disabled={busy}
                    data-testid="otbp-remove"
                  >
                    Remove
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className={primary}
                onClick={() => setEditing(true)}
              >
                I did this!
              </button>
            )}
          </div>
        ) : (
          <form
            onSubmit={save}
            className="max-w-2xl space-y-4"
            data-testid="otbp-form"
          >
            <p className="font-bold">I did this!</p>
            <label className="block">
              <span className="text-sm font-semibold">
                What was it like? (optional)
              </span>
              <textarea
                className={`${field} mt-1 min-h-32`}
                value={text}
                maxLength={MAX_TEXT}
                onChange={(e) => setText(e.target.value)}
                placeholder="Who would you tell to go, and what should they know?"
                data-testid="otbp-text"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">
                When did you do it? (optional)
              </span>
              <input
                type="date"
                className={`${field} mt-1 sm:max-w-56`}
                value={doneOn}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDoneOn(e.target.value)}
                data-testid="otbp-date"
              />
            </label>
            <fieldset className="rounded-xl bg-white p-4 ring-1 ring-black/15">
              <legend className="px-1 text-sm font-semibold">
                Who can see this?
              </legend>
              <label className="flex items-start gap-3 py-1">
                <input
                  type="radio"
                  name="vis"
                  checked={!share}
                  onChange={() => setShare(false)}
                  className="mt-1 h-5 w-5"
                  data-testid="otbp-private"
                />
                <span>
                  <b>Just me.</b> A private record that I did it.
                </span>
              </label>
              <label className="flex items-start gap-3 py-1">
                <input
                  type="radio"
                  name="vis"
                  checked={share}
                  onChange={() => setShare(true)}
                  className="mt-1 h-5 w-5"
                  data-testid="otbp-public"
                />
                <span>
                  <b>Share publicly</b> on this page, with the name below.
                </span>
              </label>
              {share && (
                <label className="mt-2 block">
                  <span className="text-sm font-semibold">Name to show</span>
                  <input
                    className={`${field} mt-1 sm:max-w-72`}
                    value={shown}
                    maxLength={40}
                    onChange={(e) => setShown(e.target.value)}
                    placeholder="First name is plenty"
                    data-testid="otbp-name"
                  />
                </label>
              )}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className={primary}
                disabled={busy}
                data-testid="otbp-save-story"
              >
                {busy ? "Saving…" : mine ? "Save changes" : "Save"}
              </button>
              <button
                type="button"
                className={quiet}
                onClick={() => {
                  setEditing(false);
                  setMsg("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        <p
          role="status"
          className="mt-3 text-sm font-semibold"
          data-testid="otbp-story-msg"
        >
          {msg}
        </p>
      </div>

      {view.admin && view.pending && view.pending.length > 0 && (
        <div
          className="mt-6 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300"
          data-testid="otbp-review"
        >
          <p className="font-bold">Waiting for review</p>
          <ul className="mt-2 space-y-3">
            {view.pending.map((s) => (
              <li key={s.id}>
                <p className="whitespace-pre-line">
                  “{s.text}” — {s.name}
                </p>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    className={quiet}
                    onClick={() => post({ action: "publish", id: s.id })}
                  >
                    Publish
                  </button>
                  <button
                    type="button"
                    className={quiet}
                    onClick={() => post({ action: "hide", id: s.id })}
                  >
                    Hide
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
