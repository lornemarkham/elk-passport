import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Card, GoButton, Source, SnowPage } from "@/components/snow/kit";
import { ResortFactsCard } from "@/components/snow/MountainFacts";
import { MountainTodaySection } from "@/components/snow/MountainToday";
import { SilverStarConditions } from "@/components/snow/SilverStarConditions";
import { ShareMountain } from "@/components/snow/ShareMountain";
import { SuggestSomething } from "@/components/contributions/SuggestSomething";
import { PHOTOS } from "@/components/silverstar/photos";
import { Credit, Head, SnowLine } from "@/components/silverstar/front/parts";
import { MountainFeed } from "@/components/silverstar/front/MountainFeed";
import front from "@/components/silverstar/front/front.module.css";
import { mountainById } from "@/domain/snow/mountains";
import { resortFacts, type ResortFacts } from "@/domain/snow/resorts";
import { OffBeatenCard } from "@/components/featured/OffBeatenCard";
import { offBeatenIn } from "@/domain/featured/offbeaten";
import { localDay, ZONE } from "@/domain/experience/eventTime";
import { wallMinutes } from "@/domain/experience/legalTime";
import { MOMENT, momentAt } from "@/domain/silverstar/front";
import { atlasMountain, withDeadline } from "../_server/mountain";
import { villageData, type VillageData } from "../_server/village";
import { seshLive } from "../_server/seshLive";
import { adventureSession } from "@/lib/adventures/server";

export const metadata: Metadata = {
  title: "SilverStar — First chair. Last call. Everything in between.",
  description:
    "SilverStar today: the snow, what's on today and tonight, where to eat and après, crew challenges, Sesh Wars and a day you can build with your crew.",
};
export const dynamic = "force-dynamic";

const OFFICIAL: readonly [
  Exclude<keyof ResortFacts["links"], "webcams">,
  string,
][] = [
  ["conditions", "Snow report & forecast"],
  ["lifts", "Lifts & trails status"],
  ["hours", "Hours of operation"],
  ["events", "Events & activities"],
  ["dining", "Restaurants & cafés"],
  ["tickets", "Lift tickets"],
];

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
 * resort's calendar and clock for the e2e specs, as ADVENT_TODAY does.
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

/**
 * **SilverStar: the mountain's front page** (M1891, Operation SilverStar).
 *
 * The first screen is the mountain and its snow; then the moment (first
 * chair, the hill, last call, tonight) decides what leads; then what's on,
 * where to eat, the crew's doors (Snow Day, Sesh Wars, challenges, Pulse, Date
 * Night, game night), the village's hidden corners and the full report. Every
 * listing is the village guide's own Atlas stops; every action is Passport's
 * shared one. The village sections stream in, so a slow Atlas read never holds
 * up the snow.
 */
