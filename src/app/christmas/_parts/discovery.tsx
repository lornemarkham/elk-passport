import { cache } from "react";
import Link from "next/link";
import { ArrowRight, Map as MapIcon, Route, Star } from "lucide-react";
import { Categories } from "@/components/christmas/Categories";
import { ComingUpRows, TodayRow } from "@/components/christmas/ComingUpRows";
import { Finder } from "@/components/christmas/Finder";
import { TODAY_H2 } from "@/components/christmas/FeaturedToday";
import { PinNearCard } from "@/components/christmas/NearbyCards";
import { DiningRow } from "@/components/christmas/DiningCard";
import { townById } from "@/domain/discovery/towns";
import { discoverHref, youngest, type Ask } from "@/domain/christmas/discover";
import { finderData, SOON_DAYS } from "@/domain/christmas/finder";
import {
  DINING_ROW,
  diningNear,
  lightsNear,
  slimDining,
} from "@/domain/christmas/nearby";
import { featuredFor, matchesShownFeatured } from "@/domain/christmas/featured";
import { areaById } from "@/domain/christmas/lights/areas";
import { isLightDisplay } from "@/domain/christmas/lights/model";
import { MapPreview } from "@/components/christmas/lights/MapPreview";
import {
  driveBreakdown,
  driveLength,
  suggestedDrives,
} from "@/domain/christmas/lights/drives";
import { distanceKm } from "@/lib/environment/geo";
import { addDays, shortDay, whenLabel } from "@/domain/christmas/when";
import { christmasPageFinds } from "../_server/corpus";
import { lightsFor, viewer } from "../_server/lights";

/**
 * **The parts of the Christmas page that wait on Atlas** (owner brief
 * M1154, "One unified discovery experience"). The page streams four of
 * them — Atlas's own events today, Coming up, Explore and the community
 * lights — each behind its own boundary, so the featured events and the
 * moods above never wait. They share one answer per request (`answerFor`,
 * React's `cache`): where, when and how far are answered once (ADR 026),
 * and the featured events are kept out of the feed so nobody sees a card
 * twice. What Coming up shows is kept out of Explore's unfiltered list for
 * the same reason.
 */

const answerFor = cache(async (key: string, today: string) => {
  const ask = JSON.parse(key) as Ask;
  // A cold age verdict, or a cold single day, is not waited on past a few
  // seconds: the rest of the ask (time, free, how far) is answered now, and
  // the page says so.
  const corpus = await christmasPageFinds(ask, today, {
    boundAge: true,
    boundDay: true,
  });
  // The featured events are said once, above; the feed keeps its own copy of
  // them out so nobody sees a card twice.
  const now = new Date();
  const finds = corpus.finds.filter(
    (f) => !matchesShownFeatured(f.experience.title, now, ask),
  );
  const data = finderData(finds, ask, { today, now });
  // A visitor who chose days gets those days in Explore, not a second list.
  const coming = !(ask.from || ask.to);
  return { corpus, data, coming };
});

const lightsNow = cache(() =>
  viewer()
    .then((v) => lightsFor(v))
    .catch(() => ({ pins: [], ready: false })),
);

const answer = (ask: Ask, today: string) =>
  answerFor(JSON.stringify(ask), today);

function place(ask: Ask) {
  const town = townById(ask.at)!;
  return {
    townName: town.name.replace(/,\s*BC$/, ""),
    origin: { latitude: town.latitude, longitude: town.longitude },
  };
}

/** "View all restaurants": every one, as a grid, for the day asked. */
const diningHref = (ask: Ask, day?: string) =>
  `/christmas/dining?at=${ask.at}&km=${ask.km}${day ? `&day=${day}` : ""}`;

