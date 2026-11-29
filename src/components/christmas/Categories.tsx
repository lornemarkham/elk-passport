"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { MoreFilters } from "./MoreFilters";
import { useThemes } from "./discoveryState";
import { discoverHref, type Ask } from "@/domain/christmas/discover";
import { availability, type FinderData } from "@/domain/christmas/finder";
import { themeById, type ThemeId } from "@/domain/christmas/themes";
import { shortDay } from "@/domain/christmas/when";
import { cn } from "@/lib/utils";

/** "tomorrow", "this weekend", "Sat, Nov 29" — said mid-sentence. */
const said = (when: string) =>
  /^(Tonight|Tomorrow|This weekend|Any date)$/.test(when)
    ? when.toLowerCase()
    : when;

/**
 * **What would you like to find?** — the categories, said once at the top
 * of the page with where, when and how far (M1175: "move the primary
 * discovery controls near the top"; "one shared discovery state"). Several
 * at a time, OR between them (M1128); each says how many it holds for this
 * place, these days and this distance, and one with none is said apart with
 * the next day it is on. A tap narrows every listing on the page at once —
 * today, coming up, Explore, seasonal favourites, further afield — through
 * the one address (`useThemes`). Ages, free and time sit beside them.
 */
export function Categories({
  data,
  ask,
  when,
  townName,
  pinsOn,
  venues,
  outage,
}: {
  readonly data: FinderData;
  readonly ask: Ask;
  /** "Tomorrow", "Sat, Nov 29 – Sun, Nov 30", "Any date". */
  readonly when: string;
  readonly townName: string;
  /** Community displays lit for the days: they count as Holiday lights. */
  readonly pinsOn: number;
  /** Ordinary restaurants, pubs and cafés in reach: they count as Food & Drink. */
  readonly venues: number;
  readonly outage: boolean;
}) {
  const { themes, toggle, clear } = useThemes();
  const dated = Boolean(ask.from || ask.to);
  const { open, closed } = availability(data, {
    ...(pinsOn ? { lights: pinsOn } : {}),
    ...(venues ? { food: venues } : {}),
  });
  const linkFor = (next: Partial<Ask>) =>
    discoverHref({ ...ask, themes, ...next });
  return (
    <div className="scroll-mt-16 space-y-2" id="filters" data-testid="filters">
      <div
        role="group"
        aria-label="What would you like to find? Choose as many as you like"
        className="-mx-4 flex snap-x [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        data-testid="categories"
      >
        <Chip
          on={themes.length === 0}
          onClick={clear}
          testId="chip-all"
          label="Everything"
          count={data.total + pinsOn}
        />
        {open.map((a) => (
          <Chip
            key={a.id}
            on={themes.includes(a.id)}
            onClick={() => toggle(a.id)}
            testId={`chip-${a.id}`}
            label={a.label}
            emoji={a.emoji}
            count={a.count}
          />
        ))}
        {/* A category somebody chose that has nothing here stays
            visible, chosen, so it can be un-chosen. */}
        {themes
          .filter((t) => !open.some((a) => a.id === t))
          .map((t) => (
            <Chip
              key={t}
              on
              onClick={() => toggle(t)}
              testId={`chip-${t}`}
              label={themeById(t).label}
              emoji={themeById(t).emoji}
              count={0}
            />
          ))}
      </div>
      {closed.length > 0 && !outage && (
        <Later
          closed={closed.filter((a) => !themes.includes(a.id))}
          dated={dated}
          when={when}
          townName={townName}
          km={ask.km}
          linkFor={linkFor}
          onPick={toggle}
        />
      )}
      <MoreFilters ask={{ ...ask, themes }} tone="night" />
    </div>
  );
}

function Chip({
  on,
  onClick,
  label,
  emoji,
  count,
  testId,
}: {
  readonly on: boolean;
  readonly onClick: () => void;
  readonly label: string;
  readonly emoji?: string;
  readonly count: number;
  readonly testId: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-full border-2 px-4 text-sm font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none",
        on
          ? "border-[#ffd98a] bg-[#ffd98a] text-[#082319]"
          : "border-white/25 bg-white/10 text-white hover:border-white/60",
      )}
      data-testid={testId}
    >
      {on ? (
        <Check className="h-4 w-4" aria-hidden />
      ) : emoji ? (
        <span aria-hidden>{emoji}</span>
      ) : null}
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 text-xs font-bold tabular-nums",
          on ? "bg-[#082319]/15" : "bg-white/15 text-white/85",
        )}
        aria-label={`${count} ${count === 1 ? "thing" : "things"}`}
      >
        {count}
      </span>
    </button>
  );
}

/**
 * **Categories with nothing for these days**, said apart — never offered as
 * if they held something. Each says the next day it is confirmed in the
 * radius, as a choice; one with none on any day says how far the nearest is.
 */
function Later({
  closed,
  dated,
  when,
  townName,
  km,
  linkFor,
  onPick,
}: {
  readonly closed: ReturnType<typeof availability>["closed"];
  readonly dated: boolean;
  readonly when: string;
  readonly townName: string;
  readonly km: number;
  readonly linkFor: (next: Partial<Ask>) => string;
  readonly onPick: (t: ThemeId) => void;
}) {
  const coming = closed.filter((a) => a.next);
  const far = closed.filter((a) => !a.next && a.nearestKm !== undefined);
  const none = closed.filter((a) => !a.next && a.nearestKm === undefined);
  if (closed.length === 0) return null;
  return (
    <div className="text-sm text-white/80" data-testid="later">
      {coming.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="font-semibold text-white">Not on {said(when)}:</span>
          {coming.map((a) => (
            <Link
              key={a.id}
              href={linkFor({
                when: undefined,
                from: a.next!,
                to: a.next!,
                themes: [a.id],
              })}
              scroll={false}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white/10 px-3 text-white ring-1 ring-white/20 hover:ring-white/50"
              data-testid={`later-${a.id}`}
            >
              <span aria-hidden>{a.emoji}</span>
              {a.label}
              <span className="font-semibold text-[#ffd98a]">
                · next {shortDay(a.next!)}
              </span>
            </Link>
          ))}
        </p>
      )}
      {far.length > 0 && (
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span className="font-semibold text-white">
            Further than {km} km:
          </span>
          {far.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onPick(a.id)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-white/10 px-3 text-white ring-1 ring-white/20 hover:ring-white/50"
              data-testid={`later-${a.id}`}
            >
              <span aria-hidden>{a.emoji}</span>
              {a.label}
              <span className="font-semibold">· {a.nearestKm} km</span>
            </button>
          ))}
        </p>
      )}
      {none.length > 0 && (
        <p className="mt-1.5" data-testid="later-none">
          {dated
            ? "Nothing confirmed nearby on any day yet"
            : `Nothing listed near ${townName} yet`}
          {": "}
          {none.map((a) => a.label).join(", ")}.
        </p>
      )}
    </div>
  );
}