export default async function SilverStarPage() {
  const mountain = mountainById("silverstar");
  const facts = resortFacts("silverstar");
  if (!mountain) return null;
  const { today, minutes } = resortClock();
  const moment = momentAt(minutes);

  // Started together: the village read does not wait for the snow.
  const village = withDeadline(
    villageData(null).catch(() => NONE),
    VILLAGE_DEADLINE_MS,
    () => NONE,
  );
  // Neither holds the first screen: both are awaited inside the feed. No
  // session in time reads as signed out (Save then offers the sign-in).
  const signedIn = withDeadline(
    adventureSession()
      .then(Boolean)
      .catch(() => false),
    SESSION_DEADLINE_MS,
    () => false,
  );
  const sesh = seshLive().catch(() => false);
  const mt = await atlasMountain(mountain.id).catch(() => ({
    route: "fault" as const,
    today: null,
    village: null,
    directory: null,
  }));
  const forecast = mt.today?.live.forecast[0];

  return (
    <SnowPage>
      <main className="pb-24" data-moment={moment}>
        {/* ── The mountain ─────────────────────────────────────────── */}
        <section
          className="relative isolate flex min-h-[88svh] flex-col justify-end overflow-hidden"
          aria-labelledby="silverstar-title"
        >
          <Image
            src={PHOTOS.alpenglow.image}
            alt={PHOTOS.alpenglow.alt}
            fill
            priority
            sizes="100vw"
            className={`-z-10 object-cover ${front.drift}`}
            style={{ objectPosition: PHOTOS.alpenglow.focus }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-t from-[var(--sn-ink)] via-[var(--sn-ink)]/45 to-black/10"
          />
          <div className="mx-auto w-full max-w-[1480px] space-y-6 px-5 pt-28 pb-10 lg:px-8">
            <p className="text-xs font-black tracking-[0.3em] text-[var(--sn-aurora)] uppercase">
              SilverStar · above Vernon, BC
            </p>
            <h1
              id="silverstar-title"
              className="max-w-4xl text-[clamp(2.9rem,10vw,7.5rem)] leading-[0.95] font-black tracking-[-0.03em] text-white uppercase"
            >
              First chair.
              <br />
              <span className="text-[var(--sn-glow)]">Last call.</span>
              <br />
              <span className="text-[0.55em] tracking-[-0.01em] text-white/90 normal-case">
                Everything in between.
              </span>
            </h1>
            <p className="max-w-xl text-lg font-semibold text-white/90">
              Go shred. Bring your crew. Go have a day.
            </p>
            <SnowLine today={mt.today} />
            <div className="flex flex-wrap items-center gap-3">
              <GoButton href={`/snow/new?mountain=${mountain.id}`}>
                Bring the crew
              </GoButton>
              <a
                href="#on"
                className="inline-flex min-h-12 items-center rounded-full border border-white/40 bg-black/30 px-6 font-bold text-white backdrop-blur hover:bg-white/15"
              >
                What&apos;s on
              </a>
              <Link
                href="/snow/silverstar/explore"
                className="inline-flex min-h-12 items-center rounded-full border border-white/40 bg-black/30 px-6 font-bold text-white backdrop-blur hover:bg-white/15"
              >
                Build my day
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ShareMountain
                title="SilverStar — Go Have A Snow Day"
                path="/snow/silverstar"
              />
              <Credit id="alpenglow" />
            </div>
          </div>
        </section>

        {/* ── The moment ─────────────────────────────────────────────
            Tonight and last call lead with their own row (MountainFeed),
            which carries the moment's headline; morning and midday say it
            here. */}
        {(moment === "first-chair" || moment === "on-the-hill") && (
          <section
            className="mx-auto max-w-[1480px] pt-10"
            aria-labelledby="moment"
            data-testid="moment"
          >
            <Head
              id="moment"
              kicker={MOMENT[moment].kicker}
              title={MOMENT[moment].title}
            />
            <p className="max-w-2xl px-5 pt-3 text-[var(--sn-ice)]/85 lg:px-8">
              {MOMENT[moment].line}
            </p>
            {moment === "first-chair" && forecast && (
              <p
                className="px-5 pt-3 text-sm font-semibold lg:px-8"
                data-testid="forecast-today"
              >
                Today&apos;s forecast, from the resort&apos;s report:{" "}
                {forecast.sky}, {forecast.highLow}
                {forecast.snowCm > 0
                  ? `, ${forecast.snowCm} cm of snow`
                  : ", no new snow"}
                .{" "}
                <a href="#report" className="underline">
                  Cameras & the full report ↓
                </a>
              </p>
            )}
          </section>
        )}

        <section
          aria-label="Off the beaten path"
          className="mx-auto max-w-[1480px] px-5 pt-10 lg:px-8"
          data-testid="silverstar-otbp"
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {offBeatenIn("silverstar").map((f) => (
              <OffBeatenCard
                key={f.slug}
                featured={f}
                today={today}
                tone="dark"
              />
            ))}
          </div>
        </section>

        <Suspense fallback={<FeedSkeleton />}>
          <MountainFeed
            village={village}
            today={today}
            moment={moment}
            signedIn={signedIn}
            seshLive={sesh}
          />
        </Suspense>

        {/* ── Ask the mountain ─────────────────────────────────────── */}
        <section
          className="mx-auto max-w-[1480px] px-5 pt-16 lg:px-8"
          aria-labelledby="ask"
        >
          <div className="rounded-[28px] border border-white/10 bg-gradient-to-br from-[#123456] to-[#0a1522] p-6 sm:p-10">
            <p className="text-xs font-black tracking-[0.22em] text-[var(--sn-aurora)] uppercase">
              Say it your way
            </p>
            <h2 id="ask" className="mt-1 text-3xl font-black sm:text-4xl">
              What kind of mountain day?
            </h2>
            <form
              action="/discovery"
              method="get"
              className="mt-5 flex flex-col gap-3 sm:flex-row"
            >
              <input type="hidden" name="at" value="silverstar" />
              <label className="sr-only" htmlFor="ask-mountain">
                Tell Go Have a Day what you want to do at SilverStar
              </label>
              <input
                id="ask-mountain"
                name="ask"
                required
                maxLength={300}
                placeholder="Tubing with the kids, then pizza and a skate"
                className="min-h-14 flex-1 rounded-full border border-white/20 bg-white/10 px-6 text-base text-white placeholder:text-white/50"
              />
              <button
                type="submit"
                className="min-h-14 rounded-full bg-[var(--sn-glow)] px-8 font-black text-[#1b0a02] uppercase"
              >
                Find it
              </button>
            </form>
            <p className="mt-3 text-sm text-[var(--sn-ice)]/75">
              Go Have a Day reads it and holds every answer to the mountain.
              Rather talk? Your phone&apos;s keyboard mic works here, or try{" "}
              <Link href="/labs/talk" className="underline">
                Say It
              </Link>{" "}
              in Labs.
            </p>
          </div>
        </section>

        {/* ── The full report ──────────────────────────────────────── */}
        <section
          id="report"
          className="mx-auto max-w-5xl space-y-3 px-5 pt-16"
          aria-labelledby="mountain-now"
        >
          <h2 id="mountain-now" className="text-2xl font-black">
            The mountain today
          </h2>
          {mt.today ? (
            <MountainTodaySection
              today={mt.today}
              resortConditionsUrl={facts?.links.conditions}
            />
          ) : (
            <>
              <SilverStarConditions today={today} />
              {facts && (
                <ul
                  className="flex flex-wrap gap-2 text-sm"
                  aria-label="SilverStar's own mountain pages"
                >
                  {facts.links.lifts && (
                    <li>
                      <a
                        className="inline-flex min-h-11 items-center rounded-full border border-current px-4 font-semibold"
                        href={facts.links.lifts}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Lifts &amp; trails open now ↗
                      </a>
                    </li>
                  )}
                  {facts.links.webcams?.map((w) => (
                    <li key={w.url}>
                      <a
                        className="inline-flex min-h-11 items-center rounded-full border border-current px-4 font-semibold"
                        href={w.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        📷 {w.label} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              <p
                className="text-sm opacity-75"
                data-testid="silverstar-live-pending"
              >
                <Source kind="missing">snowfall, lifts, runs, trail map</Source>{" "}
                {mt.route === "not-yet"
                  ? "Live conditions from Atlas arrive soon. Until then they are one tap away on SilverStar's own pages."
                  : "Atlas isn't answering for the mountain right now, so they are one tap away on SilverStar's own pages."}{" "}
                Passport shows no figure it did not read.
              </p>
            </>
          )}
          <details className="group rounded-[20px] border border-white/10 p-4">
            <summary className="cursor-pointer text-lg font-black">
              The season, as SilverStar published it
            </summary>
            <div className="space-y-3 pt-3">
              <Card>
                <ResortFactsCard
                  mountain={mountain}
                  facts={facts}
                  today={today}
                  liveOpening={mt.today?.season?.alpineOpening}
                />
              </Card>
              {facts && (
                <ul className="flex flex-wrap gap-2 text-sm">
                  {OFFICIAL.map(([key, label]) => (
                    <li key={key}>
                      <a
                        className="inline-flex min-h-11 items-center rounded-full border border-current px-4 font-semibold"
                        href={facts.links[key]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {label} ↗
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        </section>

        {/* ── Tell us ──────────────────────────────────────────────── */}
        <section
          className="mx-auto max-w-5xl px-5 pt-12"
          aria-label="Suggest something"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-white/10 p-5">
            <p className="max-w-xl text-[var(--sn-ice)]/85">
              Know a night, a club, a lesson or a spot on the mountain
              we&apos;re missing? Locals make this page.
            </p>
            <SuggestSomething
              experience="snow"
              className="text-white ring-white/30"
            />
          </div>
          <p className="pt-6 text-sm opacity-70">
            Plan days on other mountains from{" "}
            <Link className="underline" href="/snow">
              Snow Day
            </Link>
            .
          </p>
        </section>
      </main>
    </SnowPage>
  );
}

function FeedSkeleton() {
  return (
    <div
      className="mx-auto max-w-[1480px] space-y-4 px-5 pt-12 lg:px-8"
      aria-busy="true"
      aria-label="Loading what's on at SilverStar"
    >
      <div className="h-8 w-56 animate-pulse rounded-full bg-white/10" />
      <div className="flex gap-4 overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="aspect-[4/5] w-[78vw] max-w-[300px] shrink-0 animate-pulse rounded-[26px] bg-white/5"
          />
        ))}
      </div>
    </div>
  );
}
