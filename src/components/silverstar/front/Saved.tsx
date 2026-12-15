"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useIdeas } from "@/lib/pocket/useIdeas";

/**
 * **What this person has saved, read once for the whole page** (M1898).
 *
 * The front page shows thirty-odd cards, each with a Save. Signed in, their
 * boards are read here once — the same `useIdeas` the Adventure Pocket and
 * Discovery use, so "Saved" on a SilverStar card, the Pocket's count and My
 * Stuff are the same Atlas boards — and every card reads its state from this.
 * Signed out, nothing is asked at all: the page already knows, and a card's
 * Save offers the sign-in without a request that could only answer 401.
 */
interface SavedOnPage {
  readonly signedIn: boolean;
  /** False until their boards have answered; a visitor is ready at once. */
  readonly ready: boolean;
  readonly has: (id: string) => boolean;
  readonly save: (id: string) => Promise<void>;
}

const Ctx = createContext<SavedOnPage | null>(null);

export function SavedOnPage({
  signedIn,
  children,
}: {
  readonly signedIn: boolean;
  readonly children: ReactNode;
}) {
  const ideas = useIdeas(signedIn);
  const { savedIds, save, ready } = ideas;
  const value = useMemo<SavedOnPage>(
    () => ({ signedIn, ready, has: (id) => savedIds.has(id), save }),
    [signedIn, ready, savedIds, save],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The page's saved state, or null on a page that reads none. */
export const useSavedOnPage = (): SavedOnPage | null => useContext(Ctx);
