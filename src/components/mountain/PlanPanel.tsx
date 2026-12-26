import Link from "next/link";
import { depth } from "@/domain/mountain/units";
import { Panel } from "@/components/mountain/Panel";
import { ViewLink } from "@/components/mountain/MountainControls";
import { StopActions } from "@/components/silverstar/front/StopActions";
import type { MountainDestination } from "@/domain/mountain/destinations";
import { cardWhen, eatAndDrink } from "@/domain/mountain/home";
import {
  clockWords,
  daySheet,
  longDay,
  earliestFirst,
  openRank,
  weekday,
  type DaySheet,
} from "@/domain/mountain/plan";
import { addDays } from "@/domain/silverstar/filters";
import type { Stop } from "@/domain/silverstar/stops";
import { resortFacts } from "@/domain/snow/resorts";
import type { MountainToday } from "@/domain/snow/mountainRead";
import { viewHref } from "@/domain/mountain/views";

const WD = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** Atlas's forecast for the date, when it reaches that far and names that weekday. */
function forecastFor(
  reading: MountainToday | null,
  date: string,
  today: string,
) {
  const f = reading?.live.forecast;
  if (!f) return undefined;
  const n = Math.round(
    (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) /
      86_400_000,
  );
  const hit = f[n];
  const wd = WD[new Date(`${date}T12:00:00Z`).getUTCDay()]!;
  return hit && hit.day.toLowerCase().startsWith(wd.slice(0, 3).toLowerCase())
    ? hit
    : undefined;
}

const age = (min?: number): string =>
  min === undefined
    ? ""
    : min < 60
      ? `${min} min ago`
      : min < 48 * 60
        ? `${Math.round(min / 60)} h ago`
        : `${Math.round(min / 1440)} days ago`;

type Pick = Parameters<typeof viewHref>[1];

function Step({
  n,
  id,
  title,
  hint,
  children,
  more,
  path,
  date,
}: {
  readonly n: number;
  readonly id: string;
  readonly title: string;
  readonly hint?: string;
  readonly children: React.ReactNode;
  readonly more?: { readonly view: Pick; readonly label: string };
  readonly path: string;
  readonly date: string;
}) {
  return (
    <li
      className="relative rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
      data-testid={`step-${id}`}
    >
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--mt-accent)] text-sm font-black text-[var(--mt-on-accent)]"
        >
          {n}
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="text-xl font-black">{title}</h3>
            {more && (
              <ViewLink
                path={path}
                view={more.view}
                date={date}
                className="text-sm font-black text-[var(--mt-accent)] underline-offset-2 hover:underline"
              >
                {more.label} →
              </ViewLink>
            )}
          </div>
          {hint && <p className="text-sm text-[#1b1712]/65">{hint}</p>}
          {children}
        </div>
      </div>
    </li>
  );
}

