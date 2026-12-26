"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

const KEY = "ghad-market";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};
const read = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/**
 * **A returning visitor is met where they left off, and nobody is asked for
 * anything.** Visiting a market's guides writes one word (`denver`, `utah`)
 * to this browser's own storage; the next visit to `/markets` or any guide
 * offers a way back. Nothing is sent anywhere, so there is no account, email
 * or cookie banner to answer. (An email list is a separate, owner-approved
 * decision: it would hold personal data.)
 */
export function RememberMarket({
  market,
  names,
}: {
  readonly market?: string;
  readonly names: Readonly<Record<string, string>>;
}) {
  const stored = useSyncExternalStore(subscribe, read, () => null);
  const last = stored && names[stored] && stored !== market ? stored : null;
  useEffect(() => {
    try {
      if (market) localStorage.setItem(KEY, market);
    } catch {
      /* private mode: no memory, no harm */
    }
  }, [market]);
  if (!last) return null;
  return (
    <p className="mb-6 rounded-xl bg-black/5 px-4 py-3 text-sm">
      Welcome back.{" "}
      <Link
        href={`/markets/${last}/guides`}
        className="font-semibold underline"
      >
        Pick up your {names[last]} guides
      </Link>
      .
    </p>
  );
}
