"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ExperienceLocation } from "@/components/location/ExperienceLocation";
import { usePendingRegion } from "@/components/loading/Pending";
import { DISTANCES } from "@/domain/christmas/discover";
import {
  presetDates,
  shortDay,
  WHEN_CHOICES,
  whenChoicesFor,
  type WhenChoice,
} from "@/domain/christmas/when";
import { THEMES_CHANGED } from "./discoveryState";
import { rememberDistance } from "./RememberDistance";
import { setPendingAsk, setSubmittedAsk, submittedAsk } from "./pendingAsk";

const cell =
  "flex min-w-0 flex-col justify-center rounded-2xl bg-white/12 px-3 py-1.5 ring-1 ring-white/25";
const label =
  "text-[11px] font-bold tracking-[0.14em] text-[#ffd98a] uppercase";
const select =
  "min-h-11 w-full min-w-0 cursor-pointer appearance-none truncate bg-transparent pr-5 text-base font-bold text-white focus:outline-none [&>option]:text-[#082319]";

/** "Sat, Nov 28 – Sun, Nov 29" — the days This weekend means (M1184). */
function weekendDates(today: string): string {
  const { from, to } = presetDates("weekend", today);
  return from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`;
}

/**
 * **WHERE | WHEN | HOW FAR** — the three things Christmas Discover needs,
 * and nothing else before results (owner brief "Christmas discovery UX
 * repair", 2026-11-22). Where is the shared place bar (a town, a
 * neighbourhood or a landmark, or "explore another destination" for
 * somewhere that isn't home); when is a word or chosen days; how far is
 * straight-line kilometres, remembered on this browser. Each change is the
 * address, so the server answers it and the link can be shared.
 */
export function DiscoverControls({
  when,
  from,
  to,
  km,
  today,
  label: shown,
  at,
}: {
  readonly when?: WhenChoice;
  readonly from?: string;
  readonly to?: string;
  readonly km: number;
  readonly today: string;
  /** What the server says the days are: "Tonight", "Sat, Dec 5 – Sun, Dec 6". */
  readonly label: string;
  /** The town the server rendered for, so the address is not rewritten (M760). */
  readonly at?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const region = usePendingRegion();
  const current = when ?? (from || to ? "dates" : "any");
  const [choosing, setChoosing] = useState(false);
  const [days, setDays] = useState({
    from: from ?? today,
    to: to ?? from ?? today,
  });

  // `params` is the address as last *committed*. While a choice is still
  // loading, the next choice must build on the one just made, not on the old
  // address, or it silently drops it (a phone that picks Tonight and then
  // 20 km before the first answer arrives was shown every date).
  const asked = useRef<string | null>(null);
  const settled = params.toString();
  useEffect(() => {
    setSubmittedAsk(null); // the address moved: Apply, if any, has landed
    if (asked.current === settled) {
      asked.current = null;
      setPendingAsk(null);
    }
  }, [settled]);
  useEffect(() => {
    if (!region.pending) setPendingAsk(null);
  }, [region.pending]);
  // …and the menus say that choice while it loads, rather than springing
  // back to the old one for as long as Atlas takes (QA-461f05c7daf72c2e: a
  // desktop customer chose 10 km and watched "Within 30 km" for 18 s).
  const [asking, setAsking] = useState<string | null>(null);
  const showing =
    region.pending && asking !== null ? new URLSearchParams(asking) : null;
  const shownKm = showing?.get("km") ?? String(km);
  const shownWhen = showing
    ? (showing.get("when") ??
      (showing.get("from") || showing.get("to") ? "dates" : "any"))
    : current;

  // A narrower radius is answered at once for what is already on the page:
  // while the server reads, a card beyond the asked distance is not shown
  // as if it were within it (QA-ae4a7fae07d8f89c: "Within 5 km" over a 14 km
  // card for as long as a cold Atlas took). The answer replaces all of it.
  const pendingKm = showing ? Number(shownKm) : undefined;
  useEffect(() => hideBeyond(pendingKm, km), [pendingKm, km]);

  // The categories (`useThemes`) change the address in place, with
  // `history.replaceState`, and the router learns of it a beat later. A
  // choice made in that beat must build on the browser's address, not the
  // router's, or it drops the last category chosen (journey C: lights, then
  // food, then This weekend answered with lights alone).
  const go = (label: string, change: (q: URLSearchParams) => void) => {
    const next = new URLSearchParams(
      region.pending && asked.current !== null
        ? asked.current
        : (submittedAsk() ?? window.location.search),
    );
    next.delete("all");
    change(next);
    asked.current = next.toString();
    setPendingAsk(asked.current);
    setAsking(asked.current);
    lastLabel.current = label;
    region.start(label, () =>
      router.push(`${pathname}?${next.toString()}`, { scroll: false }),
    );
  };

  // The mirror of that beat (M1600): a category chosen while a choice here
  // is still loading rewrites the address in place, and the router drops
  // the navigation it was waiting for (This weekend, then food, answered
  // with food and no weekend). The choice still loading is asked again,
  // carrying the categories as they now are.
  const lastLabel = useRef("");
  const keep = useRef<() => void>(() => {});
  useEffect(() => {
    keep.current = () => {
      if (!region.pending || asked.current === null) return;
      const theme = new URLSearchParams(window.location.search).get("theme");
      go(lastLabel.current, (q) => {
        if (theme) q.set("theme", theme);
        else q.delete("theme");
      });
    };
  });
  useEffect(() => {
    const onThemes = () => keep.current();
    window.addEventListener(THEMES_CHANGED, onThemes);
    return () => window.removeEventListener(THEMES_CHANGED, onThemes);
  }, []);

  const pickWhen = (value: string) => {
    if (value === "dates") return setChoosing(true);
    setChoosing(false);
    go(value === "any" ? "Any date" : value, (q) => {
      q.delete("from");
      q.delete("to");
      if (value === "any") q.delete("when");
      else q.set("when", value);
    });
  };

  return (
    <div className="mt-3" data-testid="discover-controls">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div
          className={`${cell} col-span-2 sm:col-span-1`}
          data-testid="control-where"
        >
          <span className={label}>Where</span>
          <ExperienceLocation
            scope="christmas"
            experience="Christmas"
            {...(at ? { at } : {})}
            className="text-white"
          />
        </div>
        <label className={`${cell} relative`} data-testid="control-when">
          <span className={label}>When</span>
          <select
            aria-label="When"
            value={choosing ? "dates" : shownWhen}
            onChange={(e) => pickWhen(e.target.value)}
            className={select}
            data-testid="when-select"
          >
            {WHEN_CHOICES.filter(
              (c) =>
                c.value === current ||
                c.value === shownWhen ||
                whenChoicesFor(today).some((o) => o.value === c.value),
            ).map((c) => (
              <option key={c.value} value={c.value}>
                {c.value === "weekend"
                  ? `${c.label} · ${weekendDates(today)}`
                  : c.label}
              </option>
            ))}
            <option value="any">Any date</option>
            <option value="dates">
              {current === "dates" ? shown : "Choose dates…"}
            </option>
          </select>
          <span
            aria-hidden
            className="pointer-events-none absolute right-3 bottom-3.5 text-white/70"
          >
            ▾
          </span>
        </label>
        <label className={`${cell} relative`} data-testid="control-far">
          <span className={label}>How far</span>
          <select
            aria-label="How far"
            value={shownKm}
            onChange={(e) => {
              const next = Number(e.target.value);
              rememberDistance(next);
              go(`Within ${next} km`, (q) => q.set("km", String(next)));
            }}
            className={select}
            data-testid="km-select"
          >
            {DISTANCES.map((d) => (
              <option key={d} value={d}>
                Within {d} km
              </option>
            ))}
          </select>
          <span
            aria-hidden
            className="pointer-events-none absolute right-3 bottom-3.5 text-white/70"
          >
            ▾
          </span>
        </label>
      </div>
      {choosing && (
        <form
          className="mt-2 flex flex-wrap items-end gap-2 rounded-2xl bg-white/12 p-3 ring-1 ring-white/25"
          data-testid="choose-dates"
          onSubmit={(e) => {
            e.preventDefault();
            const end = days.to < days.from ? days.from : days.to;
            setChoosing(false);
            go("Your dates", (q) => {
              q.delete("when");
              q.set("from", days.from);
              q.set("to", end);
            });
          }}
        >
          <label className="flex min-w-0 flex-1 flex-col text-sm font-semibold">
            From
            <input
              type="date"
              required
              min={today}
              value={days.from}
              onChange={(e) => setDays({ ...days, from: e.target.value })}
              className="mt-1 min-h-11 rounded-xl bg-white px-2 text-base text-[#082319]"
            />
          </label>
          <label className="flex min-w-0 flex-1 flex-col text-sm font-semibold">
            To
            <input
              type="date"
              required
              min={days.from}
              value={days.to}
              onChange={(e) => setDays({ ...days, to: e.target.value })}
              className="mt-1 min-h-11 rounded-xl bg-white px-2 text-base text-[#082319]"
            />
          </label>
          <button
            type="submit"
            className="min-h-11 rounded-full bg-white px-5 font-bold text-[#082319]"
          >
            Show
          </button>
        </form>
      )}
    </div>
  );
}

/**
 * Hold back every card farther than `asked` km while a narrower distance is
 * loading; the returned cleanup shows them again. Cards say how far they are
 * (`data-km`); one with no measured distance is left alone.
 */
export function hideBeyond(
  asked: number | undefined,
  shown: number,
): (() => void) | undefined {
  if (asked === undefined || !(asked < shown)) return undefined;
  const held = new Set<HTMLElement>();
  const sweep = () => {
    for (const card of document.querySelectorAll<HTMLElement>("[data-km]")) {
      if (Number(card.dataset.km) > asked && card.style.display !== "none") {
        card.style.display = "none";
        held.add(card);
      }
    }
  };
  sweep();
  // The page streams: a card that arrives after the choice (a cold Atlas
  // answers the finder seconds later) is held back the same way
  // (QA-b0c9c4367a27e5c5, QA-68fbfb7c6819649a: 21 km cards under "Within 10 km").
  const watch = new MutationObserver(sweep);
  watch.observe(document.body, { childList: true, subtree: true });
  return () => {
    watch.disconnect();
    for (const card of held) card.style.display = "";
  };
}
