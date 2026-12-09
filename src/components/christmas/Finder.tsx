"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Info } from "lucide-react";
import { FindCard } from "./FindCard";
import { CARD_GRID, DiscoveryRow } from "./DiscoveryRow";
import { useThemes } from "./discoveryState";
import { HOME_KEY } from "./home";
import { AtlasDown } from "./parts";
import { discoverHref, type Ask, type Find } from "@/domain/christmas/discover";
import {
  comingUp,
  hostFor,
  shownIn,
  viewOf,
  type FinderData,
} from "@/domain/christmas/finder";
import { themeById } from "@/domain/christmas/themes";
import { shortDay } from "@/domain/christmas/when";

/** Cards a section shows before "Show more" — a phone is not a database. */
const FIRST = 6;
const MORE = 12;

/** "tomorrow", "this weekend", "Sat, Nov 29" — said mid-sentence. */
const said = (when: string) =>
  /^(Tonight|Tomorrow|This weekend|Any date)$/.test(when)
    ? when.toLowerCase()
    : when;

/** Cards a row carries before "View all" opens the grid. */
const ROW = 12;

/**
 * **Christmas discovery, in the visitor's hand** (owner brief M1128, "One
 * Beautiful Experience"; M1175, "one connected discovery experience"). The
 * server has answered where, when and how far for every category at once
 * (`finderData`); this filters it by the categories chosen at the top of
 * the page (`Categories`, `useThemes`) — the same choice that narrows
 * Happening today and Coming up, so the page is one discovery, not several.
 *
 * Undated, the shelves are the standard rows (`DiscoveryRow`): three across
 * on a desktop, swipeable on a phone, each with "View all" opening it as the
 * standard grid; what Today and Coming up already showed is left out. A
 * dated look is the complete answer for those days, as a grid with "Show
 * more". When nothing matches, the page answers as a host would
 * (`hostFor`).
 *
 * How the list was made — the radius, what was set aside and why — is one
 * tap away under _How we chose these_, never on every screen.
 */
