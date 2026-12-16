import Link from "next/link";
import { StopActions } from "@/components/silverstar/front/StopActions";
import { Section } from "@/components/mountain/Section";
import type { MountainDestination } from "@/domain/mountain/destinations";
import { eatAndDrink } from "@/domain/mountain/home";
import {
  HORIZON_DAYS,
  clockWords,
  stayOrDrive,
  type DateChip,
  type DaySheet,
} from "@/domain/mountain/plan";
import { cardWhen } from "@/domain/mountain/home";
import { addDays } from "@/domain/silverstar/filters";
import type { Stop } from "@/domain/silverstar/stops";
import type { MountainToday } from "@/domain/snow/mountainRead";

/**
 * **Your day** (M1970): choose a date and the page answers for it — what the
 * mountain says about that day, where to start with coffee, where to have a
 * late lunch, where to meet, and what is dated. A plain link per date (the
 * date is in the address, so a day can be sent to the one you are going
 * with) and one date box, so it works with no script at all.
 *
 * Every line is Atlas's or the resort's own published words. A venue Atlas
 * holds no hours for says so; an hour is never worked out.
 */

const WEEKDAY = [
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
  const wd = WEEKDAY[new Date(`${date}T12:00:00Z`).getUTCDay()];
  return hit && hit.day.toLowerCase().startsWith(wd!.slice(0, 3).toLowerCase())
    ? hit
    : undefined;
}

