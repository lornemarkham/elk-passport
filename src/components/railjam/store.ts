"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  seedDemo,
  seedPrevious,
  DEMO_ID,
  marksFor,
  finishHeatWithSamples,
} from "@/domain/railjam/seed";
import type { Out } from "@/domain/railjam/operations";
import {
  checkEntry,
  flush,
  makeEntry,
  mergeLog,
  retryDelayMs,
  type Transport,
  type Verdict,
} from "@/domain/railjam/sync";
import type {
  DemoStage,
  RailEvent,
  ScoreEntry,
  Template,
} from "@/domain/railjam/types";

/**
 * **Where the rail jam pilot keeps things: this device.** One localStorage key
 * holds the events, the event's score log (the stand-in for the server) and the
 * judge's outbox. Scores a judge enters go to the outbox first and are sent by
 * `flush` through a `Transport`; the transport here writes to the device's own
 * log, so the whole offline/online path (queue, retry, idempotent delivery,
 * refusal, correction) is the real code and is exercised for real. Putting the
 * log on a server is a transport swap, not a rewrite. Until then an event is
 * shared between tabs on one device, not between phones.
 */

const KEY = "gohaveaday.railjam.v1";

interface Persisted {
  v: 1;
  deviceId: string;
  events: RailEvent[];
  /** The "server" log: what spectators and the organizer read. */
  logs: Record<string, ScoreEntry[]>;
  /** Scores written on this device and not yet delivered. */
  outbox: ScoreEntry[];
  /** Simulated airplane mode, for demonstrating offline scoring. */
  offline: boolean;
  templates: Template[];
  lastSyncAt: string | null;
  lastError: string | null;
  rejected: { opId: string; reason: string }[];
}

const SERVER: Persisted = {
  v: 1,
  deviceId: "",
  events: [],
  logs: {},
  outbox: [],
  offline: false,
  templates: [],
  lastSyncAt: null,
  lastError: null,
  rejected: [],
};

let cache: Persisted | null = null;
const listeners = new Set<() => void>();

export const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

function fresh(): Persisted {
  const m = seedDemo("live", Date.now() - 3 * 3600_000);
  const p = seedPrevious(Date.now() - 40 * 86400_000);
  return {
    ...SERVER,
    deviceId: newId(),
    events: [m.event, p.event],
    logs: { [m.event.id]: m.log, [p.event.id]: p.log },
  };
}

function load(): Persisted {
  if (cache) return cache;
  let s: Persisted | null = null;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (
      raw &&
      raw.v === 1 &&
      Array.isArray(raw.events) &&
      raw.logs &&
      Array.isArray(raw.outbox)
    )
      s = raw as Persisted;
  } catch {
    /* a corrupt value is replaced */
  }
  cache = s ?? fresh();
  if (!s) persist(cache);
  return cache;
}

function persist(next: Persisted): string | null {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return "This device is out of storage.";
  }
  return null;
}

function save(next: Persisted): string | null {
  const err = persist(next);
  if (err) return err;
  cache = next;
  listeners.forEach((l) => l());
  return null;
}

/** Re-read from storage, so two tabs never overwrite each other with stale state. */
function latest(): Persisted {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && raw.v === 1) cache = raw as Persisted;
  } catch {
    /* keep the cache */
  }
  return load();
}

// ------------------------------------------------------------- sync

/** The transport for this build: delivers into the device's own event log. */
export const deviceTransport: Transport = {
  async push(entries) {
    const s = latest();
    if (
      s.offline ||
      (typeof navigator !== "undefined" && navigator.onLine === false)
    )
      throw new Error("No connection");
    const verdicts: Verdict[] = [];
    const logs = { ...s.logs };
    for (const e of entries) {
      const ev = s.events.find((x) => x.id === e.eventId);
      const why = ev ? checkEntry(ev, e) : "That event no longer exists.";
      if (why) {
        verdicts.push({ opId: e.opId, ok: false, reason: why });
        continue;
      }
      logs[e.eventId] = mergeLog(logs[e.eventId] ?? [], [e]);
      verdicts.push({ opId: e.opId, ok: true });
    }
    const err = save({ ...s, logs });
    if (err) throw new Error(err);
    return verdicts;
  },
};

