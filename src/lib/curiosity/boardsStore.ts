"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { revive, type Boards } from "@/domain/curiosity/shelves";

/**
 * The five boards live on the person's own device (`localStorage`), so
 * browsing and saving need no account and no sign-in (doctrine §2.1: no
 * questionnaire between a human and possibility). Every mounted view hears
 * a change at once, in this tab (a window event) and in others (`storage`).
 *
 * Whether these should also become Atlas boards for signed-in people is an
 * open product question recorded in the Something-new doc, not decided here.
 */
export const KEY = "ghad-new-boards-v1";
const EVENT = "ghad-new-boards";

const raw = (): string | null => {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

const noop = () => () => {};

export function useBoards(): {
  boards: Boards;
  ready: boolean;
  update: (f: (b: Boards) => Boards) => void;
} {
  // The stored string is the snapshot (a stable primitive); the server and
  // the first client render both see "nothing stored", so hydration agrees.
  const stored = useSyncExternalStore(subscribe, raw, () => null);
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const boards = useMemo(() => revive(stored), [stored]);

  const update = useCallback((f: (b: Boards) => Boards) => {
    const next = f(revive(raw()));
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private mode or a full disk: nothing can be kept, and nothing says it was.
      return;
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { boards, ready, update };
}
