"use client";

import { useMemo } from "react";
import { useStored } from "../stored";

/**
 * **Movie evenings and films kept for My Christmas** — on this device, like
 * the rest of My Christmas List's quick adds, and named so the list can say
 * which (`names.ts` does the same for events). Nothing is sent anywhere.
 */
export interface KeptNight {
  readonly id: string;
  readonly kind: "night" | "film";
  readonly title: string;
  readonly href: string;
  readonly emoji: string;
}

export const NIGHTS_KEY = "passport.christmas.movienights";
const MAX = 40;

function parse(raw: string | null): KeptNight[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(v)) return [];
    return v.flatMap((n) => {
      const o = n as Partial<KeptNight>;
      return typeof o?.id === "string" &&
        (o.kind === "night" || o.kind === "film") &&
        typeof o.title === "string" &&
        typeof o.href === "string" &&
        o.href.startsWith("/") &&
        typeof o.emoji === "string"
        ? [
            {
              id: o.id,
              kind: o.kind,
              title: o.title.slice(0, 160),
              href: o.href,
              emoji: o.emoji.slice(0, 8),
            },
          ]
        : [];
    });
  } catch {
    return [];
  }
}

export function useKeptNights() {
  const [raw, write] = useStored(NIGHTS_KEY, "local");
  const kept = useMemo(() => parse(raw), [raw]);
  const toggle = (n: KeptNight) => {
    const has = kept.some((k) => k.id === n.id && k.kind === n.kind);
    const next = has
      ? kept.filter((k) => !(k.id === n.id && k.kind === n.kind))
      : [...kept, n].slice(-MAX);
    write(JSON.stringify(next));
    return !has;
  };
  return { kept, toggle };
}
