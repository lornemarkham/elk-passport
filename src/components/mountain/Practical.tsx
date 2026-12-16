import Link from "next/link";
import { Section } from "@/components/mountain/Section";
import { StayPhoto } from "@/components/mountain/StayPhoto";
import type {
  MountainDestination,
  PracticalLink,
} from "@/domain/mountain/destinations";
import type { Stop } from "@/domain/silverstar/stops";
import type { LiveItem, MountainToday } from "@/domain/snow/mountainRead";

const Ext = ({ l }: { readonly l: PracticalLink }) => (
  <a
    href={l.url}
    target="_blank"
    rel="noreferrer"
    className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/15 hover:ring-black/40"
  >
    {l.label} ↗<span className="font-normal text-[#1b1712]/55"> · {l.by}</span>
  </a>
);

/**
 * **Somewhere to stay** (M1970). Atlas's places to stay in the village, each a
 * link to its own page here (and so to its official website) and, where the
 * destination names the operator's booking page, a booking link. Passport
 * states no rate and no vacancy: those are the operator's, and a link says so.
 * Asked for by the section itself, never injected into a feed (§12).
 */
export function StaySection({
  dest,
  list,
}: {
  readonly dest: MountainDestination;
  readonly list: readonly { stop: Stop; book?: PracticalLink }[];
}) {
  const p = dest.practical;
  if (!p) return null;
  return (
    <Section
      id="stay"
      kicker="Friday night or Saturday morning?"
      title="Where to stay"
      line="Availability and prices are the places' own — Go Have a Day shows neither. Open one to book."
      testId="stay"
    >
      <div className="space-y-4 px-5 lg:px-8">
        <div className="flex flex-wrap gap-2">
          {p.stay.map((l) => (
            <Ext key={l.url} l={l} />
          ))}
        </div>
        {list.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map(({ stop, book }) => (
              <li
                key={stop.id}
                className="flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.07]"
                data-testid="stay-card"
              >
                <StayPhoto stop={stop} />
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <h3 className="text-lg font-extrabold">{stop.title}</h3>
                  <p className="line-clamp-2 text-sm text-[#1b1712]/70">
                    {stop.description || `${stop.subtype ?? "Place to stay"}`}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {book && (
                      <a
                        href={book.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-black"
                        style={{
                          background: dest.accent,
                          color: dest.onAccent,
                        }}
                        data-testid="book-link"
                      >
                        {book.label} ↗
                      </a>
                    )}
                    <Link
                      href={`/passport/${stop.id}`}
                      className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/15"
                    >
                      Details &amp; website
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[#1b1712]/75">
            Atlas holds no places to stay on {dest.name} right now; the
            resort&apos;s own list above has them.
          </p>
        )}
      </div>
    </Section>
  );
}

/** Passes, the road, and the one thing nobody holds data for: a tree to cut. */
export function GetReady({ dest }: { readonly dest: MountainDestination }) {
  const p = dest.practical;
  if (!p) return null;
  return (
    <Section
      id="ready"
      kicker="Before you go"
      title="Passes, the road, a Christmas tree"
      testId="get-ready"
    >
      <div className="grid gap-4 px-5 lg:grid-cols-3 lg:px-8">
        <div
          className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
          data-testid="passes"
        >
          <h3 className="text-xl font-black">Confirm your passes</h3>
          <p className="text-sm text-[#1b1712]/70">
            What a pass covers, and which days, is the pass-maker&apos;s to say.
            Check before the day.
          </p>
          <div className="flex flex-col items-start gap-2">
            {p.passes.map((l) => (
              <Ext key={l.url} l={l} />
            ))}
          </div>
        </div>
        <div
          className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
          data-testid="road"
        >
          <h3 className="text-xl font-black">The road up</h3>
          <p className="text-sm text-[#1b1712]/70">
            Driving up on the morning? Check the road before you leave.
          </p>
          <Ext l={p.road} />
        </div>
        {p.tree && (
          <div
            className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
            data-testid="tree"
          >
            <h3 className="text-xl font-black">A Christmas tree</h3>
            <p className="text-sm text-[#1b1712]/70">
              Atlas doesn&apos;t hold where cutting is allowed around{" "}
              {dest.name} yet, so Go Have a Day names no spot. The Province
              issues the permit for cutting on Crown land and says where; get it
              first. Cutting without one is illegal.
            </p>
            <Ext l={p.tree} />
            <Link
              href={`/discovery?ask=${encodeURIComponent("Christmas tree near Vernon")}`}
              className="inline-block text-sm font-bold underline"
            >
              Ask Discovery about tree farms and lots →
            </Link>
          </div>
        )}
      </div>
    </Section>
  );
}

/** A mountain day need not end at the mountain boundary. */
export function Beyond({ dest }: { readonly dest: MountainDestination }) {
  const b = dest.beyond;
  if (!b) return null;
  return (
    <Section
      id="beyond"
      kicker="Past the mountain"
      title={`Beyond ${dest.name}`}
      line={`A mountain day doesn't have to end at the boundary. ${b.town} and the valley are on the way home — and a day can hold places from both.`}
      testId="beyond"
    >
      <div className="flex flex-wrap gap-3 px-5 lg:px-8">
        {b.asks.map((a) => (
          <Link
            key={a.ask}
            href={`/discovery?ask=${encodeURIComponent(a.ask)}`}
            className="inline-flex min-h-12 items-center rounded-full bg-white px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
          >
            {a.label} →
          </Link>
        ))}
        {b.townPath && (
          <Link
            href={b.townPath}
            className="inline-flex min-h-12 items-center rounded-full bg-white px-5 font-bold ring-1 ring-black/15 hover:ring-black/40"
          >
            All of {b.town} →
          </Link>
        )}
      </div>
    </Section>
  );
}

const DIFF_ORDER = ["green", "blue", "black", "double-black"];

/**
 * **Lifts and runs** (M1970): what is open, area by area, from Atlas's reading
 * of the resort's own report — with its age. Individual lifts and runs are
 * listed by name as soon as Atlas supplies them; until then the page says the
 * names are not in Atlas yet and links the resort's live list. A run with no
 * reading is unknown, never closed.
 */
export function LiftsAndRuns({
  dest,
  reading,
  liftsUrl,
}: {
  readonly dest: MountainDestination;
  readonly reading: MountainToday | null;
  readonly liftsUrl?: string;
}) {
  const live = reading?.live;
  const lifts = live?.lifts;
  const trails = live?.trails;
  if (!live || live.state === "unavailable" || (!lifts && !trails))
    return (
      <Section
        id="lifts"
        kicker="On the hill"
        title="Lifts & runs"
        testId="lifts-runs"
      >
        <p className="px-5 text-[#1b1712]/75 lg:px-8">
          Atlas has no lift or run reading for {dest.name} right now.{" "}
          {liftsUrl && (
            <a
              href={liftsUrl}
              target="_blank"
              rel="noreferrer"
              className="font-bold underline"
            >
              The resort&apos;s live list ↗
            </a>
          )}
        </p>
      </Section>
    );
  const items = (xs?: readonly LiveItem[]) => xs ?? [];
  const openLifts = items(lifts?.items).filter((i) => i.status === "open");
  const openRuns = items(trails?.items).filter((i) => i.status === "open");
  const named = Boolean(lifts?.items?.length || trails?.items?.length);
  const none = (lifts?.open ?? 0) === 0 && (trails?.open ?? 0) === 0;
  return (
    <Section
      id="lifts"
      kicker={live.state === "fresh" ? "● Live" : "◆ Old reading"}
      title="Lifts & runs"
      line={
        none
          ? "Nothing is reported open right now."
          : `${lifts?.open ?? "?"} of ${lifts?.of ?? "?"} lifts and ${trails?.open ?? "?"} of ${trails?.of ?? "?"} runs are open.`
      }
      testId="lifts-runs"
      action={
        liftsUrl ? (
          <a
            href={liftsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12"
          >
            The resort&apos;s live list ↗
          </a>
        ) : undefined
      }
    >
      <div className="space-y-4 px-5 lg:px-8">
        {live.areas.length > 0 && (
          <div
            className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/[0.07]"
            data-testid="lift-areas"
          >
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Lifts and runs open, by area
              </caption>
              <thead className="bg-black/[0.03] text-xs tracking-wide text-[#1b1712]/60 uppercase">
                <tr>
                  <th className="px-4 py-2">Area</th>
                  <th className="px-4 py-2">Lifts open</th>
                  <th className="px-4 py-2">Runs open</th>
                </tr>
              </thead>
              <tbody>
                {live.areas.map((a) => (
                  <tr key={a.name} className="border-t border-black/[0.06]">
                    <th scope="row" className="px-4 py-2 font-bold">
                      {a.name}
                    </th>
                    <td className="px-4 py-2">
                      {a.lifts ? `${a.lifts.open} of ${a.lifts.of}` : "—"}
                    </td>
                    <td className="px-4 py-2">
                      {a.trails ? `${a.trails.open} of ${a.trails.of}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {named ? (
          <div className="grid gap-4 md:grid-cols-2" data-testid="lift-names">
            <div className="rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]">
              <h3 className="text-lg font-black">Lifts open</h3>
              {openLifts.length ? (
                <ul className="mt-2 space-y-1">
                  {openLifts.map((i) => (
                    <li key={i.name}>
                      ✓ {i.name}
                      {i.area ? ` · ${i.area}` : ""}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="pt-2 text-sm">No lift is reported open.</p>
              )}
            </div>
            <div className="rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]">
              <h3 className="text-lg font-black">Runs open</h3>
              {openRuns.length ? (
                DIFF_ORDER.map((d) => {
                  const r = openRuns.filter((i) => i.difficulty === d);
                  return r.length ? (
                    <p key={d} className="pt-2 text-sm">
                      <strong className="capitalize">{d}</strong>:{" "}
                      {r.map((i) => i.name).join(", ")}
                    </p>
                  ) : null;
                })
              ) : (
                <p className="pt-2 text-sm">No run is reported open.</p>
              )}
            </div>
          </div>
        ) : (
          <p
            className="text-sm text-[#1b1712]/70"
            data-testid="lift-names-pending"
          >
            Atlas reads open counts for each area of the mountain. It
            doesn&apos;t name each lift and run yet — Go Have a Day shows none
            it hasn&apos;t been told, and an unread run is unknown, not closed.
            The resort&apos;s own list has every one.
          </p>
        )}
        <p className="text-xs text-[#1b1712]/60">
          {live.note ?? "Read from the resort's own status pages."}
        </p>
      </div>
    </Section>
  );
}
