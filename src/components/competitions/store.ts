"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  apply,
  emptyState,
  type Action,
  type State,
} from "@/domain/competitions/engine";
import { DEMO_COMPETITIONS } from "@/domain/competitions/demo";
import type { Competition } from "@/domain/competitions/types";
import { hillDay } from "@/domain/snow/sesh/time";

/**
 * **Where the competition platform keeps things today: the organizer's own
 * device.** One localStorage key holds the state the reducer in
 * `domain/competitions/engine.ts` works on. That is the honest scope of this
 * release: an organizer can build, approve and run an event, a rider can
 * register, submit and vote, and every table is live, all on one phone or
 * laptop. Sharing an event with other people's devices needs the server tables
 * proposed in `docs/product/snow/COMPETITIONS.md`; the reducer is the same.
 */

const KEY = "gohaveaday.competitions.v1";

const SERVER: State = emptyState("");
let cache: State | null = null;
const listeners = new Set<() => void>();

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function load(): State {
  if (cache) return cache;
  let s: State | null = null;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (
      raw &&
      Array.isArray(raw.competitions) &&
      raw.data &&
      typeof raw.voter === "string"
    )
      s = raw as State;
  } catch {
    /* a corrupt value is replaced, not trusted */
  }
  cache = s ?? emptyState(newId());
  return cache;
}

function save(next: State): string | null {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return "This device is out of storage. Remove a photo or an old competition and try again.";
  }
  cache = next;
  listeners.forEach((l) => l());
  return null;
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

export type Result = { ok: true } | { ok: false; error: string };

export function useCompetitions() {
  const state = useSyncExternalStore(subscribe, load, () => SERVER);
  const hydrated = state !== SERVER;

  const dispatch = useCallback((a: Action): Result => {
    const now = new Date();
    const out = apply(load(), a, {
      today: hillDay(now),
      nowIso: now.toISOString(),
      newId,
    });
    if (!out.ok) return out;
    const err = save(out.state);
    return err ? { ok: false, error: err } : { ok: true };
  }, []);

  /** Every competition this device can see: the proposals, then its own. */
  const all: Competition[] = [...DEMO_COMPETITIONS, ...state.competitions];
  return {
    state,
    hydrated,
    all,
    mine: state.competitions,
    data: state.data,
    voter: state.voter,
    dispatch,
    newId,
    today: hydrated ? hillDay(new Date()) : "",
  };
}
