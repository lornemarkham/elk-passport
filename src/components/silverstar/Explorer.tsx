"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Card, Source, btn, btnOn, field } from "@/components/snow/kit";
import {
  NO_FILTERS,
  addDays,
  applyFilters,
  coverage,
  mountainVerdict,
  weekendDays,
  type Budget,
  type Checked,
  type Filters,
  type Where,
  type Who,
} from "@/domain/silverstar/filters";
import {
  EMPTY_PLAN,
  clock,
  decodePlan,
  encodePlan,
  type Plan,
} from "@/domain/silverstar/plan";
import {
  dayLabel,
  nextSession,
  seriesKey,
  seriesOf,
  weekdaysText,
  type Series,
} from "@/domain/silverstar/series";
import {
  TYPE_EMOJI,
  TYPE_LABEL,
  VILLAGE,
  type Stop,
  type StopType,
} from "@/domain/silverstar/stops";
import type { VillageData } from "@/app/snow/_server/village";
import { MyDay } from "./MyDay";
import { StopCard, directionsUrl } from "./StopCard";

const VillageMap = dynamic(() => import("./VillageMap"), {
  ssr: false,
  loading: () => (
    <p className="p-6 text-sm opacity-80" role="status">
      Loading the map…
    </p>
  ),
});

const STORE = "silverstar-day-v1";
type Range = "upcoming" | "today" | "tomorrow" | "weekend" | "tonight" | "day";

const AFTER: readonly (readonly [number, string])[] = [
  [-1, "Any time"],
  [9 * 60, "After 9 a.m."],
  [12 * 60, "After noon"],
  [15 * 60, "After 3 p.m."],
  [17 * 60, "After 5 p.m."],
  [19 * 60, "After 7 p.m."],
];

const WHO: readonly (readonly [Who, string])[] = [
  ["any", "Anyone"],
  ["family", "Family with kids"],
  ["couples", "Couples"],
];
const WHERE: readonly (readonly [Where, string])[] = [
  ["any", "Indoor or outdoor"],
  ["indoor", "Indoors"],
  ["outdoor", "Outdoors"],
];
const BUDGET: readonly (readonly [Budget, string])[] = [
  ["any", "Any budget"],
  ["free", "Free"],
  ["under-20", "Under $20"],
  ["under-50", "Under $50"],
];

/**
 * What a visitor is looking for, in the words they use. Each category is one
 * shelf of cards on the page; a stop belongs to exactly one.
 */
const CATEGORIES: readonly {
  readonly label: string;
  readonly types: readonly StopType[];
}[] = [
  { label: "Restaurants", types: ["dining"] },
  { label: "Après & pubs", types: ["drinks"] },
  {
    label: "Activities",
    types: ["tubing", "skating", "snowshoe", "spa", "mountain"],
  },
  { label: "Lessons & skiing", types: ["skiing"] },
  { label: "Events & live music", types: ["event", "music", "art"] },
  { label: "Stay & shops", types: ["stay", "shop"] },
];

/** A card in a shelf: a row you swipe on a phone, a grid column on a desk. */
const ITEM =
  "w-[80vw] max-w-[320px] shrink-0 snap-start md:w-auto md:max-w-none";

function useWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
}

/** One shelf: a heading and its cards, a swipeable row on a phone. */
function Shelf({
  id,
  title,
  count,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly count: number;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={id} className="text-xl font-black">
          {title}
        </h3>
        <span className="text-sm opacity-75">{count}</span>
      </div>
      <ul className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 xl:grid-cols-3">
        {children}
      </ul>
    </section>
  );
}

/**
 * **SilverStar village: what's on, where to eat, and a day you can build.**
 *
 * Atlas is the only source, answered once and filtered here (ADR 026). Every
 * filter keeps the stops Atlas can't answer for in their own "not confirmed"
 * group, so a thin corner of Atlas shrinks the confirmed list and says why,
 * instead of hiding the village or inventing answers.
 *
 * The layout is for a visitor deciding: one finder on top, the day they are
 * building beside it, shelves of cards by category, and the map alongside on a
 * desk. On a phone the shelves swipe sideways.
 */
