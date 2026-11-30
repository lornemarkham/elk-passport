"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, Source, btn, btnOn, field } from "@/components/snow/kit";
import {
  NO_FILTERS,
  applyFilters,
  coverage,
  isFiltered,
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
type Range = "today" | "tonight" | "upcoming" | "day";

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

const GROUPS: readonly (readonly [string, readonly StopType[]])[] = [
  ["Eat & drink", ["dining", "drinks"]],
  ["Tubing & skating", ["tubing", "skating"]],
  ["Snowshoe & Nordic", ["snowshoe"]],
  ["Live music", ["music"]],
  ["Events", ["event", "art"]],
  ["Skiing & riding", ["skiing"]],
  ["Lifts, huts & views", ["mountain"]],
  ["Spa", ["spa"]],
  ["Stay", ["stay"]],
  ["Shops", ["shop"]],
];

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

/**
 * **SilverStar village: what's on, where to eat, and a day you can build.**
 *
 * Atlas is the only source, answered once and filtered here (ADR 026). Every
 * filter keeps the stops Atlas can't answer for in their own "not confirmed"
 * group, so a thin corner of Atlas shrinks the confirmed list and says why,
 * instead of hiding the village or inventing answers.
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
    setF((x) => ({
      ...x,
      date: r === "upcoming" ? "" : r === "day" ? x.date || today : today,
      after:
        r === "tonight"
          ? 17 * 60
          : r === "today" || r === "upcoming"
            ? -1
            : x.after,
    }));
  };
  const toggleGroup = (types: readonly StopType[]) =>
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
  // What is on today and tonight, counted on what Atlas dated: a number a
  // visitor can trust before they press the button.
  const onCount = useMemo(() => {
    const n = (f: Filters) =>
      applyFilters(stops, f).matches.filter((c) => c.stop.when.day).length;
    return {
      today: n({ ...NO_FILTERS, date: today }),
      tonight: n({ ...NO_FILTERS, date: today, after: 17 * 60 }),
    };
  }, [stops, today]);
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

  const all: Checked[] = [...result.matches, ...result.unconfirmed];
  const series = useMemo(() => seriesOf(stops), [stops]);
  const seriesByKey = useMemo(
    () => new Map(series.map((s) => [s.key, s])),
    [series],
  );
  // With no day chosen, a series of dated sessions is one card, not thirty.
  const collapse = f.date === "";
  const shown = (list: readonly Checked[]) => {
    const seen = new Set<string>();
    return list.flatMap((c) => {
      const k = seriesKey(c.stop.title);
      const s = seriesByKey.get(k);
      if (collapse && s && c.stop.when.day) {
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
  const mapStops = all.flatMap((c) =>
    c.stop.kind === "Event" && c.stop.id !== selected ? [] : [c.stop],
  );
  const selectedStop = selected ? byId.get(selected) : undefined;
  const dayCards = dated(result.matches);
  const placeCards = places(result.matches);
  const sureEmpty = result.matches.length === 0;

  return (
    <div className="space-y-10" data-ready={ready ? "true" : undefined}>
      <Card className="space-y-2" data-testid="coverage">
        <p className="text-sm font-bold tracking-wide uppercase">
          <Source kind="live">Atlas</Source>
        </p>
        <p>
          Atlas holds <strong>{cover.total}</strong> things in SilverStar
          village: <strong>{cover.withWhen}</strong> with dates or hours,{" "}
          <strong>{cover.withSetting}</strong> that say indoors or out,{" "}
          <strong>{cover.withPrice}</strong> with a price and{" "}
          <strong>{cover.withPhoto}</strong> with a photo. Anything it does not
          say is marked on the card, and a filter never treats &ldquo;not
          stated&rdquo; as a yes.
        </p>
      </Card>

      <section aria-labelledby="find-h" className="space-y-4">
        <h2 id="find-h" className="text-2xl font-black">
          Find something to do
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="When">
          {(
            [
              ["today", "Today"],
              ["tonight", "Tonight"],
              ["upcoming", "Upcoming"],
              ["day", "Pick a day"],
            ] as const
          ).map(([r, label]) => (
            <button
              key={r}
              type="button"
              data-testid={`range-${r}`}
              aria-pressed={range === r}
              className={`${btn} ${range === r ? btnOn : ""}`}
              onClick={() => setRangeTo(r)}
            >
              {label}
              {r === "today" || r === "tonight" ? ` (${onCount[r]})` : ""}
            </button>
          ))}
        </div>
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
                setF({ ...f, date: e.target.value });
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
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Kind of thing"
        >
          {GROUPS.filter(([, ts]) => ts.some((t) => counts.get(t))).map(
            ([label, ts]) => {
              const on = ts.every((t) => f.types.includes(t));
              const n = ts.reduce((a, t) => a + (counts.get(t) ?? 0), 0);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  className={`${btn} ${on ? btnOn : ""}`}
                  onClick={() => toggleGroup(ts)}
                >
                  <span aria-hidden="true">{TYPE_EMOJI[ts[0]]}</span> {label} (
                  {n})
                </button>
              );
            },
          )}
          {isFiltered({ ...f, date: "" }) || f.date !== today ? (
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
          ) : null}
        </div>
        <p className="text-sm" role="status" data-testid="result-count">
          {result.matches.length} confirmed
          {result.unconfirmed.length
            ? ` · ${result.unconfirmed.length} not confirmed`
            : ""}
          {result.hidden ? ` · ${result.hidden} left out by your filters` : ""}
          {f.date ? ` · ${dayLabel(f.date)}` : ""}
        </p>
      </section>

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

      <div className="gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,42%)]">
        <div className={`space-y-8 ${view === "map" ? "hidden lg:block" : ""}`}>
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
          {dayCards.length > 0 && (
            <section aria-labelledby="on-h" className="space-y-3">
              <h3 id="on-h" className="text-xl font-black">
                {f.date === today
                  ? "On today"
                  : f.date
                    ? `On ${dayLabel(f.date)}`
                    : "What's on"}
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {dayCards.map(({ checked, series: s }) => (
                  <li key={s?.key ?? checked.stop.id}>{card(checked, s)}</li>
                ))}
              </ul>
            </section>
          )}
          {placeCards.length > 0 && (
            <section aria-labelledby="places-h" className="space-y-3">
              <h3 id="places-h" className="text-xl font-black">
                Places to eat, drink and play
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {placeCards.map(({ checked }) => (
                  <li key={checked.stop.id}>{card(checked)}</li>
                ))}
              </ul>
            </section>
          )}
          {result.unconfirmed.length > 0 && !sureEmpty && (
            <details className="space-y-3" data-testid="unconfirmed">
              <summary className="cursor-pointer text-lg font-bold">
                {result.unconfirmed.length} more Atlas can&apos;t confirm for
                these filters
              </summary>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {shown(result.unconfirmed).map(({ checked, series: s }) => (
                  <li key={s?.key ?? checked.stop.id}>{card(checked, s)}</li>
                ))}
              </ul>
            </details>
          )}
          {sureEmpty && result.unconfirmed.length > 0 && (
            <ul className="grid gap-3 sm:grid-cols-2" data-testid="unconfirmed">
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

      <MyDay
        plan={plan}
        stops={stops}
        today={today}
        suggestDate={f.date}
        onChange={change}
      />

      <Practical data={data} stays={stops.filter((s) => s.type === "stay")} />
    </div>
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
