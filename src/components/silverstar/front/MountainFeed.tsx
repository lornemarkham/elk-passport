import Link from "next/link";
import type { VillageData } from "@/app/snow/_server/village";
import {
  FAVOURITE_LABEL,
  directionsHref,
  favouritesOnMountain,
} from "@/domain/featured/locals";
import { CATEGORY_LABEL } from "@/domain/snow/challenges";
import {
  MOMENT,
  MOUNTAIN_QUESTIONS,
  seriesTitle,
  calendar,
  challengeOfDay,
  challengeOfWeek,
  dateNightIdeas,
  eatAndApres,
  hiddenGems,
  pubs,
  pulseHref,
  seshDoor,
  type Happening,
  type Moment,
} from "@/domain/silverstar/front";
import { dayLabel } from "@/domain/silverstar/series";
import type { Stop } from "@/domain/silverstar/stops";
import { CrewDayDoor } from "./CrewDayDoor";
import { Door, Head, More, Shelf } from "./parts";
import { SavedOnPage } from "./Saved";
import { PosterCard } from "./PosterCard";
import { StopActions } from "./StopActions";

/** The season Christmas runs (to January 3), plus a few days' grace. */
const CHRISTMAS_UNTIL = "01-06";
const inChristmas = (today: string): boolean => {
  const md = today.slice(5);
  return md >= "11-15" || md <= CHRISTMAS_UNTIL;
};

function Row({
  id,
  kicker,
  title,
  rows,
  today,
  action,
  testId,
  empty,
  line,
}: {
  readonly id: string;
  readonly kicker: string;
  readonly title: string;
  readonly rows: readonly (Happening | Stop)[];
  readonly today: string;
  readonly action?: React.ReactNode;
  readonly testId: string;
  readonly empty?: React.ReactNode;
  /** A line under the heading. */
  readonly line?: string;
}) {
  if (!rows.length && !empty) return null;
  return (
    <section
      className="mx-auto max-w-[1480px] space-y-4 pt-12"
      aria-labelledby={id}
      data-testid={testId}
    >
      <Head id={id} kicker={kicker} title={title} action={action} />
      {line && (
        <p className="max-w-2xl px-5 text-[var(--sn-ice)]/85 lg:px-8">{line}</p>
      )}
      {rows.length ? (
        <Shelf label={title}>
          {rows.map((r) => {
            const h = "stop" in r ? r : { stop: r, more: 0 };
            return (
              <div role="listitem" key={h.stop.id} className="flex">
                <PosterCard stop={h.stop} more={h.more} today={today} />
              </div>
            );
          })}
        </Shelf>
      ) : (
        <div className="px-5 lg:px-8">{empty}</div>
      )}
    </section>
  );
}

/**
 * **Everything on the front page that comes from Atlas's village**, streamed
 * under the snow so a slow read never holds the first screen.
 */
