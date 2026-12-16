"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  createBoard,
  isSignedOut,
  listBoards,
  saveExperienceToBoard,
} from "@/lib/data/boards-repo";
import {
  getStoredActiveBoardId,
  setStoredActiveBoardId,
} from "@/lib/data/activeBoardStorage";
import {
  EMPTY_PLAN,
  PLAN_STORE,
  decodePlan,
  encodePlan,
  planHref,
  withStop,
  type Plan,
} from "@/domain/silverstar/plan";
import type { Stop } from "@/domain/silverstar/stops";
import { whenLine } from "../StopCard";
import { useSavedOnPage } from "./Saved";

/** Said on this window when this phone's SilverStar day changes. */
export const DAY_CHANGED = "silverstar:day";

const DARK_BTN =
  "inline-flex min-h-10 items-center justify-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 text-[13px] font-bold backdrop-blur transition hover:bg-white/20 active:scale-95";
const LIGHT_BTN =
  "inline-flex min-h-10 items-center justify-center gap-1 rounded-full border border-black/15 bg-white px-3 text-[13px] font-bold text-[#1b1712] transition hover:border-black/40 active:scale-95";

function readPlan(): Plan {
  try {
    return decodePlan(localStorage.getItem(PLAN_STORE));
  } catch {
    return EMPTY_PLAN;
  }
}

/**
 * **Save it · add it to the day · send it to the crew** — on any SilverStar
 * card, with Passport's shared pieces only:
 *
 * - **My day** is the village guide's own day (`PLAN_STORE`, `withStop`), so
 *   what is added here is already in the guide's builder, timed there.
 * - **Save** is the same boards the place page and Discovery use. On a page
 *   inside `SavedOnPage` the boards are read once for every card (signed in)
 *   or not at all (signed out), so a card shows "Saved" on load; elsewhere the
 *   boards are asked for only when Save is pressed.
 * - **Who's in?** is the phone's own share sheet (or a copied link) with the
 *   thing, when it is, and the question — texting is the channel (§15.12,
 *   Date Night shared), never a message Passport claims to have sent.
 */
export function StopActions({
  stop,
  today,
  day,
  tone = "dark",
  mountain = "SilverStar",
  dayPlan = true,
}: {
  readonly stop: Stop;
  readonly today: string;
  /** The day the page is showing; "+ My day" plans that day (M1983). */
  readonly day?: string;
  /** The page the card sits on (M1965 mountain pages are light). */
  readonly tone?: "dark" | "light";
  /** The mountain's name, for the share text. */
  readonly mountain?: string;
  /**
   * Whether "+ My day" is offered: it is the SilverStar village guide's day,
   * so a mountain without a guide offers Save and Who's in? only.
   */
  readonly dayPlan?: boolean;
}) {
  const BTN = tone === "light" ? LIGHT_BTN : DARK_BTN;
  const [inDay, setInDay] = useState(false);
  const [href, setHref] = useState("/snow/silverstar/explore#my-day");
  const [saving, setSaving] = useState(false);
  const [savedHere, setSaved] = useState(false);
  const page = useSavedOnPage();
  const saved = savedHere || (page?.has(stop.id) ?? false);

  useEffect(() => {
    const p = readPlan();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- this phone's day is in localStorage, which the server cannot read
    setInDay(p.items.some((i) => i.id === stop.id));
    setHref(planHref(p));
  }, [stop.id]);

  const addToDay = () => {
    const before = readPlan();
    const p = withStop(before, stop, today, day);
    try {
      localStorage.setItem(PLAN_STORE, encodePlan(p));
    } catch {
      /* private mode: the link below still carries the day */
    }
    setInDay(true);
    setHref(planHref(p));
    window.dispatchEvent(new Event(DAY_CHANGED));
    const on = new Date(`${p.date}T12:00:00Z`).toLocaleDateString("en-CA", {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const moved = before.items.length > 0 && before.date !== p.date;
    toast.success(`${stop.title} is in your SilverStar day for ${on}.`, {
      ...(moved
        ? { description: `Your day moved to ${on}, the day you're looking at.` }
        : {}),
      action: {
        label: "Open my day",
        onClick: () => (window.location.href = planHref(p)),
      },
    });
  };

  const askToSignIn = () =>
    toast("Sign in to keep this", {
      description: "Your saved things wait for you on any device.",
      action: {
        label: "Sign in",
        onClick: () => {
          window.location.href = `/auth?next=${encodeURIComponent(window.location.pathname)}`;
        },
      },
    });

  const save = async () => {
    // The page already knows nobody is signed in: no request to be refused.
    if (page && !page.signedIn) return askToSignIn();
    setSaving(true);
    try {
      if (page) {
        await page.save(stop.id);
        setSaved(true);
        toast.success("Saved to My Stuff.");
        return;
      }
      const boards = await listBoards();
      const stored = getStoredActiveBoardId();
      let board = (stored && boards.find((b) => b.id === stored)) || boards[0];
      if (!board) {
        board = await createBoard("My Places");
        setStoredActiveBoardId(board.id);
      }
      await saveExperienceToBoard(board.id, stop.id);
      setSaved(true);
      toast.success("Saved to My Stuff.");
    } catch (error) {
      if (isSignedOut(error)) {
        askToSignIn();
      } else {
        toast.error("Couldn't save that. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/passport/${stop.id}`;
    const text = `Who's in? ${stop.title} at ${mountain} — ${whenLine(stop)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: stop.title, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Link copied. Paste it to the crew.");
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if ((error as Error)?.name !== "AbortError")
        toast(`Send this to the crew: ${url}`);
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5" data-testid="stop-actions">
      {!dayPlan ? null : inDay ? (
        <Link
          href={href}
          className={`${BTN} ${tone === "light" ? "border-[var(--mt-accent,#e2572b)] text-[var(--mt-accent,#e2572b)]" : "border-[var(--sn-aurora)] text-[var(--sn-aurora)]"}`}
          data-testid="in-my-day"
        >
          ✓ In my day
        </Link>
      ) : (
        <button
          type="button"
          className={BTN}
          onClick={addToDay}
          data-testid="front-add-to-day"
        >
          + My day
        </button>
      )}
      <button
        type="button"
        className={BTN}
        onClick={save}
        disabled={saving || saved}
        aria-pressed={saved}
        data-testid="front-save"
      >
        {saved ? "✓ Saved" : "♡ Save"}
      </button>
      <button
        type="button"
        className={BTN}
        onClick={share}
        data-testid="front-share"
      >
        Who&apos;s in?
      </button>
    </div>
  );
}