/** "View all" for a row: that day in Explore, as the complete grid. */
function viewAllHref(ask: Ask, days: Partial<Ask>): string {
  return discoverHref({
    at: ask.at,
    km: ask.km,
    ages: ask.ages,
    budget: ask.budget,
    ...(ask.hours ? { hours: ask.hours } : {}),
    ...days,
  }).replace(/#.*$/, "#explore");
}

/**
 * **Also on today, from local listings** — Atlas's own events confirmed for
 * today, under the featured ones in Happening today. Nothing on a dated
 * look, where Explore answers the days asked.
 */
export async function AlsoToday({
  ask,
  today,
  featured,
}: {
  readonly ask: Ask;
  readonly today: string;
  /** Whether a featured event is already on today above this row. */
  readonly featured: boolean;
}) {
  const { data, coming } = await answer(ask, today);
  if (!coming) return null;
  const { origin } = place(ask);
  const age = youngest(ask);
  return (
    <TodayRow
      pool={{ near: data.near, newYear: data.newYear }}
      today={today}
      origin={origin}
      {...(age !== undefined ? { youngest: age } : {})}
      featured={featured}
      heading={TODAY_H2}
      href={viewAllHref(ask, { when: "tonight" })}
    />
  );
}

/**
 * **Coming up** (owner brief M1154, the fourth band): tomorrow, this
 * weekend, then the next fortnight — confirmed events in a host's order,
 * each said once (`comingUp`).
 */
export async function ComingUp({
  ask,
  today,
}: {
  readonly ask: Ask;
  readonly today: string;
}) {
  const { data, coming } = await answer(ask, today);
  if (!coming) return null;
  const { origin } = place(ask);
  const age = youngest(ask);
  return (
    <ComingUpRows
      pool={{ near: data.near, newYear: data.newYear }}
      today={today}
      origin={origin}
      {...(age !== undefined ? { youngest: age } : {})}
      tomorrowLabel={`Tomorrow · ${shortDay(addDays(today, 1))}`}
      hrefs={{
        today: viewAllHref(ask, { when: "tonight" }),
        tomorrow: viewAllHref(ask, { when: "tomorrow" }),
        weekend: viewAllHref(ask, { when: "weekend" }),
        soon: viewAllHref(ask, {
          from: addDays(today, 1),
          to: addDays(today, SOON_DAYS),
        }),
      }}
      heading="ghad-display text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em] sm:text-4xl"
    />
  );
}

/**
 * **Explore Christmas** — every listing, filtered in the visitor's own hand
 * (`Finder`, ADR 026): categories several at once, show more on demand,
 * a host's answer when nothing matches. Leaves out what Coming up showed.
 */
export async function Explore({
  ask,
  today,
}: {
  readonly ask: Ask;
  readonly today: string;
}) {
  const { townName, origin } = place(ask);
  const [{ corpus, data, coming }, lights] = await Promise.all([
    answer(ask, today),
    lightsNow(),
  ]);
  const dated = Boolean(ask.from || ask.to);
  const days = dated
    ? { from: ask.from ?? ask.to!, to: ask.to ?? ask.from! }
    : undefined;
  const oneDay = days && days.from === days.to ? days.from : undefined;
  const when = whenLabel(ask, today);
  const tonight = oneDay === today;
  const pins = lightsNear(lights.pins, origin, ask.km, days);
  // Food & Drink: ordinary restaurants, pubs and cafés within the distance
  // (M1184), apart from the festive finds above them.
  const evening = diningNear(corpus.experiences, origin, ask.km, oneDay);
  const age = youngest(ask);
  // What the featured band already says, so a narrow answer here is not read
  // as "only one thing on" (QA-5481866185328e7a).
  const shown = featuredFor(new Date(), { ...ask, themes: [] });
  const alsoAbove = [
    ...shown.tonight,
    ...shown.soon,
    ...(shown.star ? [shown.star] : []),
  ].map((e) => e.title);

  return (
    <>
      {/* How this answer was come by (Vercel only): a cold read can be read
          from outside, as October's and Discovery's can. */}
      {corpus.read ? <span hidden data-christmas-read={corpus.read} /> : null}
      <Finder
        data={data}
        alsoAbove={[...new Set(alsoAbove)]}
        ask={ask}
        today={today}
        when={when}
        townName={townName}
        origin={origin}
        {...(age !== undefined ? { youngest: age } : {})}
        withComingUp={coming}
        pinsOn={pins.on.length}
        outage={Boolean(corpus.outage)}
        {...(corpus.ageUnchecked !== undefined
          ? { ageUnchecked: corpus.ageUnchecked }
          : {})}
        {...(corpus.dayUnchecked !== undefined ? { dayUnchecked: true } : {})}
        eveningFor={oneDay ? "day" : "food"}
        evening={
          evening.length > 0 ? (
            <DiningRow
              stops={slimDining(evening.slice(0, DINING_ROW))}
              heading={
                !oneDay
                  ? `Restaurants, pubs & cafés near ${townName}`
                  : tonight
                    ? "Dinner before or after tonight"
                    : `Dinner before or after ${/^(Tomorrow|This weekend)$/.test(when) ? when.toLowerCase() : when}`
              }
              kicker={oneDay ? "Make an evening of it" : "Food & Drink"}
              line={
                oneDay
                  ? "Restaurants near the day's plans. Hours are their own published hours where Atlas holds them — otherwise it says so. Book ahead."
                  : "Everyday places to eat and drink within your distance. Festive offerings Atlas has verified are listed above, separately. Hours are their own where Atlas holds them."
              }
              allHref={diningHref(ask, oneDay)}
              total={evening.length}
            />
          ) : undefined
        }
      />
    </>
  );
}

/**
 * **The categories, ages and free, at the top of the page** (M1175): the
 * one place discovery is narrowed, beside where, when and how far. Counts
 * are this answer's own, so they wait on Atlas with the listings.
 */
export async function FilterBar({
  ask,
  today,
}: {
  readonly ask: Ask;
  readonly today: string;
}) {
  const { townName, origin } = place(ask);
  const [{ corpus, data }, lights] = await Promise.all([
    answer(ask, today),
    lightsNow(),
  ]);
  const dated = Boolean(ask.from || ask.to);
  const days = dated
    ? { from: ask.from ?? ask.to!, to: ask.to ?? ask.from! }
    : undefined;
  const pins = lightsNear(lights.pins, origin, ask.km, days);
  const oneDay = days && days.from === days.to ? days.from : undefined;
  const venues = diningNear(corpus.experiences, origin, ask.km, oneDay);
  return (
    <Categories
      data={data}
      ask={ask}
      when={whenLabel(ask, today)}
      townName={townName}
      pinsOn={pins.on.length}
      venues={venues.length}
      outage={Boolean(corpus.outage)}
    />
  );
}

/**
 * **Christmas Lights** (owner brief M1154, the seventh band): the map, the
 * ready-made drives (`suggestedDrives`, the same rule as Build My Lights
 * Tour) and the displays locals pinned near here. Route planning stays on
 * the Lights Map, one tap away.
 */
export async function ChristmasLights({
  ask,
  today,
  mapHref,
}: {
  readonly ask: Ask;
  readonly today: string;
  readonly mapHref: string;
}) {
  const { townName, origin } = place(ask);
  const lights = await lightsNow();
  const dated = Boolean(ask.from || ask.to);
  const days = dated
    ? { from: ask.from ?? ask.to!, to: ask.to ?? ask.from! }
    : undefined;
  const tonight = days?.from === today && days.to === today;
  const pins = lightsNear(lights.pins, origin, ask.km, days);
  const mapPoints = lights.pins
    .filter(
      (p) =>
        p.status === "approved" &&
        isLightDisplay(p.kind) &&
        distanceKm(origin, { latitude: p.at.lat, longitude: p.at.lng }) <=
          ask.km,
    )
    .map((p) => p.at);
  const displays = [
    ...pins.popular,
    ...pins.on.filter((n) => !pins.popular.some((p) => p.pin.id === n.pin.id)),
  ].slice(0, 4);
  // A drive starts from its own town's centre; offer the ones a visitor
  // here would make, not one an hour away.
  // Drives within the chosen distance are the answer; the ones a little past
  // it are offered apart, never mixed in (M1184).
  const driveKm = (id: string) => {
    const at = areaById(id)?.at;
    return at
      ? distanceKm(origin, { latitude: at.lat, longitude: at.lng })
      : Infinity;
  };
  const allDrives = suggestedDrives(lights.pins, today);
  const drives = allDrives.filter((d) => driveKm(d.id) <= ask.km).slice(0, 3);
  const farDrives = allDrives
    .filter((d) => {
      const km = driveKm(d.id);
      return km > ask.km && km <= Math.max(ask.km, 30);
    })
    .slice(0, 2);
  const driveRow = (d: (typeof allDrives)[number]) => (
    <li key={d.id}>
      <Link
        href={d.tourHref}
        className="flex min-h-14 items-center justify-between gap-3 py-2"
        data-testid="lights-drive"
      >
        <span>
          <span className="block font-bold">{d.title}</span>
          <span className="text-sm text-[var(--gh-ink-soft)]">
            {d.stops.length} stops · about {driveLength(d)} ·{" "}
            {d.night === today ? "tonight" : shortDay(d.night)}
            <span className="block">({driveBreakdown(d)})</span>
          </span>
        </span>
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
      </Link>
    </li>
  );

  return (
    <section
      aria-labelledby="lights-title"
      data-testid="christmas-lights"
      className="space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2
          id="lights-title"
          className="ghad-display text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em] sm:text-4xl"
        >
          Christmas lights
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href={mapHref}
          data-testid="lights-map-link"
          className="group relative flex min-h-64 flex-col justify-end overflow-hidden rounded-[26px] bg-[#0b2a4a] p-5 text-white shadow-[0_12px_34px_rgba(11,42,74,0.35)]"
        >
          <MapPreview
            centre={{ lat: origin.latitude, lng: origin.longitude }}
            points={mapPoints}
            label={`${mapPoints.length} displays pinned around ${townName}`}
          />
          <span
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-[#06182c] via-[#06182c]/55 to-transparent"
          />
          <MapIcon
            className="relative mb-2 h-8 w-8 text-[#ffd98a]"
            aria-hidden
          />
          <span className="ghad-display relative text-2xl leading-tight font-extrabold">
            The Christmas Lights Map
          </span>
          <span className="relative text-sm text-white/85">
            Every display locals have pinned around {townName}, and Build My
            Lights Tour for a route of your own.
          </span>
          <span className="relative mt-2 inline-flex items-center gap-1 font-semibold text-[#ffd98a]">
            Open the map <ArrowRight className="h-4 w-4" aria-hidden />
          </span>
        </Link>
        <div
          className="rounded-[26px] bg-white p-5 shadow-[0_10px_30px_rgba(8,35,25,0.08)] ring-1 ring-black/5"
          data-testid="lights-drives"
        >
          <p className="flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-[#b3242f] uppercase">
            <Route className="h-4 w-4" aria-hidden /> Ready-made drives
          </p>
          {drives.length > 0 ? (
            <ul className="mt-2 divide-y divide-black/5">
              {drives.map(driveRow)}
            </ul>
          ) : (
            <p className="mt-2 text-base text-[var(--gh-ink-soft)]">
              {farDrives.length > 0
                ? `No ready-made drive within ${ask.km} km of ${townName}.`
                : "Drives appear once locals confirm displays lit this season."}
            </p>
          )}
          {farDrives.length > 0 && (
            <div data-testid="lights-drives-far" className="mt-3">
              <p className="text-xs font-bold tracking-[0.14em] text-[var(--gh-ink-soft)] uppercase">
                A little further afield — beyond {ask.km} km
              </p>
              <ul className="divide-y divide-black/5">
                {farDrives.map(driveRow)}
              </ul>
            </div>
          )}
          <Link
            href="/christmas/lights/tour"
            className="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold underline underline-offset-4"
            data-testid="lights-tour-link"
          >
            Build My Lights Tour
          </Link>
        </div>
      </div>
      {displays.length > 0 && (
        <div data-testid="shelf-lights-on">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-[#b3242f] uppercase">
            <Star className="h-4 w-4" aria-hidden />
            {tonight
              ? "Community displays lit tonight"
              : dated
                ? "Community displays on these dates"
                : "Community displays nearby"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {displays.map((n) => (
              <PinNearCard key={n.pin.id} near={n} />
            ))}
          </div>
          <p className="mt-2 text-sm text-[var(--gh-ink-soft)]">
            Pinned by locals and checked by a person
            {pins.popular.length > 0 ? ", with families' own star ratings" : ""}
            .
          </p>
        </div>
      )}
    </section>
  );
}
