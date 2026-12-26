import { DEMO_COMPETITIONS } from "@/domain/competitions/demo";
import { calendar } from "@/domain/competitions/season";
import Image from "next/image";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { ResortFactsCard } from "@/components/snow/MountainFacts";
import { MountainTodaySection } from "@/components/snow/MountainToday";
import { SilverStarConditions } from "@/components/snow/SilverStarConditions";
import { ShareMountain } from "@/components/snow/ShareMountain";
import snowStyles from "@/components/snow/snow.module.css";
import { SuggestSomething } from "@/components/contributions/SuggestSomething";
import { PHOTOS } from "@/components/silverstar/photos";
import { Credit, Door } from "@/components/silverstar/front/parts";
import { CrewDayDoor } from "@/components/silverstar/front/CrewDayDoor";
import { SavedOnPage } from "@/components/silverstar/front/Saved";
import { OffBeatenCard } from "@/components/featured/OffBeatenCard";
import { ChipShelf, type ShelfGroup } from "@/components/mountain/ChipShelf";
import { CardGrid } from "@/components/mountain/CardGrid";
import { CategoryNav } from "@/components/mountain/CategoryNav";
import {
  AskBar,
  DateStrip,
  DayDock,
} from "@/components/mountain/MountainControls";
import {
  MountainCard,
  type CardContext,
} from "@/components/mountain/MountainCard";
import { MountainMap } from "@/components/mountain/MountainMap";
import { MountainPlanner } from "@/components/mountain/MountainPlanner";
import { Panel } from "@/components/mountain/Panel";
import { PlanPanel } from "@/components/mountain/PlanPanel";
import { TerrainFinder } from "@/components/mountain/TerrainFinder";
import { StayDecision } from "@/components/mountain/StayDecision";
import mountainStyles from "@/components/mountain/mountain.module.css";
import {
  Beyond,
  GetReady,
  LiftsAndRuns,
  StaySection,
  Transit,
  TreeOuting,
} from "@/components/mountain/Practical";
import {
  HORIZON_DAYS,
  clockWords,
  dateChips,
  daySheet,
  longDay,
  earliestFirst,
  openRank,
  resolveDate,
  stays,
} from "@/domain/mountain/plan";
import { addDays } from "@/domain/silverstar/filters";
import { resolveView, type ViewId } from "@/domain/mountain/views";
import { OFF_BEATEN_PATH } from "@/domain/featured/offbeaten";
import { CATEGORY_LABEL } from "@/domain/snow/challenges";
import { mountainById } from "@/domain/snow/mountains";
import { resortFacts } from "@/domain/snow/resorts";
import type { MountainToday as Reading } from "@/domain/snow/mountainRead";
import { localDay, ZONE } from "@/domain/experience/eventTime";
import { wallMinutes } from "@/domain/experience/legalTime";
import {
  MOMENT,
  challengeOfDay,
  challengeOfWeek,
  momentAt,
  type Happening,
  mountainQuestions,
  pubs,
  pulseHref,
  seshDoor,
  type Moment,
} from "@/domain/silverstar/front";
import type { MountainDestination } from "@/domain/mountain/destinations";
import { depth } from "@/domain/mountain/units";
import { dayLabel } from "@/domain/silverstar/series";
import {
  christmasOn,
  dayIdeas,
  eatAndDrink,
  offBeaten,
  sharedPictures,
  thingsToDo,
  whatsOn,
} from "@/domain/mountain/home";
import { adventureSession } from "@/lib/adventures/server";
import {
  atlasMountain,
  withDeadline,
  type AtlasMountain,
} from "../_server/mountain";
import { villageData, type VillageData } from "../_server/village";
import { seshLive } from "../_server/seshLive";
import { EventsBand } from "@/components/railjam/EventsBand";

/** The village read can take longer than the live conditions on a cold start. */
const VILLAGE_DEADLINE_MS = 9_000;
/** How long the page waits to learn whether somebody is signed in. */
const SESSION_DEADLINE_MS = 2_000;

const NONE: VillageData = {
  status: "unavailable",
  stops: [],
  other: [],
  resort: {},
  maps: [],
  services: [],
  activities: [],
  mountain: "fault",
};

/**
 * SILVERSTAR_TODAY (`YYYY-MM-DD`) and SILVERSTAR_NOW (`HH:MM`) pin the
 * resort's calendar and clock for the e2e specs, as ADVENT_TODAY does. They
 * pin every mountain page (one template, one clock).
 */
function resortClock(zone: string = ZONE): {
  today: string;
  minutes: number;
} {
  const now = new Date();
  const pinnedDay = process.env.SILVERSTAR_TODAY;
  const pinnedNow = /^(\d{2}):(\d{2})$/.exec(process.env.SILVERSTAR_NOW ?? "");
  return {
    today:
      pinnedDay && /^\d{4}-\d{2}-\d{2}$/.test(pinnedDay)
        ? pinnedDay
        : localDay(now, zone),
    minutes: pinnedNow
      ? Number(pinnedNow[1]) * 60 + Number(pinnedNow[2])
      : wallMinutes(now, zone),
  };
}

