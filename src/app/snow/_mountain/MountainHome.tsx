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
import {
  MountainCard,
  type CardContext,
} from "@/components/mountain/MountainCard";
import { MountainMap } from "@/components/mountain/MountainMap";
import { More, Section } from "@/components/mountain/Section";
import { YourDay } from "@/components/mountain/YourDay";
import {
  Beyond,
  GetReady,
  LiftsAndRuns,
  StaySection,
} from "@/components/mountain/Practical";
import {
  dateChips,
  daySheet,
  resolveDate,
  stays,
} from "@/domain/mountain/plan";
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
  mountainQuestions,
  pubs,
  pulseHref,
  seshDoor,
  type Moment,
} from "@/domain/silverstar/front";
import type { MountainDestination } from "@/domain/mountain/destinations";
import {
  allEats,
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
function resortClock(): { today: string; minutes: number } {
  const now = new Date();
  const pinnedDay = process.env.SILVERSTAR_TODAY;
  const pinnedNow = /^(\d{2}):(\d{2})$/.exec(process.env.SILVERSTAR_NOW ?? "");
  return {
    today:
      pinnedDay && /^\d{4}-\d{2}-\d{2}$/.test(pinnedDay)
        ? pinnedDay
        : localDay(now),
    minutes: pinnedNow
      ? Number(pinnedNow[1]) * 60 + Number(pinnedNow[2])
      : wallMinutes(now, ZONE),
  };
}

const NAV: readonly [string, string][] = [
  ["#top", "Overview"],
  ["#day", "Your Day"],
  ["#today", "Mountain Today"],
  ["#lifts", "Lifts & Runs"],
  ["#on", "What's On"],
  ["#do", "Things to Do"],
  ["#eat", "Eat & Drink"],
  ["#stay", "Stay"],
  ["#map", "Map"],
  ["#plan", "Plan a Day"],
];

/**
 * **A mountain's front page: one template, every mountain** (M1965,
 * Operation First Chair). _First chair. Last call. Everything in between._
 *
 * A. welcome · B. the mountain today · C. what's happening · D. things to do
 * · E. eat, drink & après · F. off the beaten path · the map · G. make it a
 * day · H. bring your crew · I. Sesh Wars — then the full report. White and
 * warm, the mountain's own photographs and colour; the darker treatment is
 * kept for Sesh Wars. Every listing is that mountain's Atlas stops, read
 * inside its own circle; every action is Passport's shared one. What differs
 * between mountains is `MountainDestination`, nothing else.
 */
export async function MountainHome({
  dest,
  date,
}: {
  readonly dest: MountainDestination;
  /** The `?date=` a visitor chose (`YYYY-MM-DD`); anything else is today. */
  readonly date?: string;
}) {
  const mountain = mountainById(dest.id);
  const facts = resortFacts(dest.id);
  const { today, minutes } = resortClock();
  const moment = momentAt(minutes);
  const chosen = resolveDate(date, today);

  // Started together: the village read does not wait for the snow.
  const village = withDeadline(
    villageData(null, undefined, {
      origin: dest.centre,
      withinKm: dest.withinKm,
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

  const style = {
    "--mt-accent": dest.accent,
    "--mt-on-accent": dest.onAccent,
  } as CSSProperties;

  return (
    <div
      className="min-h-dvh bg-[#fbf8f3] text-[#1b1712]"
      style={style}
      data-mountain={dest.id}
    >
      <main id="top" className="pb-24" data-moment={moment}>
        {/* ── A. Welcome to the mountain ─────────────────────────────── */}
        <section
          className="relative isolate flex min-h-[72svh] flex-col justify-end overflow-hidden"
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
            className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/30 to-black/10"
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-r from-black/55 via-black/15 to-transparent"
          />
          <div className="mx-auto w-full max-w-[1280px] space-y-5 px-5 pt-28 pb-10 lg:px-8">
            <p className="text-xs font-black tracking-[0.3em] text-white uppercase">
              {dest.name} · {dest.where}
            </p>
            <h1
              id="mountain-title"
              className="max-w-4xl text-[clamp(2.6rem,9vw,6.5rem)] leading-[0.95] font-black tracking-[-0.03em] text-white uppercase"
            >
              First chair.
              <br />
              <span style={{ color: dest.glow }}>Last call.</span>
              <br />
              <span className="text-[0.55em] tracking-[-0.01em] text-white normal-case">
                Everything in between.
              </span>
            </h1>
            <p className="max-w-xl text-lg font-semibold text-white/95">
              {dest.line}
            </p>
            {dest.character && (
              <ul
                className="flex flex-wrap gap-2"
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
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={planHref}
                className="inline-flex min-h-12 items-center rounded-full px-7 font-black uppercase shadow-lg"
                style={{ background: dest.accent, color: dest.onAccent }}
                data-testid="hero-plan"
              >
                Plan a day
              </Link>
              <a
                href="#on"
                className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-bold text-[#1b1712] hover:bg-white/90"
              >
                What&apos;s on
              </a>
              <Link
                href={`/snow/new?mountain=${dest.id}`}
                className="inline-flex min-h-12 items-center rounded-full border border-white/70 px-6 font-bold text-white backdrop-blur hover:bg-white/15"
              >
                Bring the crew
              </Link>
            </div>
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

        {/* ── Navigation ─────────────────────────────────────────────── */}
        <nav
          aria-label={`${dest.name} sections`}
          className="sticky top-0 z-30 border-b border-black/[0.07] bg-[#fbf8f3]/95 backdrop-blur"
          data-testid="mountain-nav"
        >
          <ul className="mx-auto flex max-w-[1280px] [scrollbar-width:none] gap-1 overflow-x-auto px-3 py-2 lg:px-6">
            {NAV.map(([href, label]) => (
              <li key={href} className="shrink-0">
                <a
                  href={href}
                  className="inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-bold text-[#1b1712]/75 hover:bg-black/[0.05] hover:text-[#1b1712]"
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* ── Your day: choose a date, see that day ──────────────────── */}
        <Suspense fallback={<FeedSkeleton />}>
          <YourDaySection
            dest={dest}
            village={village}
            today={today}
            chosen={chosen}
            reading={mt.today}
            hoursUrl={facts?.links.hours}
            diningUrl={facts?.links.dining}
          />
        </Suspense>

        {/* ── B. The mountain today ──────────────────────────────────── */}
        <MountainNow
          dest={dest}
          reading={mt.today}
          route={mt.route}
          moment={moment}
          conditionsUrl={facts?.links.conditions}
          liftsUrl={facts?.links.lifts}
        />

        <LiftsAndRuns
          dest={dest}
          reading={mt.today}
          liftsUrl={facts?.links.lifts}
        />

        <Suspense fallback={<FeedSkeleton />}>
          <VillageSections
            dest={dest}
            village={village}
            today={today}
            signedIn={signedIn}
            seshLive={sesh}
            planHref={planHref}
            moment={moment}
          />
        </Suspense>

        {/* ── Ask in words ──────────────────────────────────────────── */}
        {dest.discoveryAt && (
          <Section
            id="ask"
            kicker="Say it your way"
            title="What kind of mountain day?"
          >
            <form
              action="/discovery"
              method="get"
              className="mx-5 flex flex-col gap-3 sm:flex-row lg:mx-8"
            >
              <input type="hidden" name="at" value={dest.discoveryAt} />
              <label className="sr-only" htmlFor="ask-mountain">
                Tell Go Have a Day what you want to do at {dest.name}
              </label>
              <input
                id="ask-mountain"
                name="ask"
                required
                maxLength={300}
                placeholder="Tubing with the kids, then pizza and a skate"
                className="min-h-14 flex-1 rounded-full border border-black/15 bg-white px-6 text-base"
              />
              <button
                type="submit"
                className="min-h-14 rounded-full px-8 font-black uppercase"
                style={{ background: dest.accent, color: dest.onAccent }}
              >
                Find it
              </button>
            </form>
            <p className="px-5 pt-3 text-sm text-[#1b1712]/65 lg:px-8">
              Go Have a Day reads it and holds every answer to the mountain.
              Rather talk? Your phone&apos;s keyboard mic works here, or try{" "}
              <Link href="/labs/talk" className="underline">
                Say It
              </Link>{" "}
              in Labs.
            </p>
          </Section>
        )}

        {/* ── The full report ──────────────────────────────────────── */}
        <section
          id="report"
          className="mx-auto max-w-[1280px] scroll-mt-20 px-5 pt-16 lg:px-8"
          aria-labelledby="mountain-now"
        >
          <details className="group rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]">
            <summary className="cursor-pointer text-xl font-black">
              <span id="mountain-now">The full snow report</span>
              <span className="ml-2 text-sm font-semibold text-[#1b1712]/60">
                forecast, terrain, trail maps, cameras and the season
              </span>
            </summary>
            <div
              className={`${snowStyles.root} mt-4 !min-h-0 space-y-3 rounded-2xl p-4 sm:p-6`}
            >
              {mt.today ? (
                <MountainTodaySection
                  today={mt.today}
                  resortConditionsUrl={facts?.links.conditions}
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
          </details>
        </section>

        {/* ── Tell us ──────────────────────────────────────────────── */}
        <section
          className="mx-auto max-w-[1280px] px-5 pt-10 lg:px-8"
          aria-label="Suggest something"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]">
            <p className="max-w-xl text-[#1b1712]/80">
              Know a night, a club, a lesson or a spot on {dest.name} we&apos;re
              missing? Locals make this page.
            </p>
            <SuggestSomething experience="snow" />
          </div>
          <p
            className="pt-6 text-sm text-[#1b1712]/60"
            data-testid="not-affiliated"
          >
            Go Have a Day is an independent guide, not {dest.name}&apos;s own
            site. Conditions, hours and tickets are the resort&apos;s — check
            its pages before you go. More mountains on{" "}
            <Link className="underline" href="/snow">
              Snow Day
            </Link>
            .
          </p>
        </section>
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
            v: `${r.last24hCm} cm`,
            s: "last 24 h",
          },
          r?.baseCm !== undefined && {
            k: "Base",
            v: `${r.baseCm} cm`,
            s:
              r.seasonTotalCm !== undefined
                ? `${r.seasonTotalCm} cm this season`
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
    <section
      id="today"
      className="mx-auto max-w-[1280px] scroll-mt-16 px-5 pt-10 lg:px-8"
      aria-labelledby="today-h"
      data-testid="mountain-today"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p
            className="text-xs font-black tracking-[0.22em] text-[var(--mt-accent)] uppercase"
            data-testid="moment"
          >
            {MOMENT[moment].kicker}
          </p>
          <h2
            id="today-h"
            className="mt-1 text-3xl leading-none font-black tracking-tight sm:text-4xl"
          >
            {dest.name} today
          </h2>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <a
            href="#report"
            className="inline-flex min-h-10 items-center rounded-full bg-white px-4 font-bold ring-1 ring-black/12"
          >
            Full report ↓
          </a>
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
    </section>
  );
}

/**
 * Everything from Atlas's village, streamed under the snow so a slow read
 * never holds the first screen: C, D, E, F, the map, G, H and I.
 */
async function VillageSections({
  dest,
  village,
  today,
  signedIn,
  seshLive: seshOn,
  planHref,
  moment,
}: {
  readonly moment: Moment;
  readonly dest: MountainDestination;
  readonly village: Promise<VillageData>;
  readonly today: string;
  readonly signedIn: Promise<boolean>;
  readonly seshLive: Promise<boolean>;
  readonly planHref: string;
}) {
  const [data, isSignedIn, sesh] = await Promise.all([
    village,
    signedIn,
    seshOn,
  ]);
  const stops = data.stops;
  const ctx: CardContext = {
    today,
    mountain: dest.name,
    dayPlan: Boolean(dest.guide),
    shared: [...sharedPictures(stops)],
  };
  const tabs = whatsOn(stops, today);
  const xmas = christmasOn(stops, today);
  const things = thingsToDo(stops, dest, today);
  const eat = eatAndDrink(stops, today);
  const gems = offBeaten(stops, today);
  const ideas = dayIdeas(stops, dest, today, eat);
  const featured = OFF_BEATEN_PATH.filter((f) =>
    (f.in as readonly string[]).includes(dest.id),
  );
  const unavailable = data.status === "unavailable";

  const onGroups: ShelfGroup[] = [
    ...(xmas.length
      ? [{ id: "christmas", label: "Christmas", emoji: "🎄", rows: xmas }]
      : []),
    ...tabs.map((t) => ({
      id: t.id,
      label: t.label,
      rows: t.rows,
      empty:
        t.id === "today"
          ? `Atlas has nothing dated on ${dest.name} today. The places to eat and things to do below are there every day — check their hours.`
          : t.id === "tomorrow"
            ? `Atlas has nothing dated on ${dest.name} tomorrow yet.`
            : t.id === "weekend"
              ? "Nothing dated this weekend yet."
              : "Nothing else dated in the next three weeks yet.",
    })),
  ];
  // Christmas leads in season only while something is on today or tomorrow
  // is empty; otherwise the day's own tab leads.
  const leadToday = tabs[0]!.rows.length > 0;
  const onOrdered = leadToday
    ? [
        ...onGroups.filter((g) => g.id !== "christmas"),
        ...onGroups.filter((g) => g.id === "christmas"),
      ]
    : onGroups;

  const eatGroups: ShelfGroup[] = eat.length
    ? [
        {
          id: "all",
          label: "All",
          rows: allEats(eat.filter((g) => g.id !== "experiences")),
        },
        ...eat.map((g) => ({ id: g.id, label: g.label, rows: g.rows })),
      ]
    : [];

  const daily = challengeOfDay(today);
  const weekly = challengeOfWeek(today);
  const door = seshDoor(sesh, dest.id, dest.name);
  const bar = pubs(stops);
  const questions = mountainQuestions(dest.name);
  const second = dest.second ?? dest.hero;

  return (
    <SavedOnPage signedIn={isSignedIn}>
      {data.read ? <span hidden data-village-read={data.read} /> : null}
      {unavailable && (
        <p
          className="mx-auto mt-10 max-w-[1280px] px-5 lg:px-8"
          data-testid="village-unavailable"
        >
          <span className="block rounded-2xl bg-white p-5 text-[#1b1712]/80 ring-1 ring-black/[0.07]">
            Atlas isn&apos;t answering for {dest.name}&apos;s village right now,
            so Passport won&apos;t list what&apos;s on from memory. The snow
            above is still live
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

      {/* ── C. What's happening ──────────────────────────────────── */}
      {!unavailable && (
        <Section
          id="on"
          kicker="What's happening"
          title={`On at ${dest.name}`}
          testId="row-on"
          action={
            dest.guide ? (
              <More href={dest.guide}>Everything on →</More>
            ) : undefined
          }
        >
          <ChipShelf
            groups={onOrdered}
            ctx={ctx}
            label="What's on"
            testId="whats-on"
          />
        </Section>
      )}

      {/* ── D. Explore the mountain ──────────────────────────────── */}
      {things.length > 0 && (
        <Section
          id="do"
          kicker="Explore the mountain"
          title="Things to do"
          line={`What Atlas holds on ${dest.name} — only what it has records for.`}
          testId="row-do"
          action={
            dest.guide ? (
              <More href={dest.guide}>Filter it all →</More>
            ) : undefined
          }
        >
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
          />
        </Section>
      )}

      {/* ── E. Eat, drink & après ────────────────────────────────── */}
      {eatGroups.length > 0 && (
        <Section
          id="eat"
          kicker={
            moment === "last-call"
              ? "Last call · après o'clock"
              : "Eat, drink & après"
          }
          title="Eat, drink & après"
          line="Venues on the mountain. Hours change through the season — each card's page says what Atlas knows."
          testId="row-eat"
          action={
            dest.guide ? (
              <More href={dest.guide}>Every restaurant →</More>
            ) : undefined
          }
        >
          <ChipShelf
            groups={eatGroups}
            ctx={ctx}
            label="Eat and drink"
            testId="eat-shelf"
          />
        </Section>
      )}

      {/* ── Stay, and before you go ──────────────────────────────── */}
      <StaySection dest={dest} list={stays(stops, dest)} />
      <GetReady dest={dest} />

      {/* ── F. Off the beaten path ───────────────────────────────── */}
      {(featured.length > 0 || gems.length > 0) && (
        <Section
          id="offbeat"
          kicker="Off the beaten path"
          title="Off the beaten path"
          line="Local guides, quieter corners and the things most visitors miss — a different handful each day, not a ranking."
          testId="row-gems"
          action={
            featured.length ? (
              <More href="/off-the-beaten-path">See all →</More>
            ) : undefined
          }
        >
          <div
            role="list"
            aria-label="Off the beaten path"
            className="flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto px-5 pb-2 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-8"
            data-testid="silverstar-otbp"
          >
            {featured.map((f) => (
              <div
                role="listitem"
                key={f.slug}
                className="flex w-[78vw] max-w-[340px] shrink-0 snap-start sm:w-[300px] lg:w-full lg:max-w-none"
              >
                <OffBeatenCard featured={f} today={today} />
              </div>
            ))}
            {gems.slice(0, Math.max(0, 6 - featured.length)).map((h) => (
              <div role="listitem" key={h.stop.id} className="flex">
                <MountainCard stop={h.stop} more={h.more} ctx={ctx} />
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* ── Map ──────────────────────────────────────────────────── */}
      {!unavailable && stops.length > 0 && (
        <Section
          id="map"
          kicker="Map"
          title={`${dest.name} on a map`}
          line="Pick what you're after; tap a number for the details and directions."
        >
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
        </Section>
      )}

      <Beyond dest={dest} />

      {/* ── G. Make it a day ─────────────────────────────────────── */}
      <Section
        id="plan"
        kicker="Make it a day"
        title="Pick a kind of day"
        line="Each one opens planning Passport already has — a crew day you vote on, a date night, the village guide."
        testId="day-ideas"
        action={
          <More href={planHref}>
            {dest.guide ? "Build my own day →" : "Start a snow day →"}
          </More>
        }
      >
        <ul className="grid gap-4 px-5 sm:grid-cols-2 lg:grid-cols-3 lg:px-8">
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
      </Section>

      {/* ── H. Bring your crew ───────────────────────────────────── */}
      <Section
        id="crew"
        kicker="Bring your crew"
        title="Make it a day worth telling."
        line="Nothing here needs a snow day to explore — these are for when the crew wants in."
        testId="crew-doors"
      >
        <div className="grid gap-4 px-5 md:grid-cols-2 lg:grid-cols-3 lg:px-8">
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
      </Section>

      {/* ── I. Sesh Wars ─────────────────────────────────────────── */}
      <section
        id="sesh"
        className="mx-auto max-w-[1280px] scroll-mt-16 px-5 pt-14 lg:px-8"
        aria-labelledby="sesh-h"
        data-testid="door-sesh"
      >
        <div className="relative overflow-hidden rounded-[28px] border-[3px] border-[#2b2a27] bg-[#1a1712] p-6 text-[#efe6cf] shadow-[6px_6px_0_#2b2a27] sm:p-10">
          <div className="flex flex-wrap items-center gap-6">
            <span aria-hidden="true" className="text-6xl">
              ⚔️
            </span>
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-black tracking-[0.22em] text-[#f3c969] uppercase">
                Sesh Wars · {dest.name}
              </p>
              <h2
                id="sesh-h"
                className="text-3xl font-black uppercase sm:text-4xl"
              >
                Film it. Get challenged. Let the mountain vote.
              </h2>
              <p className="max-w-2xl text-sm opacity-90">{door.line}</p>
              <p className="text-xs opacity-70">
                One competition, every mountain: riders answer each other across
                parks, and each mountain&apos;s features have their own
                champions.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2">
              <Link
                href={door.href}
                className="inline-flex min-h-12 items-center rounded-full border-2 border-[#2b2a27] bg-[#c8641e] px-6 text-sm font-extrabold text-white uppercase"
              >
                {door.cta} →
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
      </section>

      {stops.length > 0 && (
        <p
          className="mx-auto max-w-[1280px] px-5 pt-8 text-xs text-[#1b1712]/55 lg:px-8"
          data-testid="feed-source"
        >
          Every listing above is an Atlas record on the mountain ({stops.length}{" "}
          within {dest.withinKm} km of the village), in Atlas&apos;s words;
          times and dates are the organiser&apos;s. Open any card for what Atlas
          doesn&apos;t say.
        </p>
      )}
    </SavedOnPage>
  );
}

/** The date sheet: needs the village, so it streams in beside it. */
async function YourDaySection({
  dest,
  village,
  today,
  chosen,
  reading,
  hoursUrl,
  diningUrl,
}: {
  readonly dest: MountainDestination;
  readonly diningUrl?: string;
  readonly village: Promise<VillageData>;
  readonly today: string;
  readonly chosen: { date: string; asked: boolean };
  readonly reading: Reading | null;
  readonly hoursUrl?: string;
}) {
  const data = await village;
  const sheet = daySheet(data.stops, resortFacts(dest.id), chosen.date);
  return (
    <YourDay
      dest={dest}
      sheet={sheet}
      chips={dateChips(today, resortFacts(dest.id))}
      today={today}
      asked={chosen.asked}
      stops={data.stops}
      reading={reading}
      hoursUrl={hoursUrl}
      diningUrl={diningUrl}
    />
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