export function YourDay({
  dest,
  sheet,
  chips,
  today,
  asked,
  stops,
  reading,
  mountainNote,
  hoursUrl,
  diningUrl,
}: {
  readonly dest: MountainDestination;
  readonly sheet: DaySheet;
  readonly chips: readonly DateChip[];
  readonly today: string;
  readonly asked: boolean;
  readonly stops: readonly Stop[];
  readonly reading: MountainToday | null;
  readonly mountainNote?: string;
  readonly hoursUrl?: string;
  readonly diningUrl?: string;
}) {
  const date = sheet.date;
  const groups = eatAndDrink(stops, date);
  const hoursOf = new Map(sheet.eats.map((e) => [e.stop.id, e.hours]));
  const pick = (id: string) => groups.find((g) => g.id === id)?.rows ?? [];
  const forecast = forecastFor(reading, date, today);
  const live = date === today ? reading?.live : undefined;
  const ctx = {
    today: date,
    mountain: dest.name,
    dayPlan: Boolean(dest.guide),
  };
  const label = date === today ? `Today, ${sheet.label}` : sheet.label;

  const used = new Set<string>();
  const fresh = (rows: Stop[]): Stop[] => {
    const out = rows.filter((r) => !used.has(r.id)).slice(0, 4);
    for (const r of out) used.add(r.id);
    return out;
  };
  const slots: { id: string; title: string; hint: string; rows: Stop[] }[] = [
    {
      id: "coffee",
      title: "An early coffee",
      hint: "Where the day can start.",
      rows: fresh(pick("coffee").map((h) => h.stop)),
    },
    {
      id: "lunch",
      title: "A late lunch",
      hint: "After the morning.",
      rows: fresh(pick("lunch").map((h) => h.stop)),
    },
    {
      id: "meet",
      title: "Meet your friends",
      hint: "Pubs and après.",
      rows: fresh(pick("apres").map((h) => h.stop)),
    },
  ];

  return (
    <Section
      id="day"
      kicker={`Plan your day at ${dest.name}`}
      title={label}
      line="Pick the day. Everything below is for that day, from what Atlas and the resort publish."
      testId="your-day"
    >
      <div className="space-y-5 px-5 lg:px-8">
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="date-chips"
        >
          {chips.map((c) => (
            <Link
              key={c.date + c.label}
              href={`${dest.path}?date=${c.date}#day`}
              scroll={false}
              aria-current={c.date === date ? "date" : undefined}
              data-testid={`date-${c.label.toLowerCase().replace(/\s+/g, "-")}`}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ring-1 ${
                c.date === date
                  ? "bg-[var(--mt-accent)] text-[var(--mt-on-accent)] ring-transparent"
                  : "bg-white ring-black/15 hover:ring-black/40"
              }`}
            >
              {c.label}
            </Link>
          ))}
          <form
            method="get"
            action={`${dest.path}#day`}
            className="flex items-center gap-2"
          >
            <label className="sr-only" htmlFor="day-date">
              Choose a date
            </label>
            <input
              id="day-date"
              name="date"
              type="date"
              required
              min={today}
              max={addDays(today, HORIZON_DAYS)}
              defaultValue={date}
              className="min-h-11 rounded-full border border-black/15 bg-white px-4 text-sm"
              data-testid="date-input"
            />
            <button
              type="submit"
              className="min-h-11 rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/15 hover:ring-black/40"
            >
              Show this day
            </button>
          </form>
        </div>
        {!asked && (
          <p className="text-sm text-[#1b1712]/65">
            Showing today. Choose a day above to plan it.
          </p>
        )}

        {/* The mountain, that day */}
        <div
          className="rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
          data-testid="day-mountain"
        >
          <h3 className="text-xl font-black">The mountain on {sheet.label}</h3>
          <ul className="mt-3 space-y-2 text-[#1b1712]/85">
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
                {forecast.snowCm > 0 ? `, ${forecast.snowCm} cm of snow` : ""}.
              </li>
            )}
            {live?.lifts && (
              <li data-testid="day-live">
                Right now: {live.lifts.open} of {live.lifts.of} lifts and{" "}
                {live.trails?.open ?? "?"} of {live.trails?.of ?? "?"} runs open
                —{" "}
                <a href="#lifts" className="font-bold underline">
                  which ones
                </a>
                .
              </li>
            )}
            {!live && sheet.season.state === "open" && (
              <li className="text-sm text-[#1b1712]/70">
                Which lifts and runs are open is only known on the day —{" "}
                <a href="#lifts" className="font-bold underline">
                  see today&apos;s
                </a>
                .
              </li>
            )}
          </ul>
          <p className="mt-3 text-xs text-[#1b1712]/60">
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
          {mountainNote && (
            <p className="mt-2 text-sm text-[#1b1712]/75">{mountainNote}</p>
          )}
          <ul className="mt-3 space-y-1 text-sm text-[#1b1712]/75">
            {stayOrDrive(sheet).map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>

        {/* The day's places, in the order a day goes */}
        <div className="grid gap-4 lg:grid-cols-3" data-testid="day-slots">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
              data-testid={`slot-${slot.id}`}
            >
              <h3 className="text-xl font-black">{slot.title}</h3>
              <p className="text-sm text-[#1b1712]/65">{slot.hint}</p>
              {slot.rows.length === 0 ? (
                <p className="pt-3 text-sm text-[#1b1712]/75">
                  Atlas has none on {dest.name} yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-4">
                  {slot.rows.map((s) => (
                    <li key={s.id} className="space-y-1">
                      <Link
                        href={`/passport/${s.id}`}
                        className="font-extrabold hover:underline"
                      >
                        {s.title}
                      </Link>
                      <p className="text-sm text-[#1b1712]/70">
                        {cardWhen(s, today)} · {hoursOf.get(s.id)}
                      </p>
                      <StopActions
                        stop={s}
                        today={date}
                        tone="light"
                        mountain={dest.name}
                        dayPlan={ctx.dayPlan}
                      />
                    </li>
                  ))}
                </ul>
              )}
              {diningUrl && slot.rows.length > 0 && (
                <a
                  href={diningUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-block text-sm font-bold underline"
                >
                  The resort&apos;s dining hours &amp; menus ↗
                </a>
              )}
            </div>
          ))}
        </div>

        {/* Dated things on that day */}
        <div
          className="rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
          data-testid="day-events"
        >
          <h3 className="text-xl font-black">Dated on {sheet.label}</h3>
          {sheet.events.length === 0 ? (
            <p className="pt-2 text-[#1b1712]/75">
              Atlas has nothing dated on {dest.name} that day. The places above
              and the things to do below are there on any day.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-black/[0.07]">
              {sheet.events.slice(0, 8).map((s) => (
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
                    today={date}
                    tone="light"
                    mountain={dest.name}
                    dayPlan={ctx.dayPlan}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={
              dest.guide
                ? `${dest.guide}#my-day`
                : `/snow/new?mountain=${dest.id}`
            }
            className="inline-flex min-h-12 items-center rounded-full px-6 font-black uppercase"
            style={{ background: dest.accent, color: dest.onAccent }}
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
      </div>
    </Section>
  );
}