export async function MountainFeed({
  village,
  today,
  moment,
  signedIn,
  seshLive,
}: {
  readonly village: Promise<VillageData>;
  readonly today: string;
  readonly moment: Moment;
  /** Whether somebody is signed in: their saved things are read once. */
  readonly signedIn: Promise<boolean>;
  /** Whether the real Sesh Wars is switched on in the database. */
  readonly seshLive: Promise<boolean>;
}) {
  const [data, isSignedIn, sesh] = await Promise.all([
    village,
    signedIn,
    seshLive,
  ]);
  const stops = data.stops;
  const cal = calendar(stops, today);
  const eat = eatAndApres(stops);
  const gems = hiddenGems(stops, today);
  const twoOfUs = dateNightIdeas(stops, today);
  const bar = pubs(stops);
  const favourite = favouritesOnMountain("silverstar", "snow")[0];
  // The favourite is an Atlas entity: its card carries the record's actions,
  // and the record is not shown a second time beside it.
  const favouriteStop = favourite
    ? stops.find((s) => s.id === favourite.atlasId)
    : undefined;
  const daily = challengeOfDay(today);
  const weekly = challengeOfWeek(today);

  if (data.status === "unavailable")
    return (
      <section
        className="mx-auto max-w-[1480px] px-5 pt-12 lg:px-8"
        data-village-read={data.read}
      >
        <p
          className="rounded-[20px] border border-white/10 p-5 text-[var(--sn-ice)]/85"
          data-testid="village-unavailable"
        >
          Atlas isn&apos;t answering for the village right now, so Passport
          won&apos;t list what&apos;s on from memory. The snow report below is
          still live, and the{" "}
          <Link href="/snow/silverstar/explore" className="underline">
            village guide
          </Link>{" "}
          tries again.
        </p>
        <CrewDoors
          today={today}
          daily={daily}
          weekly={weekly}
          twoOfUs={[]}
          bar={[]}
          seshLive={sesh}
        />
      </section>
    );

  const tonight = (
    <Row
      id="tonight"
      kicker={MOMENT.tonight.kicker}
      title={moment === "tonight" ? MOMENT.tonight.title : "Tonight"}
      line={moment === "tonight" ? MOMENT.tonight.line : undefined}
      rows={cal.tonight}
      today={today}
      testId="row-tonight"
      empty={
        <div
          className="max-w-2xl rounded-[22px] border border-white/10 p-5"
          data-testid="tonight-quiet"
        >
          <p className="font-bold">
            Atlas has nothing dated on the mountain tonight.
          </p>
          <p className="pt-1 text-sm text-[var(--sn-ice)]/80">
            {cal.nextNight
              ? `The next night out it lists is ${dayLabel(cal.nextNight.stop.when.day!)}: ${seriesTitle(cal.nextNight.stop.title)}.`
              : "It lists no evening yet in the next while."}{" "}
            The pubs below are there every night: check their hours before you
            go.
          </p>
          {cal.nextNight && (
            <div className="pt-4">
              <PosterCard
                stop={cal.nextNight.stop}
                more={cal.nextNight.more}
                today={today}
                wide
              />
            </div>
          )}
        </div>
      }
    />
  );
  const apres = (
    <section
      className="mx-auto max-w-[1480px] space-y-4 pt-12"
      aria-labelledby="eat"
      data-testid="row-eat"
    >
      <Head
        id="eat"
        kicker={MOMENT["last-call"].kicker}
        title={
          moment === "last-call"
            ? MOMENT["last-call"].title
            : "Eat, drink & après"
        }
        action={<More href="/snow/silverstar/explore">Every restaurant →</More>}
      />
      {moment === "last-call" && (
        <p className="max-w-2xl px-5 text-[var(--sn-ice)]/85 lg:px-8">
          {MOMENT["last-call"].line}
        </p>
      )}
      <Shelf label="Eat, drink and après">
        {favourite && (
          <div role="listitem" className="flex">
            <article
              className="flex w-[78vw] max-w-[340px] shrink-0 snap-start flex-col justify-between gap-4 rounded-[26px] border border-[var(--sn-glow)]/40 bg-gradient-to-br from-[#6b3a12] to-[#1d1008] p-5 sm:w-[300px] lg:w-full lg:max-w-none"
              data-testid="local-favourite"
            >
              <div className="space-y-2">
                <p className="text-[11px] font-black tracking-[0.18em] text-[var(--sn-glow)] uppercase">
                  {FAVOURITE_LABEL}
                </p>
                <h3 className="text-2xl leading-tight font-black">
                  {favourite.name}
                </h3>
                <p className="text-sm text-white/85">{favourite.line}</p>
                <p className="text-xs text-white/70">
                  {favourite.hours.confirmed
                    ? `Hours: ${favourite.hours.value.value}`
                    : `Hours: ${favourite.hours.why}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  className="inline-flex min-h-10 items-center rounded-full border border-white/30 px-4 text-sm font-bold"
                  href={directionsHref(favourite)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Directions
                </a>
                <Link
                  className="inline-flex min-h-10 items-center rounded-full border border-white/30 px-4 text-sm font-bold"
                  href={`/favourites/${favourite.slug}`}
                >
                  About this pub
                </Link>
              </div>
              {favouriteStop && (
                <StopActions stop={favouriteStop} today={today} />
              )}
            </article>
          </div>
        )}
        {eat
          .filter((s) => s.id !== favourite?.atlasId)
          .slice(0, 11)
          .map((s) => (
            <div role="listitem" key={s.id} className="flex">
              <PosterCard stop={s} today={today} />
            </div>
          ))}
      </Shelf>
    </section>
  );

  // What leads is the moment's: tonight after dark, après at last call.
  const lead =
    moment === "tonight" ? tonight : moment === "last-call" ? apres : null;

  return (
    <SavedOnPage signedIn={isSignedIn}>
      {data.read ? <span hidden data-village-read={data.read} /> : null}
      {lead}
      <div id="on" className="scroll-mt-24">
        {cal.today.length > 0 && (
          <Row
            id="today"
            kicker="Today"
            title="On today"
            rows={cal.today}
            today={today}
            testId="row-today"
          />
        )}
        {moment !== "tonight" && cal.tonight.length > 0 && tonight}
        <Row
          id="weekend"
          kicker="This weekend"
          title="The weekend on the mountain"
          rows={cal.weekend}
          today={today}
          testId="row-weekend"
          action={<More href="/snow/silverstar/explore">Plan a day →</More>}
        />
        <Row
          id="soon"
          kicker="Coming up"
          title="The next two weeks"
          rows={cal.soon}
          today={today}
          testId="row-soon"
          action={<More href="/snow/silverstar/explore">Everything on →</More>}
        />
      </div>
      {moment !== "last-call" && apres}
      <section className="mx-auto max-w-[1480px] px-5 lg:px-8">
        <CrewDoors
          today={today}
          daily={daily}
          weekly={weekly}
          twoOfUs={twoOfUs}
          bar={bar}
          seshLive={sesh}
        />
      </section>
      <Row
        id="gems"
        kicker="Off the obvious path"
        title="Hidden gems"
        rows={gems}
        today={today}
        testId="row-gems"
        action={
          <p className="max-w-xs text-xs text-[var(--sn-ice)]/70">
            Passport&apos;s pick from Atlas&apos;s village records — a different
            handful each day, not a ranking.
          </p>
        }
      />
      <p
        className="mx-auto max-w-[1480px] px-5 pt-6 text-xs text-[var(--sn-ice)]/60 lg:px-8"
        data-testid="feed-source"
      >
        Everything above is an Atlas record on the mountain ({stops.length} in
        the village), in Atlas&apos;s words; times and dates are the
        organiser&apos;s. Open any card for what Atlas doesn&apos;t say.
      </p>
    </SavedOnPage>
  );
}

/** The crew's doors: Passport's shared experiences, opened from the mountain. */
function CrewDoors({
  today,
  daily,
  weekly,
  twoOfUs,
  bar,
  seshLive,
}: {
  readonly seshLive: boolean;
  readonly today: string;
  readonly daily: ReturnType<typeof challengeOfDay>;
  readonly weekly: ReturnType<typeof challengeOfWeek>;
  readonly twoOfUs: readonly Stop[];
  readonly bar: readonly Stop[];
}) {
  const sesh = seshDoor(seshLive);
  return (
    <div className="space-y-5 pt-16" data-testid="crew-doors">
      <div>
        <p className="text-xs font-black tracking-[0.22em] text-[var(--sn-aurora)] uppercase">
          Bring your crew
        </p>
        <h2 id="crew" className="mt-1 text-3xl font-black sm:text-4xl">
          Make it a day worth telling.
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <CrewDayDoor />
        <Door
          testId="door-challenge"
          href="/snow/new?mountain=silverstar"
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
          testId="door-sesh"
          href={sesh.href}
          tone="from-[#5c1a2b] to-[#120610]"
          emoji="⚔️"
          kicker="Sesh Wars"
          title="Film it. Get challenged. Let the mountain vote."
          line={sesh.line}
          cta={sesh.cta}
        >
          <Link
            href={sesh.other.href}
            className="text-xs font-bold text-white/80 underline"
            data-testid="door-sesh-other"
          >
            {sesh.other.label}
          </Link>
        </Door>
        <Door
          testId="door-pulse"
          href={pulseHref(MOUNTAIN_QUESTIONS[0]!)}
          tone="from-[#3b2a6b] to-[#0d0a1f]"
          emoji="📣"
          kicker="Mountain Pulse"
          title="Settle it on the chairlift."
          line="Ask the mountain a question, send it round and see what people really think. Pick one or write your own:"
          cta="Ask your own"
        >
          <ul className="flex flex-wrap gap-1.5" data-testid="pulse-questions">
            {MOUNTAIN_QUESTIONS.slice(0, 4).map((q) => (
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
          photo="chalet"
          kicker="Date Night"
          title="Just the two of you."
          line="Plan a night for two in minutes and text it to the one you're taking. Ideas on the mountain:"
          cta="Plan a date night"
        >
          {twoOfUs.length > 0 && (
            <p className="text-xs text-white/80" data-testid="date-ideas">
              On the mountain:{" "}
              {twoOfUs.map((s, i) => (
                <span key={s.id}>
                  {i > 0 && " · "}
                  <Link href={`/passport/${s.id}`} className="underline">
                    {seriesTitle(s.title)}
                    {s.when.day ? ` (${dayLabel(s.when.day)})` : ""}
                  </Link>
                </span>
              ))}{" "}
              <span className="text-white/60">— Passport&apos;s idea.</span>
            </p>
          )}
        </Door>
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
              Pubs on the mountain: {bar.map((s) => s.title).join(" · ")}. Atlas
              doesn&apos;t say which show the game — call ahead.
            </p>
          )}
        </Door>
        <Door
          testId="door-analog"
          href="/snow/silverstar/explore#my-day"
          tone="from-[#2b3b2b] to-[#0b120b]"
          emoji="📵"
          kicker="Go analog"
          title="Plan it, then put the phone away."
          line="Build the day in the village guide — arrive, stops in order, how it fits — and keep it in a link. Then ride."
          cta="Build my day"
        />
        {inChristmas(today) && (
          <Door
            testId="door-christmas"
            href="/christmas?at=silverstar"
            photo="mainStreet"
            kicker="Christmas in the village"
            title="The holidays, up the hill."
            line="Lights, Santa, carols and New Year's Eve in Silver Star village — dated only where Atlas confirms it."
            cta="Christmas around Silver Star"
          />
        )}
      </div>
    </div>
  );
}