function Picks({
  rows,
  empty,
  hoursOf,
  today,
  date,
  mountain,
  dayPlan,
}: {
  readonly rows: readonly Stop[];
  readonly empty: string;
  readonly hoursOf: ReadonlyMap<string, string>;
  readonly today: string;
  readonly date: string;
  readonly mountain: string;
  readonly dayPlan: boolean;
}) {
  return rows.length === 0 ? (
    <p className="text-sm text-[#1b1712]/75">{empty}</p>
  ) : (
    <ul className="divide-y divide-black/[0.07]">
      {rows.map((s) => (
        <li key={s.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <Link
              href={`/passport/${s.id}`}
              className="font-extrabold hover:underline"
            >
              {s.title}
            </Link>
            <span className="text-sm text-[#1b1712]/70">
              {cardWhen(s, today)} · {hoursOf.get(s.id)}
            </span>
          </div>
          <StopActions
            stop={s}
            today={today}
            day={date}
            tone="light"
            mountain={mountain}
            dayPlan={dayPlan}
          />
        </li>
      ))}
    </ul>
  );
}

/**
 * **The day, in the order a day goes** (M1975): the night before or the
 * morning drive, a coffee, the mountain, a late lunch, friends, a tree, and
 * what is dated — one step at a time, each with its best few picks and a tap
 * to see them all. It replaces a stack of boxes with a sequence a couple can
 * walk down and add to.
 */
export function PlanPanel({
  dest,
  stops,
  date,
  today,
  reading,
  planHref,
  hoursUrl,
}: {
  readonly dest: MountainDestination;
  readonly stops: readonly Stop[];
  readonly date: string;
  readonly today: string;
  readonly reading: MountainToday | null;
  readonly planHref: string;
  readonly hoursUrl?: string;
}) {
  const facts = resortFacts(dest.id);
  const sheet: DaySheet = daySheet(stops, facts, date);
  const eve = daySheet(stops, facts, addDays(date, -1));
  const groups = eatAndDrink(stops, date);
  const hoursOf = new Map(sheet.eats.map((e) => [e.stop.id, e.hours]));
  const pick = (id: string) =>
    (groups.find((g) => g.id === id)?.rows ?? [])
      .map((h) => h.stop)
      .sort(
        (a, b) => openRank(hoursOf.get(a.id)) - openRank(hoursOf.get(b.id)),
      );
  const used = new Set<string>();
  const fresh = (rows: Stop[]): Stop[] => {
    const out = rows.filter((r) => !used.has(r.id)).slice(0, 2);
    for (const r of out) used.add(r.id);
    return out;
  };
  const coffee = fresh(
    pick("coffee").sort((a, b) =>
      earliestFirst(hoursOf.get(a.id), hoursOf.get(b.id)),
    ),
  );
  const lunch = fresh(pick("lunch"));
  const meet = fresh(pick("apres"));
  const forecast = forecastFor(reading, date, today);
  const live = date === today ? reading?.live : undefined;
  const night = eve.events.filter(
    (s) => /night/i.test(s.title) || (s.when.startMin ?? 0) >= 17 * 60,
  );
  const p = dest.practical;
  return (
    <Panel
      view="plan"
      id="day"
      kicker={`Your day at ${dest.name}`}
      title={longDay(date)}
      line="Walk down it: decide the night, add what you like with + My day, and send it to the person you're going with."
      testId="your-day"
    >
      <ol className="space-y-4" data-testid="day-steps">
        {/* 1 · the night before, or the drive */}
        <Step
          path={dest.path}
          date={date}
          n={1}
          id="night"
          title={`${weekday(addDays(date, -1))} night, or ${weekday(date)} morning?`}
          hint="The one decision that shapes the rest."
          more={{ view: "stay", label: "Compare staying and driving" }}
        >
          <ul className="space-y-1.5 text-[15px]">
            <li>
              <strong>Stay:</strong>{" "}
              {night.length > 0
                ? `${night[0]!.title} is dated ${weekday(addDays(date, -1))} evening.`
                : `Atlas lists nothing dated on ${weekday(addDays(date, -1))} evening.`}{" "}
              First chair is a walk away.
            </li>
            <li>
              <strong>Drive:</strong>{" "}
              {sheet.liftHours
                ? `lifts start ${clockWords(sheet.liftHours.from)} (as published)`
                : "lift hours aren't published for that day"}
              ; the road is yours to check
              {p?.road ? (
                <>
                  {" "}
                  (
                  <a
                    href={p.road.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline"
                  >
                    {p.road.by.split(" (")[0]} ↗
                  </a>
                  )
                </>
              ) : null}
              .
            </li>
          </ul>
        </Step>

        {/* 2 · coffee */}
        <Step
          path={dest.path}
          date={date}
          n={2}
          id="coffee"
          title="An early coffee"
          hint="Where the day can start."
          more={{ view: "coffee", label: "All coffee & breakfast" }}
        >
          <Picks
            rows={coffee}
            hoursOf={hoursOf}
            today={today}
            date={date}
            mountain={dest.name}
            dayPlan={Boolean(dest.guide)}
            empty={`Atlas holds no coffee place on ${dest.name} yet.`}
          />
        </Step>

        {/* 3 · the mountain */}
        <Step
          path={dest.path}
          date={date}
          n={3}
          id="mountain"
          title="Conditions and terrain"
          hint={`What ${dest.name} says about ${weekday(date)}.`}
          more={{ view: "lifts", label: "Lifts & runs" }}
        >
          <ul className="space-y-1.5 text-[15px]" data-testid="day-mountain">
            {sheet.season.state === "open" && (
              <li>
                Inside the resort&apos;s published season
                {sheet.season.quote ? ` (“${sheet.season.quote}”)` : ""}.
              </li>
            )}
            {sheet.season.state === "before" && (
              <li>
                <strong>Before the resort&apos;s published opening</strong>: “
                {sheet.season.quote}”.
              </li>
            )}
            {sheet.season.state === "after" && (
              <li>After the resort&apos;s published closing day.</li>
            )}
            {sheet.season.state === "unknown" && (
              <li>The resort&apos;s season isn&apos;t published here yet.</li>
            )}
            {sheet.liftHours && (
              <li data-testid="day-lift-hours">
                Lifts, as published: {clockWords(sheet.liftHours.from)} to{" "}
                {clockWords(sheet.liftHours.to)} (“{sheet.liftHours.quote}”).
              </li>
            )}
            {forecast && (
              <li data-testid="day-forecast">
                Forecast: {forecast.sky}, {forecast.highLow}
                {forecast.snowCm > 0
                  ? `, ${depth(forecast.snowCm, dest.units)} of snow`
                  : ""}
                .
              </li>
            )}
            {live?.lifts ? (
              <li data-testid="day-live">
                {live.state === "fresh" ? "● Live" : "◆ Old reading"}:{" "}
                {live.lifts.open} of {live.lifts.of} lifts and{" "}
                {live.trails?.open ?? "?"} of {live.trails?.of ?? "?"} runs open
                {live.ageMinutes !== undefined
                  ? ` · ${age(live.ageMinutes)}`
                  : ""}
                .
              </li>
            ) : (
              <li className="text-[#1b1712]/75" data-testid="day-no-live">
                {date === today
                  ? "Atlas has no lift or run reading right now — that is unknown, not closed."
                  : "Which lifts and runs are open is only known on the day."}
              </li>
            )}
          </ul>
          <p className="text-xs text-[#1b1712]/60">
            {sheet.season.caveat ? `${sheet.season.caveat} ` : ""}
            {sheet.season.checked ? `Read ${sheet.season.checked}. ` : ""}
            {hoursUrl && (
              <a
                href={hoursUrl}
                target="_blank"
                rel="noreferrer"
                className="font-bold underline"
              >
                The resort&apos;s hours ↗
              </a>
            )}
          </p>
          <ViewLink
            path={dest.path}
            view="snow"
            date={date}
            className="inline-block text-sm font-black text-[var(--mt-accent)] hover:underline"
          >
            Snow report &amp; conditions →
          </ViewLink>
        </Step>

        {/* 4 · lunch */}
        <Step
          path={dest.path}
          date={date}
          n={4}
          id="lunch"
          title="A late lunch"
          hint="After the morning."
          more={{ view: "lunch", label: "All lunch" }}
        >
          <Picks
            rows={lunch}
            hoursOf={hoursOf}
            today={today}
            date={date}
            mountain={dest.name}
            dayPlan={Boolean(dest.guide)}
            empty={`Atlas holds no lunch place on ${dest.name} yet.`}
          />
        </Step>

        {/* 5 · meet */}
        <Step
          path={dest.path}
          date={date}
          n={5}
          id="meet"
          title="Meet your friends"
          hint="Pubs and après."
          more={{ view: "apres", label: "All après & music" }}
        >
          <Picks
            rows={meet}
            hoursOf={hoursOf}
            today={today}
            date={date}
            mountain={dest.name}
            dayPlan={Boolean(dest.guide)}
            empty={`Atlas holds no pub or après place on ${dest.name} yet.`}
          />
        </Step>

        {/* 6 · a tree */}
        {p?.tree && (
          <Step
            path={dest.path}
            date={date}
            n={6}
            id="tree"
            title="A Christmas tree outing"
            hint="Only where cutting is authorised."
            more={{ view: "nearby", label: "How it works" }}
          >
            <p className="text-[15px]">
              Cutting on Crown land needs a free permit from the Natural
              Resource District you&apos;ll cut in — and not in parks, private
              land or beside lakes and streams.{" "}
              <a
                href={p.tree.url}
                target="_blank"
                rel="noreferrer"
                className="font-bold underline"
              >
                {p.tree.label} ↗
              </a>
            </p>
          </Step>
        )}
      </ol>

      {/* dated that day */}
      <div
        className="rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
        data-testid="day-events"
      >
        <h3 className="text-xl font-black">Dated on {sheet.label}</h3>
        {sheet.events.length === 0 ? (
          <p className="pt-2 text-[#1b1712]/75">
            Atlas has nothing dated on {dest.name} that day. The places above
            and the things to do are there on any day.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-black/[0.07]">
            {sheet.events.slice(0, 5).map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3"
              >
                <div>
                  <Link
                    href={`/passport/${s.id}`}
                    className="font-extrabold hover:underline"
                  >
                    {s.title}
                  </Link>
                  <p className="text-sm text-[#1b1712]/70">
                    {cardWhen(s, today)}
                  </p>
                </div>
                <StopActions
                  stop={s}
                  today={today}
                  day={date}
                  tone="light"
                  mountain={dest.name}
                  dayPlan={Boolean(dest.guide)}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link
          href={planHref}
          className="inline-flex min-h-12 items-center rounded-full bg-[var(--mt-accent)] px-6 font-black text-[var(--mt-on-accent)] uppercase"
          data-testid="open-my-day"
        >
          Open my day
        </Link>
        <Link
          href={`/snow/new?mountain=${dest.id}`}
          className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-bold ring-1 ring-black/15"
          data-testid="plan-with-crew"
        >
          Plan it with the crew
        </Link>
      </div>
    </Panel>
  );
}
