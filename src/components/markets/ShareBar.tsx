"use client";

import { useState } from "react";

/**
 * **Send this guide to the people coming with you.** The phone's own share
 * sheet, a text, an email, or a copied link. Nothing reads contacts and
 * nothing is stored: the link carries `?src=guide-share&via=share`, two
 * short labels counted in aggregate (`attribution.ts`), so a shared guide
 * that brings someone in can be counted without knowing who either person is.
 */
export function ShareBar({
  path,
  title,
  origin,
}: {
  readonly path: string;
  readonly title: string;
  readonly origin: string;
}) {
  const [copied, setCopied] = useState(false);
  const url = `${origin}${path}?src=guide-share&via=share`;
  const enc = encodeURIComponent;
  const btn =
    "inline-flex min-h-11 items-center justify-center rounded-full border border-black/15 bg-white px-4 text-sm font-semibold hover:border-black focus-visible:ring-2 focus-visible:ring-black focus-visible:outline-none";

  async function share() {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* cancelled: fall through to copy */
      }
    }
    await copy();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  return (
    <div className="mt-6 flex flex-wrap gap-2" aria-label="Share this guide">
      <button type="button" onClick={share} className={btn}>
        Send to the crew
      </button>
      <a href={`sms:?&body=${enc(`${title} ${url}`)}`} className={btn}>
        Text it
      </a>
      <a
        href={`mailto:?subject=${enc(title)}&body=${enc(url)}`}
        className={btn}
      >
        Email it
      </a>
      <button type="button" onClick={copy} className={btn}>
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}
