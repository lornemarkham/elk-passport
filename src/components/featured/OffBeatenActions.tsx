"use client";

import { useEffect, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Link2,
  MessageCircle,
  Share2,
} from "lucide-react";

import { DID_THIS_EVENT } from "./BeenThereDoneThat";

const KEY = "ghad-otbp-saved";

const read = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/**
 * Save · share · invite for a featured Off the Beaten Path experience.
 * Save is kept on this device (no account needed); the shared board system
 * keys on Atlas ids, and this experience has none yet.
 */
export function OffBeatenActions({
  slug,
  name,
  path,
  line,
}: {
  slug: string;
  name: string;
  path: string;
  line: string;
}) {
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    queueMicrotask(() => setSaved(read().includes(slug)));
  }, [slug]);

  const url = () => new URL(path, window.location.origin).toString();
  const btn =
    "inline-flex min-h-12 items-center gap-2 rounded-full px-5 text-base font-bold ring-1 ring-black/15 bg-white text-[#111]";

  function toggle() {
    const now = read();
    const next = now.includes(slug)
      ? now.filter((s) => s !== slug)
      : [...now, slug];
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked: state still flips for this visit */
    }
    setSaved(next.includes(slug));
    setNote(next.includes(slug) ? "Saved on this device." : "Removed.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setNote("Link copied.");
    } catch {
      setNote(url());
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: name, text: line, url: url() });
        return;
      } catch {
        return;
      }
    }
    await copy();
  }

  const invite = () => {
    const body = `Want to do this with me? ${name} — ${line} ${url()}`;
    window.location.href = `sms:?&body=${encodeURIComponent(body)}`;
  };

  return (
    <div
      className="flex flex-wrap items-center gap-2"
      data-testid="otbp-actions"
    >
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(DID_THIS_EVENT))}
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#0b1d33] px-5 text-base font-bold text-white"
        data-testid="otbp-did-this"
      >
        <CheckCircle2 className="h-5 w-5" aria-hidden /> I did this!
      </button>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        className={btn}
        data-testid="otbp-save"
      >
        {saved ? (
          <BookmarkCheck className="h-5 w-5" aria-hidden />
        ) : (
          <Bookmark className="h-5 w-5" aria-hidden />
        )}
        {saved ? "Saved" : "Save"}
      </button>
      <button
        type="button"
        onClick={share}
        className={btn}
        data-testid="otbp-share"
      >
        <Share2 className="h-5 w-5" aria-hidden /> Share
      </button>
      <button
        type="button"
        onClick={invite}
        className={btn}
        data-testid="otbp-invite"
      >
        <MessageCircle className="h-5 w-5" aria-hidden /> Invite friends
      </button>
      <button
        type="button"
        onClick={copy}
        className={btn}
        aria-label="Copy link"
      >
        <Link2 className="h-5 w-5" aria-hidden />
      </button>
      <span role="status" className="text-sm text-black/60">
        {note}
      </span>
    </div>
  );
}