export function Finder({
  data,
  ask,
  today,
  when,
  townName,
  origin,
  youngest,
  pinsOn,
  outage,
  ageUnchecked,
  dayUnchecked = false,
  lights,
  evening,
  eveningFor = "day",
  withComingUp = false,
  alsoAbove = [],
}: {
  readonly data: FinderData;
  readonly ask: Ask;
  readonly today: string;
  /** "Tomorrow", "Sat, Nov 29 – Sun, Nov 30", "Any date". */
  readonly when: string;
  readonly townName: string;
  readonly origin: { latitude: number; longitude: number };
  readonly youngest?: number;
  /** Community displays lit for the days: they count as Holiday lights. */
  readonly pinsOn: number;
  readonly outage: boolean;
  /**
   * Atlas's verdict for this age was not back in time: nothing here is set
   * aside for it yet (QA-dca7ad3551639201).
   */
  readonly ageUnchecked?: number;
  /**
   * Atlas's reading of the day was not back in time: only finds with their
   * own dates are offered as on (QA-87b3740486a25462).
   */
  readonly dayUnchecked?: boolean;
  /** The community map's displays, rendered by the server. */
  readonly lights?: ReactNode;
  /** Dinner open that evening (a single day asked), rendered by the server. */
  readonly evening?: ReactNode;
  /** "day": dinner for one chosen day; "food": shown when Food & Drink is chosen. */
  readonly eveningFor?: "day" | "food";
  /**
   * The page shows Today and Coming up above (an undated look, M1154): what
   * they show, for the same categories, is left out here so nothing is said
   * twice (M1175: one discovery state), and this weekend is theirs to say.
   */
  readonly withComingUp?: boolean;
  /** Featured events answering this ask, said in the band above this list. */
  readonly alsoAbove?: readonly string[];
}) {
  const params = useSearchParams();
  const { themes, clear } = useThemes();
  const themeKey = themes.join(",");
  const [shown, setShown] = useState(FIRST);
  // "View all" on a row opens it as the complete grid, here.
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const openAll = (id: string) => setOpen((o) => new Set(o).add(id));
  // New categories start every shelf afresh (React's reset-on-change).
  const [seenKey, setSeenKey] = useState(themeKey);
  if (seenKey !== themeKey) {
    setSeenKey(themeKey);
    setShown(FIRST);
    setOpen(new Set());
  }
  // Shelves far down the page are drawn once the page is in the hand, so a
  // phone's first answer is the spotlight and what's near, not every row.
  const [later, setLater] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setLater(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const dated = Boolean(ask.from || ask.to);
  const days = { from: ask.from, to: ask.to };

  // Home, from any Christmas page, comes back to this very discovery.
  useEffect(() => {
    try {
      const q = params.toString();
      sessionStorage.setItem(HOME_KEY, q ? `?${q}` : "");
    } catch {
      /* private mode: Home opens on the defaults */
    }
  }, [params]);

  const showLights = themes.length === 0 || themes.includes("lights");
  const above = withComingUp ? shownIn(comingUp(data, today, themes)) : [];
  const leftOut = above.length > 0 ? new Set(above) : undefined;
  const view = viewOf(
    leftOut
      ? {
          ...data,
          near: data.near.filter((f) => !leftOut.has(f.experience.id)),
        }
      : data,
    themes,
    days,
    today,
  );
  const showEvening =
    eveningFor === "food"
      ? themes.includes("food")
      : themes.length === 0 || themes.includes("food");
  const venuesFirst =
    eveningFor === "food" && themes.includes("food") && Boolean(evening);
  // Community lights count as Holiday lights, so they are something too.
  const empty =
    view.empty &&
    !(leftOut && data.near.length) &&
    !(showLights && pinsOn > 0) &&
    !(eveningFor === "food" && showEvening && evening);
  const host = empty ? hostFor(data, themes, days, today) : undefined;
  const asked = themes.length
    ? themes.map((t) => themeById(t).label).join(" or ")
    : "Christmas events";

  // A card says the chosen category it belongs to, when there is one.
  const chosenOf = (f: Find) =>
    themes.find((t) => f.reading.themes.includes(t));
  const card = (f: Find) => {
    const chosen = chosenOf(f);
    return (
      <FindCard
        key={f.experience.id}
        find={f}
        origin={origin}
        {...(youngest !== undefined ? { youngest } : {})}
        {...(chosen ? { theme: chosen } : {})}
      />
    );
  };
  // Seasonal activities say so: no date is promised (M1179).
  const seasonalCard = (f: Find) => {
    const chosen = chosenOf(f);
    return (
      <FindCard
        key={f.experience.id}
        find={f}
        origin={origin}
        seasonal
        {...(youngest !== undefined ? { youngest } : {})}
        {...(chosen ? { theme: chosen } : {})}
      />
    );
  };
  const linkFor = (next: Partial<Ask>) =>
    discoverHref({ ...ask, themes, ...next });

  return (
    <div className="space-y-8 sm:space-y-12" data-testid="finder">
      {outage && <AtlasDown />}
      {ageUnchecked !== undefined && !outage && (
        <p
          role="status"
          data-testid="age-unchecked"
          className="rounded-[22px] bg-[#fdf3dc] p-4 text-base text-[#5c4210]"
        >
          Still checking the organisers&apos; age rules for a {ageUnchecked}
          -year-old, so nothing below is set aside for age yet.{" "}
          <Link
            href={linkFor({})}
            className="font-semibold underline underline-offset-2"
          >
            Check again
          </Link>
        </p>
      )}

      {dayUnchecked && !outage && (
        <p
          role="status"
          data-testid="day-unchecked"
          className="rounded-[22px] bg-[#fdf3dc] p-4 text-base text-[#5c4210]"
        >
          Still checking which places are open{" "}
          {/^(Tonight|Tomorrow)$/.test(when)
            ? when.toLowerCase()
            : `on ${when}`}
          , so below are only the events with their own dates.{" "}
          <Link
            href={linkFor({})}
            className="font-semibold underline underline-offset-2"
          >
            Check again
          </Link>
        </p>
      )}

      {/* -------------------------------------------- nothing for this ask */}
      {empty && !outage && host && (
        <section
          className="rounded-[28px] bg-white p-5 shadow-[0_10px_34px_rgba(8,35,25,0.08)] ring-1 ring-black/5 sm:p-8"
          data-testid="nothing"
          aria-labelledby="nothing-title"
        >
          <h2
            id="nothing-title"
            className="ghad-display text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl"
          >
            {dated
              ? `No ${asked} confirmed for ${said(when)} near ${townName}`
              : `No ${asked} listed near ${townName} yet`}
          </h2>
          <p className="mt-1 text-base text-[var(--gh-ink-soft)]">
            {host.next.length || host.sameDay.length || host.further.length
              ? "Here's what we'd suggest instead — your date and distance stay as they are."
              : "Nothing we know of comes close yet. Try another day, or look a little further."}
          </p>

          {host.next.length > 0 && (
            <div className="mt-5" data-testid="host-next">
              <h3 className="text-sm font-bold tracking-[0.12em] text-[#b3242f] uppercase">
                The next confirmed days
              </h3>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {host.next.map(({ day, finds }) => (
                  <li key={day}>
                    <Link
                      href={linkFor({ when: undefined, from: day, to: day })}
                      scroll={false}
                      className="flex h-full flex-col rounded-[18px] bg-[#f6efe2] p-3.5 ring-1 ring-black/5 hover:ring-black/25"
                      data-testid="host-next-day"
                    >
                      <span className="text-sm font-extrabold text-[#0f3b2b]">
                        {shortDay(day)}
                      </span>
                      {finds.map((f) => (
                        <span
                          key={f.experience.id}
                          className="mt-0.5 leading-tight font-bold"
                        >
                          {f.experience.title}
                        </span>
                      ))}
                      <span className="mt-auto pt-2 text-sm font-semibold text-[#8e1d26]">
                        Show {shortDay(day)} →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {host.sameDay.length > 0 && (
            <div className="mt-6" data-testid="host-same-day">
              <h3 className="text-sm font-bold tracking-[0.12em] text-[#b3242f] uppercase">
                {dated ? `Also on ${said(when)}, nearby` : "Also near you"}
              </h3>
              <div className={`mt-3 ${CARD_GRID}`}>
                {host.sameDay.map(card)}
              </div>
            </div>
          )}

          {host.further.length > 0 && (
            <div className="mt-6" data-testid="host-further">
              <h3 className="text-sm font-bold tracking-[0.12em] text-[#b3242f] uppercase">
                A little further, {said(when)}
              </h3>
              <div className={`mt-3 ${CARD_GRID}`}>
                {host.further.map(card)}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            {dated && (
              <Link
                href={linkFor({
                  when: undefined,
                  from: undefined,
                  to: undefined,
                })}
                scroll={false}
                className="inline-flex min-h-12 items-center rounded-full bg-[#0f3b2b] px-5 font-bold text-white"
                data-testid="host-any-date"
              >
                Any date
              </Link>
            )}
            {themes.length > 0 && (
              <button
                type="button"
                onClick={clear}
                className="inline-flex min-h-12 items-center rounded-full border-2 border-black/10 bg-white px-5 font-bold hover:border-black/30"
              >
                Everything
              </button>
            )}
          </div>
        </section>
      )}

      {/* Food & Drink chosen: the places to eat sit beside the festive finds,
          not at the foot of the page (M1263). */}
      {venuesFirst && evening}

      {/* ------------------------------------------------- the spotlight */}
      {view.spotlight && (
        <section aria-labelledby="spotlight-title" data-testid="spotlight">
          <h2
            id="spotlight-title"
            className="mb-3 text-sm font-bold tracking-[0.14em] text-[#b3242f] uppercase"
          >
            {dated ? `Top pick for ${said(when)}` : "Top pick"}
          </h2>
          <FindCard
            find={view.spotlight}
            origin={origin}
            feature
            {...(youngest !== undefined ? { youngest } : {})}
            {...(chosenOf(view.spotlight)
              ? { theme: chosenOf(view.spotlight)! }
              : {})}
          />
        </section>
      )}

      {view.weekend.length > 0 && !withComingUp && (
        <Shelf
          id="weekend"
          kicker="This weekend"
          title="Something wonderful this weekend"
          finds={view.weekend}
          card={card}
          open
        />
      )}

      {view.around.length > 0 &&
        (dated || open.has("near") ? (
          <Section
            id="near"
            kicker={`Around ${townName}`}
            title={
              dated ? `What's on ${said(when)}` : "More Christmas around you"
            }
            count={view.around.length}
            {...(alsoAbove.length
              ? {
                  line: `Also on, shown above: ${alsoAbove.join(", ")}.`,
                }
              : {})}
          >
            <div className={CARD_GRID}>
              {view.around.slice(0, Math.max(shown, ROW)).map(card)}
            </div>
            {view.around.length > Math.max(shown, ROW) && (
              <button
                type="button"
                onClick={() => setShown((n) => Math.max(n, ROW) + MORE)}
                className="mt-5 inline-flex min-h-12 items-center rounded-full border-2 border-black/10 bg-white px-5 font-semibold hover:border-black/30"
                data-testid="more-near"
              >
                Show {Math.min(MORE, view.around.length - Math.max(shown, ROW))}{" "}
                more
              </button>
            )}
          </Section>
        ) : (
          <Shelf
            id="near"
            kicker={`Around ${townName}`}
            title="More Christmas around you"
            finds={view.around}
            card={card}
            onAll={() => openAll("near")}
          />
        ))}

      {showEvening && !venuesFirst && evening}
      {showLights && lights}

      {later && view.seasonal.length > 0 && (
        <Shelf
          id="seasonal"
          kicker={dated ? `Open ${said(when)}` : "Any day this season"}
          title={dated ? "Seasonal activities" : "Seasonal favourites"}
          line={
            dated
              ? `Rinks, hills and places whose stated hours or season include ${said(when)}. Not events — check opening times before you go.`
              : "Rinks, hills and places that are part of the season. Their days aren't listed, so check before you go."
          }
          finds={view.seasonal}
          card={seasonalCard}
          open={open.has("seasonal")}
          onAll={() => openAll("seasonal")}
        />
      )}

      {later && view.drive.length > 0 && (
        <Shelf
          id="drive"
          kicker="Worth the drive"
          title="A little further afield"
          line={`Big Christmas outings beyond ${ask.km} km of ${townName}.`}
          finds={view.drive}
          card={card}
          open={open.has("drive")}
          onAll={() => openAll("drive")}
        />
      )}

      {later && view.maybe.length > 0 && (
        <Shelf
          id="maybe"
          kicker="Seasonal and ongoing"
          title="More winter adventures"
          line="These listings don't confirm a particular day, so they aren't offered as on for one. Check their dates and hours before you go."
          finds={view.maybe}
          card={seasonalCard}
          open={open.has("maybe")}
          onAll={() => openAll("maybe")}
        />
      )}

      {data.unplacedFinds.length > 0 && (
        <Section
          id="unplaced"
          kicker="Set apart"
          title="Location not confirmed"
          line={`These listings don't say where they are, so they could be anywhere — not necessarily near ${townName}. Check before you go.`}
        >
          <div className={CARD_GRID}>
            {data.unplacedFinds
              .filter(
                (f) =>
                  themes.length === 0 ||
                  f.reading.themes.some((t) => themes.includes(t)),
              )
              .map(card)}
          </div>
        </Section>
      )}

      {ask.budget === "free" && (data.removed.budget ?? 0) > 0 && (
        <p
          className="max-w-2xl text-base text-[var(--gh-ink-soft)]"
          data-testid="budget-left-out"
        >
          {data.removed.budget}{" "}
          {data.removed.budget === 1
            ? "more listing doesn't"
            : "more listings don't"}{" "}
          say whether {data.removed.budget === 1 ? "it is" : "they are"} free,
          so {data.removed.budget === 1 ? "it isn't" : "they aren't"} shown
          here.{" "}
          <Link
            href={discoverHref({ ...ask, budget: "any" })}
            scroll={false}
            className="font-semibold underline underline-offset-4"
            data-testid="show-not-free-link"
          >
            Show them too
          </Link>
        </p>
      )}

      <HowWeChose data={data} ask={ask} townName={townName} />
    </div>
  );
}

/**
 * **A shelf of events as one row** (M1175): the standard row — three across
 * on a desktop, swipeable on a phone — with "View all" opening the whole
 * shelf as the standard grid. `open` shows it as the grid from the start.
 */
function Shelf({
  id,
  kicker,
  title,
  line,
  finds,
  card,
  open = false,
  onAll,
}: {
  readonly id: string;
  readonly kicker: string;
  readonly title: string;
  readonly line?: string;
  readonly finds: readonly Find[];
  readonly card: (f: Find) => ReactNode;
  readonly open?: boolean;
  readonly onAll?: () => void;
}) {
  if (open)
    return (
      <Section
        id={id}
        kicker={kicker}
        title={title}
        {...(line ? { line } : {})}
      >
        <div className={CARD_GRID}>{finds.map(card)}</div>
      </Section>
    );
  const more = finds.length > 6;
  return (
    <div
      id={`shelf-${id}`}
      data-testid={`shelf-${id}`}
      className="scroll-mt-24"
    >
      <DiscoveryRow
        id={id}
        kicker={kicker}
        title={title}
        {...(line ? { line } : {})}
        count={finds.length}
        {...(more && onAll
          ? { viewAll: { onClick: onAll, label: `View all ${finds.length}` } }
          : {})}
      >
        {finds.slice(0, ROW).map(card)}
      </DiscoveryRow>
    </div>
  );
}

function Section({
  id,
  kicker,
  title,
  line,
  count,
  children,
}: {
  readonly id: string;
  readonly kicker: string;
  readonly title: string;
  readonly line?: string;
  readonly count?: number;
  readonly children: ReactNode;
}) {
  return (
    <section
      id={`shelf-${id}`}
      className="scroll-mt-24"
      data-testid={`shelf-${id}`}
      aria-labelledby={`shelf-${id}-title`}
    >
      <p className="text-sm font-bold tracking-[0.14em] text-[#b3242f] uppercase">
        {kicker}
      </p>
      <h2
        id={`shelf-${id}-title`}
        className="ghad-display mt-1 text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl"
      >
        {title}
        {count !== undefined && (
          <span className="ml-2 text-lg font-semibold text-[var(--gh-ink-soft)]">
            {count}
          </span>
        )}
      </h2>
      {line && (
        <p className="mt-1 max-w-2xl text-base text-[var(--gh-ink-soft)]">
          {line}
        </p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const REMOVED: Readonly<Record<string, string>> = {
  dates: "aren't on these dates",
  unconfirmed: "aren't confirmed for tonight",
  finished: "have already finished today",
  budget: "aren't stated as free",
  children: "are aimed at children",
  time: "usually take longer than you have",
  distance: "are further away, or in another part of the province",
};

/**
 * **How we chose these** — the evidence, on demand (owner brief M1128:
 * "sophisticated underneath, beautifully simple on the surface"). The
 * radius and how it is measured, what each rule set aside, and the listings
 * with no confirmed place or an earlier year's dates, which are never shown
 * as near or as this year's.
 */
function HowWeChose({
  data,
  ask,
  townName,
}: {
  readonly data: FinderData;
  readonly ask: Ask;
  readonly townName: string;
}) {
  const removed = Object.entries(data.removed).filter(
    ([why, n]) => n > 0 && REMOVED[why],
  );
  return (
    <details
      className="rounded-[20px] p-1 text-sm text-[var(--gh-ink-soft)]"
      data-testid="how-we-chose"
    >
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold underline underline-offset-4 [&::-webkit-details-marker]:hidden">
        <Info className="h-4 w-4" aria-hidden />
        How we chose these
      </summary>
      <div className="mt-2 max-w-3xl space-y-2 pl-1">
        <p>
          Everything here is within {ask.km} km of {townName}, measured in a
          straight line from the town. Events come from local event listings,
          with their own dates; &ldquo;On now&rdquo; and &ldquo;Upcoming&rdquo;
          mean the organiser&apos;s dates are confirmed. Lights on the map are
          pinned by locals and checked by a person. We never invent a time, a
          price or that something is open.
        </p>
        {removed.length > 0 && (
          <p data-testid="removed">
            Not shown:{" "}
            {removed.map(([why, n]) => `${n} that ${REMOVED[why]}`).join(" · ")}
            .
          </p>
        )}
        {data.unplaced > 0 && (
          <p data-testid="unplaced-note">
            {data.unplaced}{" "}
            {data.unplaced === 1 ? "listing doesn't" : "listings don't"} say
            where {data.unplaced === 1 ? "it is" : "they are"}, so{" "}
            {data.unplaced === 1 ? "it isn't" : "they aren't"} shown as near
            you.{" "}
            {!ask.unplaced && (
              <Link
                href={discoverHref({ ...ask, unplaced: true }).replace(
                  "#discover",
                  "#shelf-unplaced",
                )}
                scroll={false}
                className="font-semibold underline underline-offset-4"
                data-testid="show-unplaced-link"
              >
                See them, set apart
              </Link>
            )}
          </p>
        )}
        {data.past > 0 && (
          <p>
            {data.past} {data.past === 1 ? "listing has" : "listings have"} only
            an earlier year&apos;s dates, so{" "}
            {data.past === 1 ? "it isn't" : "they aren't"} shown as on this
            year.
          </p>
        )}
      </div>
    </details>
  );
}