let attempts = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

export async function syncNow(
  transport: Transport = deviceTransport,
): Promise<void> {
  if (flushing) return;
  const before = latest();
  if (before.outbox.length === 0) return;
  flushing = true;
  try {
    const r = await flush(before.outbox, transport);
    const s = latest();
    const sent = new Set(before.outbox.map((o) => o.opId));
    const stillQueued = s.outbox.filter((o) => !sent.has(o.opId));
    const left = new Set(r.remaining.map((o) => o.opId));
    const kept = before.outbox.filter((o) => left.has(o.opId));
    save({
      ...s,
      outbox: [...kept, ...stillQueued],
      lastSyncAt: r.error ? s.lastSyncAt : new Date().toISOString(),
      lastError: r.error ?? null,
      rejected: [
        ...s.rejected,
        ...r.rejected.map((x) => ({ opId: x.entry.opId, reason: x.reason })),
      ].slice(-20),
    });
    attempts = r.error ? attempts + 1 : 0;
  } finally {
    flushing = false;
  }
}

function schedule() {
  if (timer || typeof window === "undefined") return;
  const tick = async () => {
    timer = null;
    if (load().outbox.length) await syncNow();
    timer = setTimeout(
      tick,
      load().outbox.length ? retryDelayMs(attempts) : 2000,
    );
  };
  timer = setTimeout(tick, 600);
  window.addEventListener("online", () => {
    attempts = 0;
    void syncNow();
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  schedule();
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

// -------------------------------------------------------------- hook

export type Result = { ok: true } | { ok: false; error: string };

export function useRailJam() {
  const state = useSyncExternalStore(subscribe, load, () => SERVER);
  const ready = state !== SERVER;

  /** Apply an organizer operation to one event. */
  const update = useCallback(
    (
      eventId: string,
      f: (e: RailEvent, now: string, log: ScoreEntry[]) => Out,
    ): Result => {
      const s = latest();
      const ev = s.events.find((x) => x.id === eventId);
      if (!ev) return { ok: false, error: "No such event." };
      const out = f(ev, new Date().toISOString(), s.logs[eventId] ?? []);
      if (!out.ok) return out;
      const err = save({
        ...s,
        events: s.events.map((x) => (x.id === eventId ? out.event : x)),
      });
      return err ? { ok: false, error: err } : { ok: true };
    },
    [],
  );

  const addEvent = useCallback((e: RailEvent): Result => {
    const s = latest();
    const err = save({
      ...s,
      events: [...s.events, e],
      logs: { ...s.logs, [e.id]: [] },
    });
    return err ? { ok: false, error: err } : { ok: true };
  }, []);

  /** A judge's Submit: write to the outbox, then try to send. */
  const submitScore = useCallback(
    (
      eventId: string,
      a: {
        heatId: string;
        riderId: string;
        run: number;
        judgeId: string;
        marks: Record<string, number>;
        supersedes?: string;
        reason?: string;
      },
    ): Result => {
      const s = latest();
      const ev = s.events.find((x) => x.id === eventId);
      if (!ev) return { ok: false, error: "No such event." };
      const m = makeEntry(ev, {
        ...a,
        opId: newId(),
        at: new Date().toISOString(),
        deviceId: s.deviceId,
      });
      if (!m.ok) return m;
      const err = save({ ...s, outbox: [...s.outbox, m.entry] });
      if (err) return { ok: false, error: err };
      attempts = 0;
      void syncNow();
      return { ok: true };
    },
    [],
  );

  const setOffline = useCallback((offline: boolean) => {
    save({ ...latest(), offline });
    if (!offline) {
      attempts = 0;
      void syncNow();
    }
  }, []);

  const resetDemo = useCallback((stage: DemoStage) => {
    const s = latest();
    const m = seedDemo(stage, Date.now() - 3 * 3600_000);
    const p = seedPrevious(Date.now() - 40 * 86400_000);
    const mine = s.events.filter((e) => !e.demo);
    save({
      ...s,
      events: [m.event, p.event, ...mine],
      logs: {
        ...Object.fromEntries(mine.map((e) => [e.id, s.logs[e.id] ?? []])),
        [m.event.id]: m.log,
        [p.event.id]: p.log,
      },
      outbox: [],
      rejected: [],
      lastError: null,
    });
  }, []);

  /** Demo helper: the judges on other phones score whoever is on the feature. */
  const otherJudgesScore = useCallback(
    (eventId: string, exceptJudgeId?: string): Result => {
      const s = latest();
      const ev = s.events.find((x) => x.id === eventId);
      const h = ev?.heats.find((x) => x.status === "running");
      if (!ev || !h) return { ok: false, error: "No heat is running." };
      const riderId = h.riderIds[h.pos]!;
      const rider = ev.riders.find((r) => r.id === riderId)!;
      let log = s.logs[eventId] ?? [];
      let n = 0;
      for (const jid of h.judgeIds) {
        if (jid === exceptJudgeId) continue;
        if (
          log.some(
            (x) =>
              x.heatId === h.id &&
              x.riderId === riderId &&
              x.run === h.run &&
              x.judgeId === jid,
          )
        )
          continue;
        const judge = ev.judges.find((j) => j.id === jid)!;
        const m = makeEntry(ev, {
          opId: newId(),
          heatId: h.id,
          riderId,
          run: h.run,
          judgeId: jid,
          marks: marksFor(
            ev,
            rider.name,
            h.run,
            judge.name,
            `live-${s.deviceId.slice(0, 4)}`,
          ),
          at: new Date().toISOString(),
          deviceId: "other-phone",
        });
        if (m.ok) {
          log = mergeLog(log, [m.entry]);
          n++;
        }
      }
      if (!n)
        return { ok: false, error: "Everyone has already scored this run." };
      save({ ...s, logs: { ...s.logs, [eventId]: log } });
      return { ok: true };
    },
    [],
  );

  /** Demo helper (M2283): the sample judges score the rest of the running heat. */
  const finishHeat = useCallback((eventId: string): Result => {
    const s = latest();
    const ev = s.events.find((x) => x.id === eventId);
    if (!ev) return { ok: false, error: "No such event." };
    if (!ev.demo)
      return { ok: false, error: "Sample judges are for the demo event only." };
    const r = finishHeatWithSamples(
      { event: ev, log: s.logs[eventId] ?? [] },
      Date.now(),
      `walk-${s.deviceId.slice(0, 4)}-${Date.now().toString(36)}`,
    );
    if (!r.ok) return r;
    const err = save({
      ...s,
      events: s.events.map((x) => (x.id === eventId ? r.built.event : x)),
      logs: {
        ...s.logs,
        [eventId]: mergeLog(s.logs[eventId] ?? [], r.built.log),
      },
    });
    return err ? { ok: false, error: err } : { ok: true };
  }, []);

  const saveTemplate = useCallback((t: Template) => {
    const s = latest();
    save({ ...s, templates: [...s.templates.filter((x) => x.id !== t.id), t] });
  }, []);

  const eventById = (id: string) => state.events.find((e) => e.id === id);
  /** The event's log as spectators see it, plus (for a judge) their own undelivered scores. */
  const logOf = (id: string, withOutbox = false): ScoreEntry[] =>
    withOutbox
      ? mergeLog(
          state.logs[id] ?? [],
          state.outbox.filter((o) => o.eventId === id),
        )
      : (state.logs[id] ?? []);

  return {
    ready,
    state,
    events: state.events,
    templates: state.templates,
    outbox: state.outbox,
    offline: state.offline,
    deviceId: state.deviceId,
    eventById,
    logOf,
    update,
    addEvent,
    submitScore,
    setOffline,
    resetDemo,
    otherJudgesScore,
    finishHeat,
    saveTemplate,
    syncNow: () => syncNow(),
    demoId: DEMO_ID,
  };
}
