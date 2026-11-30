import type { Metadata } from "next";
import Link from "next/link";
import {
  Card,
  GoButton,
  Source,
  SnowPage,
  SoftLink,
} from "@/components/snow/kit";
import { ResortFactsCard } from "@/components/snow/MountainFacts";
import {
  MountainTodaySection,
  VillageSection,
} from "@/components/snow/MountainToday";
import { SilverStarConditions } from "@/components/snow/SilverStarConditions";
import { ShareMountain } from "@/components/snow/ShareMountain";
import { mountainById } from "@/domain/snow/mountains";
import { resortFacts, type ResortFacts } from "@/domain/snow/resorts";
import { silverStarShelves } from "@/domain/snow/silverstar";
import {
  FAVOURITE_LABEL,
  directionsHref,
  favouritesOnMountain,
} from "@/domain/featured/locals";
import { atlasNear, type AtlasNearby } from "../_server/atlas";
import {
  PAGE_DEADLINE_MS,
  atlasMountain,
  withDeadline,
} from "../_server/mountain";

export const metadata: Metadata = {
  title: "SilverStar — Snow — Passport",
  description:
    "SilverStar, our flagship mountain: start a snow day with your crew, take on Sesh Wars, find lunch and après the locals actually go to, and keep the day.",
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

/** Vancouver's calendar day, the same clock the rest of Snow reads. */
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Vancouver",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export default async function SilverStarPage() {
  const mountain = mountainById("silverstar");
  const facts = resortFacts("silverstar");
  const favourite = favouritesOnMountain("silverstar", "snow")[0];
  if (!mountain) return null;

  const unavailable: AtlasNearby = {
    status: "unavailable",
    picks: [],
    gaps: [],
    request: "",
  };
  const [atlas, mt]: [AtlasNearby, Awaited<ReturnType<typeof atlasMountain>>] =
    await Promise.all([
      withDeadline(
        atlasNear(mountain).catch(() => unavailable),
        PAGE_DEADLINE_MS,
        () => unavailable,
      ),
      atlasMountain(mountain.id).catch(() => ({
        route: "fault" as const,
        today: null,
        village: null,
        directory: null,
      })),
    ]);
  const shelves =
    atlas.status === "connected" ? silverStarShelves(atlas.picks) : [];

  return (
    <SnowPage>
      <main className="mx-auto max-w-5xl space-y-10 px-5 pt-24 pb-24">
        <section className="space-y-5">
          <p className="text-sm font-bold tracking-[0.2em] text-[var(--sn-aurora)] uppercase">
            Our flagship mountain · Thompson-Okanagan
          </p>
          <h1 className="text-5xl leading-[0.95] font-black tracking-tight sm:text-7xl">
            SilverStar.
            <br />
            <span className="text-[var(--sn-glow)]">Bring the crew.</span>
          </h1>
          <p className="max-w-xl text-lg text-[var(--sn-ice)]/85">
            Start the day with your crew, race the park in Sesh Wars, find lunch
            and après the locals actually go to, and keep the story afterwards.
            The mountain village above Vernon.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <GoButton href={`/snow/new?mountain=${mountain.id}`}>
              Start a snow day here
            </GoButton>
            <SoftLink href="/snow/silverstar/explore">
              🗓️ Plan your day in the village
            </SoftLink>
            <SoftLink href="/snow/sesh-wars/m/silverstar">
              ⚔️ Sesh Wars at SilverStar
            </SoftLink>
          </div>
          <ShareMountain
            title="SilverStar — Go Have A Snow Day"
            path="/snow/silverstar"
          />
        </section>

        <section className="space-y-3" aria-labelledby="mountain-now">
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
              <SilverStarConditions today={today()} />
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
        </section>

        <section className="space-y-3" aria-labelledby="season">
          <h2 id="season" className="text-2xl font-black">
            The season, as SilverStar published it
          </h2>
          <Card>
            <ResortFactsCard
              mountain={mountain}
              facts={facts}
              today={today()}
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
        </section>

        <section className="space-y-3" aria-labelledby="village">
          <h2 id="village" className="text-2xl font-black">
            Eat, drink &amp; do
          </h2>
          <VillageSection
            village={mt.village}
            directory={mt.directory}
            diningUrl={facts?.links.dining}
          />
        </section>

        <section className="space-y-3" aria-labelledby="after">
          <h2 id="after" className="text-2xl font-black">
            After the lifts
          </h2>
          {favourite ? (
            <Card className="space-y-2">
              <p className="text-xs font-bold tracking-wide uppercase opacity-80">
                {FAVOURITE_LABEL}
              </p>
              <h3 className="text-xl font-black">{favourite.name}</h3>
              <p>{favourite.line}</p>
              <p className="text-sm opacity-80">
                {favourite.hours.confirmed
                  ? `Hours: ${favourite.hours.value.value}`
                  : `Hours: ${favourite.hours.why}`}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  className="inline-flex min-h-11 items-center rounded-full border border-current px-4 font-semibold"
                  href={directionsHref(favourite)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Directions
                </a>
                <Link
                  className="inline-flex min-h-11 items-center rounded-full border border-current px-4 font-semibold"
                  href={`/favourites/${favourite.slug}`}
                >
                  About this pub
                </Link>
              </div>
            </Card>
          ) : (
            <p className="opacity-80">No local favourite listed here yet.</p>
          )}
        </section>

        <section className="space-y-4" aria-labelledby="around">
          <h2 id="around" className="text-2xl font-black">
            Around the mountain
          </h2>
          {atlas.status === "unavailable" ? (
            <p className="opacity-80">
              Atlas isn&apos;t answering right now, so Passport won&apos;t list
              places from memory. Try again in a little while.
            </p>
          ) : (
            <>
              <p className="text-sm opacity-80">
                <Source kind="live">Atlas</Source> Every place is an Atlas
                record, in Atlas&apos;s own words. Straight-line distances, not
                drive times.
              </p>
              {shelves.map((shelf) => (
                <div key={shelf.category} className="space-y-2">
                  <h3 className="text-lg font-bold">
                    {shelf.label}
                    <span className="ml-2 text-sm font-normal opacity-70">
                      {shelf.total === 0
                        ? "none in Atlas yet"
                        : `${shelf.total} in Atlas`}
                    </span>
                  </h3>
                  {shelf.picks.length > 0 && (
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {shelf.picks.map((p) => (
                        <li key={p.id}>
                          <Card className="h-full">
                            <p className="font-semibold">{p.title}</p>
                            <p className="text-sm opacity-80">
                              {p.onMountain
                                ? "On the mountain"
                                : `${p.km} km (straight line)`}
                              {p.date ? ` · ${p.date}` : ""}
                            </p>
                            {p.description && (
                              <p className="pt-1 text-sm">{p.description}</p>
                            )}
                          </Card>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              {atlas.status === "connected" && atlas.request && (
                <p className="text-sm opacity-80">{atlas.request}</p>
              )}
            </>
          )}
        </section>

        <section className="space-y-3" aria-labelledby="sesh">
          <h2 id="sesh" className="text-2xl font-black">
            ⚔️ Sesh Wars at SilverStar
          </h2>
          <Card className="space-y-2">
            <p>
              Film a lap on a park feature, get challenged from the chairlift,
              and let the mountain vote. Every feature has a champion.
            </p>
            <p className="text-sm opacity-80">
              SilverStar&apos;s park isn&apos;t published in a form Passport can
              read yet, so no feature is listed for clips here. The demo
              mountain is fully playable in the meantime.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <SoftLink href="/snow/sesh-wars/demo/m/silverstar">
                Play the SilverStar demo
              </SoftLink>
              <SoftLink href="/snow/sesh-wars/m/silverstar">
                Real Sesh Wars
              </SoftLink>
            </div>
          </Card>
        </section>

        <section className="space-y-3" aria-labelledby="xmas">
          <h2 id="xmas" className="text-2xl font-black">
            Christmas in Silver Star village
          </h2>
          <p className="opacity-90">
            What Passport has placed around Silver Star for the holidays. Dates
            appear only where Atlas confirms them.
          </p>
          <SoftLink href="/christmas?at=silverstar">
            See Christmas around Silver Star
          </SoftLink>
        </section>

        <p className="text-sm opacity-70">
          Plan the day with your crew from{" "}
          <Link className="underline" href="/snow">
            Snow Day
          </Link>
          .
        </p>
      </main>
    </SnowPage>
  );
}