export function Explorer({
  data,
  today,
}: {
  readonly data: VillageData;
  readonly today: string;
}) {
  const [range, setRange] = useState<Range>("upcoming");
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const [view, setView] = useState<"list" | "map">("list");
  const [selected, setSelected] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan>(EMPTY_PLAN);
  const [ready, setReady] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const wide = useWide();

  // Past events are over. Everything else is on the village's calendar.
  const stops = useMemo(
    () => data.stops.filter((s) => !s.when.day || s.when.day >= today),
    [data.stops, today],
  );
  const byId = useMemo(() => new Map(stops.map((s) => [s.id, s])), [stops]);

  // The visitor's day: from the link, else what this phone kept.
  useEffect(() => {
    const raw =
      new URLSearchParams(location.search).get("plan") ??
      localStorage.getItem(STORE);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the link and localStorage after mount: the server cannot know them
    if (raw) setPlan(decodePlan(raw));
    setReady(true);
  }, []);
  const change = useCallback((p: Plan) => {
    setPlan(p);
    try {
      localStorage.setItem(STORE, encodePlan(p));
    } catch {
      /* private mode: the day lasts until the tab closes */
    }
    const u = new URL(location.href);
    if (p.items.length) u.searchParams.set("plan", encodePlan(p));
    else u.searchParams.delete("plan");
    history.replaceState(null, "", u);
  }, []);

  const setRangeTo = (r: Range) => {
    setRange(r);
    setF((x) => {
      const base = { ...x, date: "", window: [] as string[] };
      switch (r) {
        case "upcoming":
          return { ...base, after: -1 };
        case "today":
          return { ...base, date: today, after: -1 };
        case "tomorrow":
          return { ...base, date: addDays(today, 1), after: -1 };
        case "weekend":
          return { ...base, window: weekendDays(today), after: -1 };
        case "tonight":
          return { ...base, date: today, after: 17 * 60 };
        case "day":
          return { ...base, date: x.date || today };
      }
    });
  };
  const toggleCategory = (types: readonly StopType[]) =>
    setF((x) => {
      const on = types.every((t) => x.types.includes(t));
      return {
        ...x,
        types: on
          ? x.types.filter((t) => !types.includes(t))
          : [...new Set([...x.types, ...types])],
      };
    });

  const result = useMemo(() => applyFilters(stops, f), [stops, f]);
  const cover = useMemo(() => coverage(stops), [stops]);
  // What is on, counted on what Atlas dated: a number a visitor can trust
  // before they press the button.
  const onCount = useMemo(() => {
    const n = (x: Filters) =>
      applyFilters(stops, x).matches.filter((c) => c.stop.when.day).length;
    return {
      today: n({ ...NO_FILTERS, date: today }),
      tomorrow: n({ ...NO_FILTERS, date: addDays(today, 1) }),
      weekend: n({ ...NO_FILTERS, window: weekendDays(today) }),
      tonight: n({ ...NO_FILTERS, date: today, after: 17 * 60 }),
    };
  }, [stops, today]);
  const mountainCount = useMemo(
    () => stops.filter((s) => mountainVerdict(s, "on") === "match").length,
    [stops],
  );
  const natureCount = useMemo(
    () => ({
      venue: stops.filter((s) => s.nature === "venue").length,
      event: stops.filter((s) => s.nature === "event").length,
    }),
    [stops],
  );
  const counts = useMemo(() => {
    const c = new Map<StopType, number>();
    for (const s of stops) c.set(s.type, (c.get(s.type) ?? 0) + 1);
    return c;
  }, [stops]);

  const inPlan = useMemo(() => new Set(plan.items.map((i) => i.id)), [plan]);
  const toggle = (s: Stop) =>
    change(
      inPlan.has(s.id)
        ? { ...plan, items: plan.items.filter((i) => i.id !== s.id) }
        : {
            ...plan,
            date: plan.date || s.when.day || today,
            items: [...plan.items, { id: s.id }],
          },
    );
  const planned = plan.items.flatMap((i) => byId.get(i.id) ?? []);

  const series = useMemo(() => seriesOf(stops), [stops]);
  const seriesByKey = useMemo(
    () => new Map(series.map((s) => [s.key, s])),
    [series],
  );
  // With no day chosen, a series of dated sessions is one card, not thirty.
  const dayChosen = Boolean(f.date) || f.window?.length;
  const shown = (list: readonly Checked[]) => {
    const seen = new Set<string>();
    return list.flatMap((c) => {
      const k = seriesKey(c.stop.title);
      const s = seriesByKey.get(k);
      if (!dayChosen && s && c.stop.when.day) {
        if (seen.has(k)) return [];
        seen.add(k);
        return [{ checked: c, series: s }];
      }
      return [{ checked: c, series: undefined as Series | undefined }];
    });
  };
  const dated = (list: readonly Checked[]) =>
    shown(list.filter((c) => c.stop.when.day)).sort(
      (a, b) =>
        a.checked.stop.when.day!.localeCompare(b.checked.stop.when.day!) ||
        (a.checked.stop.when.startMin ?? 0) -
          (b.checked.stop.when.startMin ?? 0),
    );
  const places = (list: readonly Checked[]) =>
    shown(list.filter((c) => !c.stop.when.day));

  const pick = (id: string) => {
    setSelected(id);
    if (!wide) setView("map");
  };
  const card = (c: Checked, s?: Series) => {
    const stop = s ? (nextSession(s, plan.date || today) ?? c.stop) : c.stop;
    return s ? (
      <SeriesCard
        key={s.key}
        series={s}
        stop={stop}
        inPlan={inPlan.has(stop.id)}
        onAdd={() => toggle(stop)}
      />
    ) : (
      <StopCard
        key={stop.id}
        stop={stop}
        resort={data.resort[stop.id]}
        unsure={c.unsure}
        inPlan={inPlan.has(stop.id)}
        selected={selected === stop.id}
        onAdd={() => toggle(stop)}
        onSelect={() => pick(stop.id)}
      />
    );
  };

  if (data.status === "unavailable")
    return (
      <Card className="space-y-2" data-testid="village-unavailable">
        <p className="font-bold">
          <Source kind="missing">Atlas</Source>
        </p>
        <p>
          Atlas isn&apos;t answering right now, so Passport won&apos;t list the
          village from memory. Try again in a little while, or use the
          resort&apos;s own pages.
        </p>
      </Card>
    );

  // Atlas places most events at the resort's one point, so a pin for each is a
  // stack on one spot: the map shows places, plus whatever is in the day or selected.
  const all: Checked[] = [...result.matches, ...result.unconfirmed];
  const mapStops = all.flatMap((c) =>
    c.stop.kind === "Event" && c.stop.id !== selected ? [] : [c.stop],
  );
  const selectedStop = selected ? byId.get(selected) : undefined;
  const dayItems = dated(result.matches);
  const placeItems = places(result.matches);
  const sureEmpty = result.matches.length === 0;
  const onMountain = f.mountain === "on";
  // A day picked, or a secondary filter set, is never hidden behind "More".
  const secondary =
    range === "day" ||
    f.after >= 0 ||
    f.who !== "any" ||
    f.where !== "any" ||
    f.budget !== "any" ||
    f.nature !== "any";
  const dayHeading =
    f.date === today
      ? "On today"
      : f.date
        ? `On ${dayLabel(f.date)}`
        : f.window?.length
          ? "This weekend"
          : "What's on";

  return (
    <div className="space-y-8" data-ready={ready ? "true" : undefined}>
      <p className="text-sm opacity-85" data-testid="coverage">
        <Source kind="live">Atlas</Source> holds <strong>{cover.total}</strong>{" "}
        things in SilverStar village: <strong>{cover.withWhen}</strong> with
        dates or hours, <strong>{cover.withSetting}</strong> that say indoors or
        out, <strong>{cover.withPrice}</strong> with a price,{" "}
        <strong>{cover.withPhoto}</strong> with a photo. What Atlas doesn&apos;t
        say is marked on the card, and a filter never reads &ldquo;not
        stated&rdquo; as a yes.
      </p>

      <section aria-labelledby="find-h" className="space-y-3">
        <h2 id="find-h" className="text-2xl font-black">
          Find something to do
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="When">
          {(
            [
              ["today", "Today", onCount.today],
              ["tomorrow", "Tomorrow", onCount.tomorrow],
              ["weekend", "This weekend", onCount.weekend],
              ["tonight", "Tonight", onCount.tonight],
              ["upcoming", "Coming up", null],
              ["day", "Pick a day", null],
            ] as const
          ).map(([r, label, n]) => (
            <button
              key={r}
              type="button"
              data-testid={`range-${r}`}
              aria-pressed={range === r}
              className={`${btn} ${range === r ? btnOn : ""}`}
              onClick={() => setRangeTo(r)}
            >
              {label}
              {n !== null ? ` (${n})` : ""}
            </button>
          ))}
        </div>
        <div
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
          role="group"
          aria-label="Kind of thing"
        >
          {CATEGORIES.filter((c) => c.types.some((t) => counts.get(t))).map(
            (c) => {
              const on = c.types.every((t) => f.types.includes(t));
              const n = c.types.reduce((a, t) => a + (counts.get(t) ?? 0), 0);
              return (
                <button
                  key={c.label}
                  type="button"
                  data-testid="category"
                  aria-pressed={on}
                  className={`${btn} shrink-0 ${on ? btnOn : ""}`}
                  onClick={() => toggleCategory(c.types)}
                >
                  <span aria-hidden="true">{TYPE_EMOJI[c.types[0]]}</span>{" "}
                  {c.label} ({n})
                </button>
              );
            },
          )}
          <button
            type="button"
            data-testid="mountain-only"
            aria-pressed={onMountain}
            className={`${btn} shrink-0 ${onMountain ? btnOn : ""}`}
            onClick={() =>
              setF((x) => ({ ...x, mountain: onMountain ? "any" : "on" }))
            }
          >
            <span aria-hidden="true">🏔️</span> On the mountain only (
            {mountainCount})
          </button>
        </div>

        <details
          className="rounded-[20px] p-4 ring-1 ring-white/10"
          open={moreOpen || secondary}
          onToggle={(e) => setMoreOpen(e.currentTarget.open)}
        >
          <summary className="cursor-pointer text-sm font-bold">
            More filters
          </summary>
          <div className="mt-4 space-y-4">
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Places or events"
              data-testid="nature"
            >
              {(
                [
                  ["any", `Everything (${stops.length})`],
                  ["venue", `Places & venues (${natureCount.venue})`],
                  ["event", `Events & dated (${natureCount.event})`],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  data-testid={`nature-${v}`}
                  aria-pressed={f.nature === v}
                  className={`${btn} ${f.nature === v ? btnOn : ""}`}
                  onClick={() => setF({ ...f, nature: v })}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <label className="text-sm font-semibold">
                Day
                <input
                  type="date"
                  min={today}
                  className={`${field} mt-1`}
                  value={f.date}
                  data-testid="filter-date"
                  onChange={(e) => {
                    setRange(e.target.value ? "day" : "upcoming");
                    setF({ ...f, date: e.target.value, window: [] });
                  }}
                />
              </label>
              <Select
                label="Time"
                value={f.after}
                options={AFTER}
                onChange={(v) => setF({ ...f, after: v })}
              />
              <Select
                label="Who's coming"
                value={f.who}
                options={WHO}
                onChange={(v) => setF({ ...f, who: v })}
              />
              <Select
                label="Inside or out"
                value={f.where}
                options={WHERE}
                onChange={(v) => setF({ ...f, where: v })}
              />
              <Select
                label="Budget"
                value={f.budget}
                options={BUDGET}
                onChange={(v) => setF({ ...f, budget: v })}
              />
            </div>
          </div>
        </details>

        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-sm" role="status" data-testid="result-count">
            {result.matches.length} confirmed
            {result.unconfirmed.length
              ? ` · ${result.unconfirmed.length} not confirmed`
              : ""}
            {result.hidden
              ? ` · ${result.hidden} left out by your filters`
              : ""}
            {f.date ? ` · ${dayLabel(f.date)}` : ""}
            {f.window?.length ? " · this weekend" : ""}
          </p>
          {isNarrowed(f, range) && (
            <button
              type="button"
              className="text-sm underline"
              onClick={() => {
                setRange("upcoming");
                setF(NO_FILTERS);
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Planning is early and one tap away: the day opens here, the results stay in view. */}
      <details
        id="my-day"
        data-testid="plan-entry"
        open={plan.items.length > 0}
        className="rounded-[20px] p-4 ring-1 ring-white/10"
      >
        <summary className="cursor-pointer text-xl font-black">
          Build your day
          <span className="ml-2 text-sm font-semibold opacity-80">
            {plan.items.length
              ? `${plan.items.length} ${plan.items.length === 1 ? "stop" : "stops"} · arrive, add, see the timing`
              : "arrive, add stops in order, see how the day fits"}
          </span>
        </summary>
        <div className="mt-4">
          <MyDay
            plan={plan}
            stops={stops}
            today={today}
            suggestDate={f.date || (f.window?.[0] ?? "")}
            onChange={change}
          />
        </div>
      </details>

      <div className="lg:hidden" role="group" aria-label="List or map">
        <button
          type="button"
          className={`${btn} ${view === "list" ? btnOn : ""}`}
          aria-pressed={view === "list"}
          onClick={() => setView("list")}
        >
          List
        </button>{" "}
        <button
          type="button"
          data-testid="show-map"
          className={`${btn} ${view === "map" ? btnOn : ""}`}
          aria-pressed={view === "map"}
          onClick={() => setView("map")}
        >
          Map
        </button>
      </div>

      <div className="gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,34%)]">
        <div
          className={`min-w-0 space-y-10 ${view === "map" ? "hidden lg:block" : ""}`}
        >
          {sureEmpty && (
            <Card data-testid="nothing-confirmed" className="space-y-1">
              <p className="font-bold">
                Nothing in Atlas is confirmed for all of that.
              </p>
              <p className="text-sm opacity-85">
                {result.unconfirmed.length
                  ? "Below are places Atlas can't confirm either way for your filters. Try another day, or loosen one filter."
                  : "Try another day, or loosen one filter. If you know of something on, you can suggest it from any Passport page."}
              </p>
            </Card>
          )}
          {dayItems.length > 0 && (
            <Shelf id="on-h" title={dayHeading} count={dayItems.length}>
              {dayItems.map(({ checked, series: s }) => (
                <li key={s?.key ?? checked.stop.id} className={ITEM}>
                  {card(checked, s)}
                </li>
              ))}
            </Shelf>
          )}
          {CATEGORIES.map((cat) => {
            const items = placeItems.filter(({ checked }) =>
              cat.types.includes(checked.stop.type),
            );
            if (!items.length) return null;
            return (
              <Shelf
                key={cat.label}
                id={`cat-${cat.label.replace(/\W+/g, "-").toLowerCase()}`}
                title={cat.label}
                count={items.length}
              >
                {items.map(({ checked, series: s }) => (
                  <li key={s?.key ?? checked.stop.id} className={ITEM}>
                    {card(checked, s)}
                  </li>
                ))}
              </Shelf>
            );
          })}
          {result.unconfirmed.length > 0 && !sureEmpty && (
            <details className="space-y-3" data-testid="unconfirmed">
              <summary className="cursor-pointer text-lg font-bold">
                {result.unconfirmed.length} more Atlas can&apos;t confirm for
                these filters
              </summary>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shown(result.unconfirmed).map(({ checked, series: s }) => (
                  <li key={s?.key ?? checked.stop.id}>{card(checked, s)}</li>
                ))}
              </ul>
            </details>
          )}
          {sureEmpty && result.unconfirmed.length > 0 && (
            <ul
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
              data-testid="unconfirmed"
            >
              {shown(result.unconfirmed).map(({ checked, series: s }) => (
                <li key={s?.key ?? checked.stop.id}>{card(checked, s)}</li>
              ))}
            </ul>
          )}
        </div>

        <div className={`${view === "list" ? "hidden lg:block" : ""}`}>
          <div
            className="space-y-3 lg:sticky lg:top-24"
            data-testid="village-map"
          >
            <div className="overflow-hidden rounded-[20px] ring-1 ring-white/10">
              {(wide || view === "map") && (
                <VillageMap
                  stops={mapStops}
                  planned={planned}
                  selected={selected}
                  onSelect={pick}
                />
              )}
            </div>
            <p className="text-xs opacity-75">
              Places Atlas has a point for. Events sit at the resort&apos;s one
              point, so they are listed, not pinned: use &ldquo;On the
              map&rdquo; to find one. Map © OpenStreetMap contributors.
            </p>
            {selectedStop && !wide && (
              <StopCard
                stop={selectedStop}
                resort={data.resort[selectedStop.id]}
                inPlan={inPlan.has(selectedStop.id)}
                selected
                onAdd={() => toggle(selectedStop)}
              />
            )}
          </div>
        </div>
      </div>

      <WeeklySchedules series={series} today={today} />

      {data.other.length > 0 && (
        <details data-testid="also-atlas" className="space-y-2">
          <summary className="cursor-pointer text-lg font-bold">
            Also in Atlas near the village ({data.other.length})
          </summary>
          <p className="text-sm opacity-85">
            Records Atlas holds here that don&apos;t fit a group above. Listed
            so nothing it holds is quietly left out.
          </p>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {data.other.map((s) => (
              <li key={s.id}>
                <strong>{s.title}</strong>
                {s.subtype ? ` · ${s.subtype}` : ""} · {s.km} km
              </li>
            ))}
          </ul>
        </details>
      )}

      <Practical data={data} stays={stops.filter((s) => s.type === "stay")} />
    </div>
  );
}

/** Whether any filter, or the range, is narrowing the list. */
function isNarrowed(f: Filters, range: Range): boolean {
  return (
    range !== "upcoming" ||
    Boolean(f.date) ||
    Boolean(f.window?.length) ||
    f.after >= 0 ||
    f.who !== "any" ||
    f.where !== "any" ||
    f.budget !== "any" ||
    f.nature !== "any" ||
    f.mountain === "on" ||
    f.types.length > 0
  );
}

function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  readonly label: string;
  readonly value: T;
  readonly options: readonly (readonly [T, string])[];
  readonly onChange: (v: T) => void;
}) {
  return (
    <label className="text-sm font-semibold">
      {label}
      <select
        className={`${field} mt-1`}
        value={String(value)}
        onChange={(e) => {
          const hit = options.find(([v]) => String(v) === e.target.value);
          if (hit) onChange(hit[0]);
        }}
      >
        {options.map(([v, l]) => (
          <option key={String(v)} value={String(v)}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function SeriesCard({
  series,
  stop,
  inPlan,
  onAdd,
}: {
  readonly series: Series;
  readonly stop: Stop;
  readonly inPlan: boolean;
  readonly onAdd: () => void;
}) {
  return (
    <Card className="flex h-full flex-col gap-2" data-testid="series-card">
      <p className="text-xs font-bold tracking-wide uppercase opacity-80">
        <span aria-hidden="true">{TYPE_EMOJI[stop.type]}</span>{" "}
        {TYPE_LABEL[stop.type]} · repeats
      </p>
      <h3 className="text-lg leading-tight font-black">{series.title}</h3>
      <p className="text-sm font-semibold">
        {weekdaysText(series.weekdays)} · {series.days.length} dates,{" "}
        {dayLabel(series.days[0])} to{" "}
        {dayLabel(series.days[series.days.length - 1])}
      </p>
      <p className="text-sm opacity-80">
        Next in Atlas: {stop.when.day ? dayLabel(stop.when.day) : "no date"}
        {series.startMin !== undefined
          ? ` · ${clock(series.startMin)}`
          : " · start time not stated"}
        . Dates are Atlas&apos;s list of sessions; a date it doesn&apos;t list
        isn&apos;t claimed.
      </p>
      <p className="text-xs opacity-75">
        Atlas doesn&apos;t say: {stop.unknown.join(", ") || "nothing missing"}.
      </p>
      <div className="mt-auto pt-1">
        <button
          type="button"
          data-testid="add-to-day"
          aria-pressed={inPlan}
          className={`${btn} ${inPlan ? btnOn : ""}`}
          onClick={onAdd}
        >
          {inPlan
            ? "✓ In my day"
            : `+ Add ${stop.when.day ? dayLabel(stop.when.day) : "next"}`}
        </button>
      </div>
    </Card>
  );
}

function WeeklySchedules({
  series,
  today,
}: {
  readonly series: readonly Series[];
  readonly today: string;
}) {
  const live = series
    .map((s) => ({ s, upcoming: s.days.filter((d) => d >= today) }))
    .filter((x) => x.upcoming.length);
  return (
    <section
      aria-labelledby="weekly-h"
      className="space-y-3"
      data-testid="weekly"
    >
      <h2 id="weekly-h" className="text-2xl font-black">
        Every week
      </h2>
      {live.length === 0 ? (
        <p className="opacity-80">
          Atlas holds no repeating schedule for the village yet, so none is
          shown.
        </p>
      ) : (
        <>
          <p className="text-sm opacity-80">
            Repeating events, read from the dates Atlas lists for each. A week
            with no date listed isn&apos;t promised.
          </p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {live.map(({ s, upcoming }) => (
              <li key={s.key}>
                <Card className="space-y-1">
                  <h3 className="font-black">{s.title}</h3>
                  <p className="text-sm font-semibold">
                    {weekdaysText(s.weekdays)}
                    {s.startMin !== undefined ? ` · ${clock(s.startMin)}` : ""}
                  </p>
                  <p className="text-sm opacity-80">
                    {upcoming.length} dates to come, {dayLabel(upcoming[0])} to{" "}
                    {dayLabel(upcoming[upcoming.length - 1])}
                  </p>
                  <details>
                    <summary className="cursor-pointer text-sm underline">
                      All dates
                    </summary>
                    <p className="pt-1 text-sm">
                      {upcoming.map(dayLabel).join(" · ")}
                    </p>
                  </details>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Practical({
  data,
  stays,
}: {
  readonly data: VillageData;
  readonly stays: readonly Stop[];
}) {
  const parking = data.maps.find((m) => /parking/i.test(m.label));
  const stay = data.services.find((l) => /stay/i.test(l.label));
  const rentals = data.services
    .filter((l) => /rental|lesson/i.test(l.label))
    .slice(0, 4);
  const pill = `${btn} inline-flex items-center`;
  return (
    <section
      aria-labelledby="practical-h"
      className="space-y-4"
      data-testid="practical"
    >
      <h2 id="practical-h" className="text-2xl font-black">
        Getting here, parking and where to stay
      </h2>
      <div className="grid gap-3 md:grid-cols-2">
        <Card className="space-y-2">
          <h3 className="font-black">Directions &amp; parking</h3>
          <p className="text-sm">
            SilverStar village is at the top of Silver Star Road, above Vernon.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              className={pill}
              href={directionsUrl(VILLAGE.latitude, VILLAGE.longitude)}
              target="_blank"
              rel="noreferrer"
            >
              Directions to the village ↗
            </a>
            {parking && (
              <a
                className={pill}
                href={parking.url}
                target="_blank"
                rel="noreferrer"
              >
                {parking.label} ↗
              </a>
            )}
          </div>
          <p className="text-xs opacity-80">
            {parking
              ? "Lot-by-lot parking, fees and winter road conditions aren't in Atlas yet; the resort's own parking map is linked above."
              : "Atlas holds no parking details yet, and Passport won't guess them: check the resort before you drive up."}
          </p>
        </Card>
        <Card className="space-y-2">
          <h3 className="font-black">Where to stay</h3>
          {stays.length ? (
            <ul className="space-y-1 text-sm">
              {stays.slice(0, 8).map((s) => (
                <li key={s.id}>
                  <strong>{s.title}</strong>
                  {s.subtype ? ` · ${s.subtype}` : ""} ·{" "}
                  {s.km <= 0.5 ? "in the village" : `${s.km} km`}{" "}
                  {s.at && (
                    <a
                      className="underline"
                      href={directionsUrl(s.at.lat, s.at.lng)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Directions
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm opacity-80">
              Atlas holds no places to stay here yet.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {stay && (
              <a
                className={pill}
                href={stay.url}
                target="_blank"
                rel="noreferrer"
              >
                Book with the resort ↗
              </a>
            )}
          </div>
          <p className="text-xs opacity-80">
            Atlas lists no prices, availability or room types, so none are
            shown.
          </p>
        </Card>
        {rentals.length > 0 && (
          <Card className="space-y-2 md:col-span-2">
            <h3 className="font-black">Gear and lessons</h3>
            <div className="flex flex-wrap gap-2">
              {rentals.map((l) => (
                <a
                  key={l.url}
                  className={pill}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {l.label} ↗
                </a>
              ))}
            </div>
            <p className="text-xs opacity-80">
              Linked to the resort&apos;s pages: Atlas doesn&apos;t hold their
              hours or prices.
            </p>
          </Card>
        )}
      </div>
    </section>
  );
}