/**
 * **A mountain's page: one template, one panel at a time** (M1965; reshaped
 * M1975, "make it an awesome day"). A hero that is unmistakably this mountain,
 * a date and a sentence at the top, a category bar that stays with you, and
 * then only the category you chose — the day, conditions, lifts, coffee,
 * lunch, après, events, lessons, a bed, somewhere nearby, the map, the crew.
 * Every panel is in the page (the address names the one on show), every
 * listing is that mountain's Atlas stops read inside its own circle, and every
 * action is Passport's shared one. What differs between mountains is
 * `MountainDestination`, nothing else.
 */
export async function MountainHome({
  dest,
  date,
  view,
}: {
  readonly dest: MountainDestination;
  /** The `?date=` a visitor chose (`YYYY-MM-DD`); anything else is today. */
  readonly date?: string;
  /** The `?view=` category on show; anything else is the day. */
  readonly view?: string;
}) {
  const mountain = mountainById(dest.id);
  const facts = resortFacts(dest.id);
  const { today, minutes } = resortClock(dest.timeZone);
  const moment = momentAt(minutes);
  const chosen = resolveDate(date, today);
  const initial: ViewId = resolveView(view);

  // Started together: the village read does not wait for the snow.
  const village = withDeadline(
    villageData(null, undefined, {
      origin: dest.centre,
      withinKm: dest.withinKm,
      zone: dest.timeZone,
    }).catch(() => NONE),
    VILLAGE_DEADLINE_MS,
    () => NONE,
  );
  const signedIn = withDeadline(
    adventureSession()
      .then(Boolean)
      .catch(() => false),
    SESSION_DEADLINE_MS,
    () => false,
  );
  const sesh = seshLive().catch(() => false);
  const mt: AtlasMountain = await atlasMountain(dest.id).catch(() => ({
    route: "fault" as const,
    today: null,
    village: null,
    directory: null,
  }));
  const hero = PHOTOS[dest.hero];
  const planHref = dest.guide
    ? `${dest.guide}#my-day`
    : `/snow/new?mountain=${dest.id}`;
  const sheet = daySheet([], facts, chosen.date);
  const dateLabel = chosen.date === today ? "Today" : dayLabel(chosen.date);

  const style = {
    "--mt-accent": dest.accent,
    "--mt-on-accent": dest.onAccent,
  } as CSSProperties;

  const live = mt.today?.live;
  const snowFact =
    live && live.state !== "unavailable" && (live.lifts || live.report)
      ? chosen.date === today
        ? {
            k: "Snow",
            v:
              live.report?.baseCm !== undefined
                ? `${depth(live.report.baseCm, dest.units)} base`
                : live.lifts
                  ? `${live.lifts.open}/${live.lifts.of} lifts`
                  : "reported",
            s:
              (live.state === "fresh" ? "Live" : "Old reading") +
              (live.ageMinutes !== undefined
                ? ` · ${age(live.ageMinutes)}`
                : ""),
          }
        : {
            k: "Snow",
            v: "Only known on the day",
            s: "Atlas reads it live",
          }
      : { k: "Snow", v: "Not reported", s: "Atlas has no reading right now" };
  const seasonFact =
    sheet.season.state === "open"
      ? { k: "Season", v: "Open", s: "resort-published" }
      : sheet.season.state === "before"
        ? { k: "Season", v: "Not yet open", s: "resort-published" }
        : sheet.season.state === "after"
          ? { k: "Season", v: "Closed", s: "resort-published" }
          : { k: "Season", v: "Not published", s: "here yet" };
  const liftFact = sheet.liftHours
    ? {
        k: "Lifts",
        v: `${clockWords(sheet.liftHours.from)}–${clockWords(sheet.liftHours.to)}`,
        s: "resort-published, may change",
      }
    : { k: "Lifts", v: "Hours not read", s: "check the resort" };

  return (
    <div
      className="min-h-dvh bg-[#fbf8f3] text-[#1b1712]"
      style={style}
      data-mountain={dest.id}
    >
      <main id="top" className="pb-28" data-moment={moment}>
        {/* ── Hero: unmistakably this mountain ───────────────────────── */}
        <section
          className="relative isolate flex min-h-[46svh] flex-col justify-end overflow-hidden lg:min-h-[40svh]"
          aria-labelledby="mountain-title"
        >
          <Image
            src={hero.image}
            alt={hero.alt}
            fill
            priority
            sizes="100vw"
            className="-z-10 object-cover"
            style={{ objectPosition: hero.focus }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/20 to-black/20"
          />
          <div className="mx-auto w-full max-w-[1280px] space-y-3 px-5 pt-24 pb-14 lg:px-8">
            <p className="text-xs font-black tracking-[0.3em] text-white uppercase">
              {dest.where}
            </p>
            <h1
              id="mountain-title"
              className="text-[clamp(3rem,13vw,8rem)] leading-[0.9] font-black tracking-[-0.04em] text-white uppercase [text-shadow:0_2px_24px_rgba(0,0,0,0.35)]"
            >
              {dest.name}
            </h1>
            <span
              aria-hidden="true"
              className={`${mountainStyles.painted} block h-1.5 w-40 rounded-full`}
            />
            <p className="max-w-xl text-lg font-semibold text-white sm:text-xl">
              {dest.tagline ?? dest.line}
              <span className="block text-base font-medium text-white/85">
                First chair. Last call. Everything in between.
              </span>
            </p>
            {dest.character && (
              <ul
                className="hidden flex-wrap gap-2 sm:flex"
                data-testid="mountain-character"
              >
                {dest.character.map((c) => (
                  <li
                    key={c}
                    className="rounded-full border border-white/40 bg-black/25 px-3 py-1 text-xs font-bold text-white backdrop-blur"
                  >
                    {c}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ShareMountain
                title={`${dest.name} — Go Have A Snow Day`}
                path={dest.path}
                name={dest.name}
                className="inline-flex min-h-11 items-center rounded-full border border-white/50 bg-black/25 px-4 text-sm font-bold text-white backdrop-blur hover:bg-black/40"
              />
              <Credit id={dest.hero} />
            </div>
          </div>
        </section>

        {/* ── Pick the day, say what you want ────────────────────────── */}
        <section
          className="relative z-10 mx-auto -mt-10 max-w-[1280px] px-3 lg:px-8"
          aria-label="Choose a day and ask"
          data-testid="mountain-welcome"
        >
          <div className="space-y-4 rounded-3xl bg-white p-4 shadow-[0_20px_50px_-20px_rgba(27,23,18,0.45)] ring-1 ring-black/[0.07] sm:p-6">
            <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:gap-8 [&>*]:min-w-0">
              <div className="space-y-2">
                <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
                  What do you want to do?
                </p>
                <AskBar
                  name={dest.name}
                  discoveryAt={dest.discoveryAt}
                  planner
                  asks={[
                    ...(dest.asks ?? [
                      "Coffee before first chair",
                      "Which lifts and runs are open?",
                      "A late lunch",
                      "Where to stay",
                    ]),
                    "Plan a day for us — nobody skis",
                  ]}
                />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
                  Which day?
                </p>
                <DateStrip
                  path={dest.path}
                  chips={dateChips(today, facts)}
                  date={chosen.date}
                  today={today}
                  max={addDays(today, HORIZON_DAYS)}
                  initial={initial}
                />
              </div>
            </div>
            <dl
              className="grid grid-cols-3 gap-2 border-t border-black/[0.07] pt-4 sm:gap-4"
              data-testid="day-ribbon"
            >
              {[seasonFact, liftFact, snowFact].map((t) => (
                <div
                  key={t.k}
                  className="min-w-0"
                  data-fact={t.k.toLowerCase()}
                >
                  <dt className="text-[11px] font-black tracking-wide text-[#1b1712]/55 uppercase">
                    {t.k} · {dateLabel}
                  </dt>
                  <dd className="text-base leading-tight font-black sm:text-xl">
                    {t.v}
                  </dd>
                  <dd className="text-[11px] leading-tight text-[#1b1712]/60 sm:text-xs">
                    {t.s}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── A whole day, planned from what they said (M1983) ───────── */}
        <div className="mx-auto max-w-[1280px] px-3 lg:px-8">
          <MountainPlanner
            at={dest.id}
            name={dest.name}
            date={chosen.date}
            myDay={dest.guide ? "village" : "builder"}
          />
        </div>

        {/* ── The categories: always with you ────────────────────────── */}
        <div className="pt-6">
          <CategoryNav
            path={dest.path}
            date={chosen.asked ? chosen.date : undefined}
            initial={initial}
            dateLabel={dateLabel}
            name={dest.name}
          />
        </div>

        {/* ── One panel at a time ────────────────────────────────────── */}
        <div
          id="panels"
          className={`${mountainStyles.root} mx-auto max-w-[1280px] px-5 pb-10 lg:px-8`}
          data-mountain-root=""
          data-view={initial}
        >
          <Suspense fallback={<FeedSkeleton />}>
            <VillageSections
              dest={dest}
              village={village}
              today={today}
              date={chosen.date}
              signedIn={signedIn}
              seshLive={sesh}
              planHref={planHref}
              moment={moment}
              reading={mt.today}
              hoursUrl={facts?.links.hours}
              diningUrl={facts?.links.dining}
            />
          </Suspense>

          <Panel
            view="snow"
            id="today"
            kicker="Mountain conditions"
            title={`${dest.name} today`}
            testId="mountain-today-panel"
          >
            <MountainNow
              dest={dest}
              reading={mt.today}
              route={mt.route}
              moment={moment}
              conditionsUrl={facts?.links.conditions}
              liftsUrl={facts?.links.lifts}
            />
            <div
              id="report"
              className={`${snowStyles.root} !min-h-0 space-y-3 rounded-2xl p-4 sm:p-6`}
            >
              {mt.today ? (
                <MountainTodaySection
                  today={mt.today}
                  resortConditionsUrl={facts?.links.conditions}
                  zone={dest.timeZone}
                  units={dest.units}
                />
              ) : (
                <>
                  <SilverStarConditions
                    today={today}
                    mountainName={mountain?.name ?? dest.name}
                  />
                  <p
                    className="text-sm opacity-75"
                    data-testid="silverstar-live-pending"
                  >
                    {mt.route === "not-yet"
                      ? `Live snow, lifts and runs from Atlas arrive soon for ${dest.name}.`
                      : `Atlas isn't answering for ${dest.name} right now.`}{" "}
                    The resort&apos;s own pages have them. Passport shows no
                    figure it did not read.
                  </p>
                </>
              )}
              <ResortFactsCard
                mountain={mountain}
                facts={facts}
                today={today}
                liveOpening={mt.today?.season?.alpineOpening}
              />
            </div>
          </Panel>

          {dest.highlights && (
            <Panel
              view="lifts"
              id="terrain"
              kicker="Find your terrain"
              title={`What kind of day at ${dest.name}?`}
              line="Pick a mood. These are the mountain's own named places, in the resort's words. Open today, and how the snow is, are above."
              testId="terrain-panel"
            >
              <TerrainFinder
                mountain={dest.name}
                highlights={dest.highlights}
              />
            </Panel>
          )}

          <LiftsAndRuns
            dest={dest}
            reading={mt.today}
            liftsUrl={facts?.links.lifts}
          />
        </div>

        <p
          className="mx-auto max-w-[1280px] px-5 pt-2 text-sm text-[#1b1712]/60 lg:px-8"
          data-testid="not-affiliated"
        >
          Go Have a Day is an independent guide, not {dest.name}&apos;s own
          site. Conditions, hours and tickets are the resort&apos;s — check its
          pages before you go. More mountains on{" "}
          <Link className="underline" href="/snow">
            Snow Day
          </Link>
          .
        </p>
      </main>
    </div>
  );
}

const age = (min?: number): string =>
  min === undefined
    ? ""
    : min < 60
      ? `${min} min ago`
      : min < 48 * 60
        ? `${Math.round(min / 60)} h ago`
        : `${Math.round(min / 1440)} days ago`;

/**
 * **B. The mountain today**: weather, new snow, base, lifts and runs, each
 * from Atlas's reading of the resort's own report, with its age and source.
 * A stale reading says so; a missing one says so; nothing is invented.
 */
function MountainNow({
  dest,
  reading,
  route,
  moment,
  conditionsUrl,
  liftsUrl,
}: {
  readonly dest: MountainDestination;
  readonly reading: Reading | null;
  readonly route: AtlasMountain["route"];
  readonly moment: Moment;
  readonly conditionsUrl?: string;
  readonly liftsUrl?: string;
}) {
  const live = reading?.live;
  const r = live?.report;
  const sky = live?.forecast[0];
  const tiles =
    live && live.state !== "unavailable"
      ? ([
          sky && { k: "Weather", v: sky.highLow, s: sky.sky },
          r?.last24hCm !== undefined && {
            k: "New snow",
            v: depth(r.last24hCm, dest.units),
            s: "last 24 h",
          },
          r?.baseCm !== undefined && {
            k: "Base",
            v: depth(r.baseCm, dest.units),
            s:
              r.seasonTotalCm !== undefined
                ? `${depth(r.seasonTotalCm, dest.units)} this season`
                : undefined,
          },
          live.lifts && {
            k: "Lifts",
            v: `${live.lifts.open}/${live.lifts.of}`,
            s: "open",
          },
          live.trails && {
            k: "Runs",
            v: `${live.trails.open}/${live.trails.of}`,
            s: "open",
          },
        ].filter(Boolean) as { k: string; v: string; s?: string }[])
      : [];
  const status =
    live?.lifts && live.lifts.open === 0
      ? "No lifts reported open"
      : live?.lifts
        ? "Lifts turning"
        : undefined;
  return (
    <div data-testid="mountain-today" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          className="text-xs font-black tracking-[0.22em] text-[var(--mt-accent)] uppercase"
          data-testid="moment"
        >
          {MOMENT[moment].kicker}
        </p>
        <div className="flex flex-wrap gap-2 text-sm">
          {liftsUrl && (
            <a
              href={liftsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center rounded-full bg-white px-4 font-bold ring-1 ring-black/12"
            >
              Lifts &amp; runs, live ↗
            </a>
          )}
        </div>
      </div>
      {tiles.length ? (
        <div
          className="pt-4"
          data-testid="snow-line"
          data-reading={live!.state}
        >
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {tiles.map((t) => (
              <div
                key={t.k}
                className="rounded-2xl bg-white p-4 ring-1 ring-black/[0.07]"
              >
                <dt className="text-[11px] font-black tracking-wide text-[#1b1712]/55 uppercase">
                  {t.k}
                </dt>
                <dd className="pt-1 text-2xl leading-none font-black">{t.v}</dd>
                {t.s && (
                  <dd className="pt-1 text-xs text-[#1b1712]/60">{t.s}</dd>
                )}
              </div>
            ))}
          </dl>
          <p
            className="pt-3 text-xs text-[#1b1712]/65"
            data-testid="snow-source"
          >
            {live!.state === "fresh"
              ? "● Live"
              : "◆ Old reading — check the resort"}
            {status ? ` · ${status}` : ""} · Atlas, read from {dest.name}&apos;s
            own report
            {live!.ageMinutes !== undefined
              ? ` · ${age(live!.ageMinutes)}`
              : ""}
            {live!.note ? ` · ${live!.note}` : ""}
          </p>
        </div>
      ) : (
        <p
          className="mt-4 rounded-2xl bg-white p-5 text-[#1b1712]/80 ring-1 ring-black/[0.07]"
          data-testid="snow-line"
          data-reading="none"
        >
          {route === "not-yet"
            ? `Atlas doesn't read ${dest.name}'s snow report yet, so Passport shows no snow, lift or run numbers. `
            : `Live snow numbers for ${dest.name} aren't in right now. `}
          {conditionsUrl && (
            <a
              href={conditionsUrl}
              target="_blank"
              rel="noreferrer"
              className="font-bold underline"
            >
              The resort&apos;s own snow report ↗
            </a>
          )}
        </p>
      )}
    </div>
  );
}

/**
 * Everything from Atlas's village, streamed under the controls so a slow read
 * never holds the first screen: the day, coffee, lunch, après, events,
 * lessons and activities, a bed, somewhere nearby, the map and the crew — each
 * one panel, one shown at a time.
 */
async function VillageSections({
  dest,
  village,
  today,
  date,
  signedIn,
  seshLive: seshOn,
  planHref,
  moment,
  reading,
  hoursUrl,
  diningUrl,
}: {
  readonly moment: Moment;
  readonly dest: MountainDestination;
  readonly village: Promise<VillageData>;
  readonly today: string;
  readonly date: string;
  readonly signedIn: Promise<boolean>;
  readonly seshLive: Promise<boolean>;
  readonly planHref: string;
  readonly reading: Reading | null;
  readonly hoursUrl?: string;
  readonly diningUrl?: string;
}) {
  const [data, isSignedIn, sesh] = await Promise.all([
    village,
    signedIn,
    seshOn,
  ]);
  const facts = resortFacts(dest.id);
  const stops = data.stops;
  const sheet = daySheet(stops, facts, date);
  const hours = Object.fromEntries(
    sheet.eats.map((e) => [e.stop.id, e.hours]),
  ) as Record<string, string>;
  const ctx: CardContext = {
    today,
    day: date,
    mountain: dest.name,
    dayPlan: Boolean(dest.guide),
    shared: [...sharedPictures(stops)],
    hours,
  };
  const tabs = whatsOn(stops, today);
  const xmas = christmasOn(stops, today);
  const things = thingsToDo(stops, dest, today);
  const eat = eatAndDrink(stops, date);
  const gems = offBeaten(stops, today);
  const featured = OFF_BEATEN_PATH.filter((f) =>
    (f.in as readonly string[]).includes(dest.id),
  );
  const unavailable = data.status === "unavailable";
  const titles = Object.fromEntries(stops.map((s) => [s.id, s.title]));

  /** Open venues first, then ones that say nothing, then ones shut that day. */
  const byOpen = (rows: readonly Happening[]): Happening[] =>
    [...rows].sort(
      (a, b) => openRank(hours[a.stop.id]) - openRank(hours[b.stop.id]),
    );
  const rowsOf = (id: string): Happening[] =>
    byOpen(eat.find((g) => g.id === id)?.rows ?? []);
  /** Coffee starts a day: the earliest stated opening leads. */
  const coffeeRows = [...rowsOf("coffee")].sort((a, b) =>
    earliestFirst(hours[a.stop.id], hours[b.stop.id]),
  );
  const lunchRows = (() => {
    const seen = new Set<string>();
    return byOpen([...rowsOf("lunch"), ...rowsOf("dinner")]).filter(
      (h) => !seen.has(h.stop.id) && Boolean(seen.add(h.stop.id)),
    );
  })();
  const music: Happening[] = stops
    .filter(
      (s) =>
        (s.type === "music" || /live music|\bband\b|open mic/i.test(s.title)) &&
        s.when.day &&
        s.when.day >= date,
    )
    .sort((a, b) => a.when.day!.localeCompare(b.when.day!))
    .slice(0, 6)
    .map((stop) => ({ stop, more: 0 }));
  const dated = sheet.events.map((stop) => ({ stop, more: 0 }));

  const onGroups: ShelfGroup[] = [
    ...(date !== today
      ? [
          {
            id: "that-day",
            label: dayLabel(date),
            rows: dated,
            empty: `Atlas has nothing dated on ${dest.name} on ${longDay(date)}.`,
          },
        ]
      : []),
    ...(xmas.length
      ? [{ id: "christmas", label: "Christmas", emoji: "🎄", rows: xmas }]
      : []),
    ...tabs.map((t) => ({
      id: t.id,
      label: t.label,
      rows: t.rows,
      empty:
        t.id === "today"
          ? `Atlas has nothing dated on ${dest.name} today. The places to eat and things to do are there every day — check their hours.`
          : t.id === "tomorrow"
            ? `Atlas has nothing dated on ${dest.name} tomorrow yet.`
            : t.id === "weekend"
              ? "Nothing dated this weekend yet."
              : "Nothing else dated in the next three weeks yet.",
    })),
  ];
  const leadToday = tabs[0]!.rows.length > 0;
  const onOrdered =
    date !== today
      ? onGroups
      : leadToday
        ? [
            ...onGroups.filter((g) => g.id !== "christmas"),
            ...onGroups.filter((g) => g.id === "christmas"),
          ]
        : onGroups;

  const daily = challengeOfDay(today);
  const weekly = challengeOfWeek(today);
  const door = seshDoor(sesh, dest.id, dest.name);
  const proposals = calendar(DEMO_COMPETITIONS, { mountainId: dest.id });
  const bar = pubs(stops);
  const questions = mountainQuestions(dest.name);
  const ideas = dayIdeas(stops, dest, today, eat);
  const second = dest.second ?? dest.hero;
  const none = (what: string) =>
    `Atlas holds no ${what} on ${dest.name} yet — Passport lists none it hasn't read.`;

  return (
    <SavedOnPage signedIn={isSignedIn}>
      {data.read ? <span hidden data-village-read={data.read} /> : null}
      <DayDock titles={titles} name={dest.name} />
      {unavailable && (
        <p className="pt-6" data-testid="village-unavailable">
          <span className="block rounded-2xl bg-white p-5 text-[#1b1712]/80 ring-1 ring-black/[0.07]">
            Atlas isn&apos;t answering for {dest.name}&apos;s village right now,
            so Passport won&apos;t list places or what&apos;s on from memory.
            The snow is still live
            {dest.guide ? (
              <>
                , and the{" "}
                <Link href={dest.guide} className="underline">
                  village guide
                </Link>{" "}
                tries again
              </>
            ) : null}
            .
          </span>
        </p>
      )}

      {/* ── My day ─────────────────────────────────────────────────── */}
      <PlanPanel
        dest={dest}
        stops={stops}
        date={date}
        today={today}
        reading={reading}
        planHref={planHref}
        hoursUrl={hoursUrl}
      />

      {/* ── Coffee ─────────────────────────────────────────────────── */}
      <Panel
        view="coffee"
        photo={dest.panelPhotos?.coffee}
        kicker={`Coffee & breakfast · ${longDay(date)}`}
        title="Where the day starts"
        line="Hours are the venue's own published words for that day; where Atlas has none, it says so — it does not mean closed."
        testId="row-coffee"
        action={
          diningUrl ? (
            <a
              href={diningUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12"
            >
              The resort&apos;s dining hours ↗
            </a>
          ) : undefined
        }
      >
        <CardGrid
          rows={coffeeRows}
          ctx={ctx}
          label="Coffee and breakfast"
          empty={none("coffee place")}
        />
      </Panel>

      {/* ── Lunch ──────────────────────────────────────────────────── */}
      <Panel
        view="lunch"
        photo={dest.panelPhotos?.lunch}
        kicker={`Lunch & restaurants · ${longDay(date)}`}
        title="Something proper to eat"
        line="Venues on the mountain. Hours change through the season — each card says what Atlas knows for that day."
        testId="row-eat"
        action={
          dest.guide ? (
            <a
              href={dest.guide}
              className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12"
            >
              Every restaurant →
            </a>
          ) : undefined
        }
      >
        <CardGrid
          rows={lunchRows}
          ctx={ctx}
          label="Lunch and restaurants"
          empty={none("restaurant")}
        />
      </Panel>

      {/* ── Après & music ──────────────────────────────────────────── */}
      <Panel
        view="apres"
        photo={dest.panelPhotos?.apres}
        kicker={
          moment === "last-call"
            ? "Last call · après o'clock"
            : `Après & live music · ${longDay(date)}`
        }
        title="Meet your friends"
        line="Pubs, bars and nightlife — and live music when Atlas has it dated."
        testId="row-apres"
      >
        <div className="space-y-8">
          <CardGrid
            rows={rowsOf("apres")}
            ctx={ctx}
            label="Pubs and après"
            empty={none("pub or après place")}
          />
          <div className="space-y-3">
            <h3 className="text-2xl font-black">Live music, dated</h3>
            {music.length > 0 ? (
              <CardGrid rows={music} ctx={ctx} label="Live music" empty="" />
            ) : (
              <p
                className="rounded-2xl bg-white p-5 text-[#1b1712]/75 ring-1 ring-black/[0.07]"
                data-testid="music-empty"
              >
                Atlas lists no live music dated from {dayLabel(date)} on. Ask
                the pubs — they know who&apos;s playing.
              </p>
            )}
          </div>
        </div>
      </Panel>

      {/* ── Events ─────────────────────────────────────────────────── */}
      {!unavailable && (
        <Panel
          view="events"
          kicker="What's happening"
          title={`On at ${dest.name}`}
          testId="row-on"
          action={
            dest.guide ? (
              <a
                href={dest.guide}
                className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12"
              >
                Everything on →
              </a>
            ) : undefined
          }
        >
          <ChipShelf
            groups={onOrdered}
            ctx={ctx}
            label="What's on"
            testId="whats-on"
            grid
          />
        </Panel>
      )}

      {/* ── Lessons & winter fun ───────────────────────────────────── */}
      <Panel
        view="do"
        kicker="Explore the mountain"
        title="Lessons & winter fun"
        line={`What Atlas holds on ${dest.name} — only what it has records for.`}
        testId="row-do"
        action={
          dest.guide ? (
            <a
              href={dest.guide}
              className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12"
            >
              Filter it all →
            </a>
          ) : undefined
        }
      >
        {things.length > 0 ? (
          <ChipShelf
            groups={things.map((g) => ({
              id: g.activity.id,
              label: g.activity.label,
              emoji: g.activity.emoji,
              count: g.count,
              rows: g.rows,
            }))}
            ctx={ctx}
            label="Things to do"
            testId="things-to-do"
            grid
          />
        ) : (
          <p className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.07]">
            {none("activity")}
          </p>
        )}
      </Panel>

      {/* ── Stay ───────────────────────────────────────────────────── */}
      <Panel
        view="stay"
        id="stay"
        kicker="Where to stay"
        title="Stay, or drive up?"
        line="The honest comparison, from what's published. Prices and rooms are the hotel's — Go Have a Day shows neither."
        testId="stay-panel"
      >
        <StayDecision dest={dest} stops={stops} date={date} />
        <StaySection dest={dest} list={stays(stops, dest)} />
        <Transit dest={dest} />
        <GetReady dest={dest} />
      </Panel>

      {/* ── Nearby ─────────────────────────────────────────────────── */}
      <Panel
        view="nearby"
        id="nearby"
        kicker="Past the village"
        title="Nearby adventures"
        line="A Christmas tree, a quieter corner, the valley on the way home."
        testId="row-gems"
      >
        <div className="space-y-10">
          <TreeOuting dest={dest} />
          {(featured.length > 0 || gems.length > 0) && (
            <section className="space-y-4" data-testid="offbeat">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <h3 className="text-2xl font-black">Off the beaten path</h3>
                {featured.length > 0 && (
                  <Link
                    href="/off-the-beaten-path"
                    className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12"
                  >
                    See all →
                  </Link>
                )}
              </div>
              <div
                role="list"
                aria-label="Off the beaten path"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6"
                data-testid="silverstar-otbp"
              >
                {featured.map((f) => (
                  <div role="listitem" key={f.slug} className="flex">
                    <OffBeatenCard featured={f} today={today} />
                  </div>
                ))}
                {gems.slice(0, Math.max(0, 6 - featured.length)).map((h) => (
                  <div role="listitem" key={h.stop.id} className="flex">
                    <MountainCard stop={h.stop} more={h.more} ctx={ctx} fill />
                  </div>
                ))}
              </div>
            </section>
          )}
          <Beyond dest={dest} />
        </div>
      </Panel>

      {/* ── Map ────────────────────────────────────────────────────── */}
      <Panel
        view="map"
        id="map"
        kicker="Map"
        title={`${dest.name} on a map`}
        line="Pick what you're after; tap a number for the details and directions."
      >
        {!unavailable && stops.length > 0 ? (
          <MountainMap
            accent={dest.accent}
            layers={[
              {
                id: "do",
                label: "Things to do",
                stops: uniq(things.flatMap((g) => g.rows.map((h) => h.stop))),
              },
              {
                id: "eat",
                label: "Eat & drink",
                stops: uniq(eat.flatMap((g) => g.rows.map((h) => h.stop))),
              },
              {
                id: "on",
                label: "What's on",
                stops: uniq(onGroups.flatMap((g) => g.rows.map((h) => h.stop))),
              },
            ]}
          />
        ) : (
          <p className="rounded-2xl bg-white p-5 ring-1 ring-black/[0.07]">
            The map needs Atlas&apos;s places, which aren&apos;t in right now.
          </p>
        )}
      </Panel>

      {/* ── Crew ───────────────────────────────────────────────────── */}
      <Panel
        view="crew"
        id="crew"
        kicker="Bring your crew"
        title="Make it a day worth telling."
        line="Nothing here needs a snow day to explore — these are for when the crew wants in."
        testId="crew-doors"
      >
        <ul
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          data-testid="day-ideas"
        >
          {ideas.map((d) => (
            <li key={d.id} data-testid={`idea-${d.id}`}>
              <Link
                href={d.href}
                className="flex h-full flex-col gap-2 rounded-2xl bg-white p-5 ring-1 ring-black/[0.07] transition hover:-translate-y-0.5 hover:ring-black/25"
              >
                <span aria-hidden="true" className="text-3xl">
                  {d.emoji}
                </span>
                <span className="text-xl font-black">{d.title}</span>
                <span className="text-sm text-[#1b1712]/70">{d.line}</span>
                <span className="mt-auto pt-2 text-sm font-black text-[var(--mt-accent)]">
                  {d.cta} →
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <CrewDayDoor
            mountainId={dest.id}
            name={dest.name}
            photo={second}
            carriesDay={Boolean(dest.guide)}
          />
          <Door
            testId="door-challenge"
            href={`/snow/new?mountain=${dest.id}`}
            tone="from-[#0f5c57] to-[#07121f]"
            emoji="🏅"
            kicker={`Today's challenge · ${CATEGORY_LABEL[daily.category]}`}
            title={daily.title}
            line={daily.safety}
            cta="Take it on with the crew"
          >
            <p className="text-xs text-white/75" data-testid="weekly-challenge">
              This week: <strong>{weekly.title}</strong>. Nothing here rewards
              speed or risk — every challenge rides at the crew&apos;s most
              careful level.
            </p>
          </Door>
          <Door
            testId="door-pulse"
            href={pulseHref(questions[0]!)}
            tone="from-[#3b2a6b] to-[#0d0a1f]"
            emoji="📣"
            kicker="Mountain Pulse"
            title="Settle it on the chairlift."
            line="Ask the mountain a question, send it round and see what people really think:"
            cta="Ask your own"
          >
            <ul
              className="flex flex-wrap gap-1.5"
              data-testid="pulse-questions"
            >
              {questions.slice(0, 4).map((q) => (
                <li key={q}>
                  <Link
                    href={pulseHref(q)}
                    className="inline-flex min-h-9 items-center rounded-full border border-white/25 bg-white/10 px-3 text-xs font-bold hover:bg-white/20"
                  >
                    {q}
                  </Link>
                </li>
              ))}
            </ul>
          </Door>
          <Door
            testId="door-date-night"
            href="/datenight"
            photo={dest.id === "silverstar" ? "chalet" : undefined}
            tone="from-[#6b2a3c] to-[#1a0a10]"
            emoji={dest.id === "silverstar" ? undefined : "💞"}
            kicker="Date Night"
            title="Just the two of you."
            line="Plan a night for two in minutes and text it to the one you're taking."
            cta="Plan a date night"
          />
          <Door
            testId="door-game"
            href="/hockey"
            tone="from-[#1b3d73] to-[#070f1f]"
            emoji="🏒"
            kicker="Game night"
            title="Watch it together."
            line="Tonight's NHL games, then make a night of it with predictions and chirps for the crew."
            cta="Find the game"
          >
            {bar.length > 0 && (
              <p className="text-xs text-white/75" data-testid="game-pubs">
                Pubs on the mountain: {bar.map((s) => s.title).join(" · ")}.
                Atlas doesn&apos;t say which show the game — call ahead.
              </p>
            )}
          </Door>
          {dest.guide && (
            <Door
              testId="door-analog"
              href={`${dest.guide}#my-day`}
              tone="from-[#2b3b2b] to-[#0b120b]"
              emoji="📵"
              kicker="Go analog"
              title="Plan it, then put the phone away."
              line="Build the day in the village guide — arrive, stops in order, how it fits — and keep it in a link. Then ride."
              cta="Build my day"
            />
          )}
        </div>

        <div
          className="relative overflow-hidden rounded-[28px] border-[3px] border-[#2b2a27] bg-[#1a1712] p-6 text-[#efe6cf] shadow-[6px_6px_0_#2b2a27] sm:p-10"
          data-testid="door-sesh"
        >
          <div className="flex flex-wrap items-center gap-6">
            <span aria-hidden="true" className="text-6xl">
              ⚔️
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-black tracking-[0.22em] text-[#f3c969] uppercase">
                Sesh Wars · {dest.name}
              </p>
              <h3 className="text-3xl font-black uppercase sm:text-4xl">
                Film it. Get challenged. Let the mountain vote.
              </h3>
              <p className="max-w-2xl text-sm opacity-90">{door.line}</p>
              <p className="text-xs opacity-70">
                One competition, every mountain: riders answer each other across
                parks, and each mountain&apos;s features have their own
                champions. Not a park rider? Start a crew sesh instead: photos,
                trivia, bingo, outfits and après for the whole family, skiing or
                not.
              </p>
              {proposals.length > 0 && (
                <p
                  className="text-xs text-[#f3c969]"
                  data-testid="competition-proposals"
                >
                  Proposed, not announced:{" "}
                  {proposals.map((c) => c.title).join("; ")}. See what an
                  organizer-run event looks like, with fictional riders.
                </p>
              )}
            </div>
            <div className="flex flex-col items-start gap-2">
              <Link
                href={door.href}
                className="inline-flex min-h-12 items-center rounded-full border-2 border-[#2b2a27] bg-[#c8641e] px-6 text-sm font-extrabold text-white uppercase"
              >
                {door.cta} →
              </Link>
              <Link
                href={`/snow/new?mountain=${dest.id}&sesh=1`}
                className="inline-flex min-h-11 items-center rounded-full border-2 border-[#efe6cf] px-5 text-sm font-extrabold uppercase"
                data-testid="door-sesh-crew"
              >
                Whole mountain: start a crew sesh
              </Link>
              <Link
                href={`/snow/sesh-wars/competitions?mountain=${dest.id}`}
                className="inline-flex min-h-11 items-center rounded-full border-2 border-[#f3c969] px-5 text-sm font-extrabold text-[#f3c969] uppercase"
                data-testid="door-competitions"
              >
                Local competitions at {dest.name}
              </Link>
              <Link
                href={door.other.href}
                className="text-xs font-bold underline opacity-80"
                data-testid="door-sesh-other"
              >
                {door.other.label}
              </Link>
            </div>
          </div>
        </div>

        <EventsBand resortId={dest.id} />

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]">
          <p className="max-w-xl text-[#1b1712]/80">
            Know a night, a club, a lesson or a spot on {dest.name} we&apos;re
            missing? Locals make this page.
          </p>
          <SuggestSomething experience="snow" />
        </div>
      </Panel>

      {stops.length > 0 && (
        <p className="pt-6 text-xs text-[#1b1712]/55" data-testid="feed-source">
          Every listing on this page is an Atlas record on the mountain (
          {stops.length} within {dest.withinKm} km of the village), in
          Atlas&apos;s words; times and dates are the organiser&apos;s. Open any
          card for what Atlas doesn&apos;t say.
        </p>
      )}
    </SavedOnPage>
  );
}

const uniq = <T extends { id: string }>(xs: readonly T[]): T[] => {
  const seen = new Set<string>();
  return xs.filter((x) => !seen.has(x.id) && Boolean(seen.add(x.id)));
};

function FeedSkeleton() {
  return (
    <div
      className="mx-auto max-w-[1280px] space-y-4 px-5 pt-14 lg:px-8"
      aria-busy="true"
      aria-label="Loading what's on"
    >
      <div className="h-8 w-56 animate-pulse rounded-full bg-black/[0.06]" />
      <div className="flex gap-4 overflow-hidden lg:grid lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="aspect-[4/5] w-[78vw] max-w-[340px] shrink-0 animate-pulse rounded-2xl bg-black/[0.05] lg:w-full lg:max-w-none"
          />
        ))}
      </div>
    </div>
  );
}
