import Image from "next/image";
import Link from "next/link";
import { PHOTOS } from "@/components/silverstar/photos";
import { Panel } from "@/components/mountain/Panel";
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
    <section className="space-y-4" data-testid="stay">
      <div className="space-y-4">
        <h3 className="text-2xl font-black">Places to stay</h3>
        <p className="text-sm text-[#1b1712]/70">
          Availability and prices are the places&apos; own — Go Have a Day shows
          neither. Open one to book.
        </p>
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
    </section>
  );
}

/** Passes and the road up: what to confirm before the day. */
export function GetReady({ dest }: { readonly dest: MountainDestination }) {
  const p = dest.practical;
  if (!p) return null;
  return (
    <section className="space-y-4" data-testid="get-ready">
      <h3 className="text-2xl font-black">Before you go</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        <div
          className="space-y-3 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07]"
          data-testid="passes"
        >
          <h4 className="text-xl font-black">Confirm your passes</h4>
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
          <h4 className="text-xl font-black">The road up</h4>
          <p className="text-sm text-[#1b1712]/70">
            Driving up on the morning? Check the road before you leave.
          </p>
          <Ext l={p.road} />
        </div>
      </div>
    </section>
  );
}

/**
 * **A Christmas tree, where cutting is authorised** (M1975). Atlas holds no
 * cutting areas, so Passport names no spot. What it can say is the Province's
 * own rule, read from its page on 2026-12-16: a free permit from each Natural
 * Resource District you will cut in, carried with you; not on private land,
 * plantations, research areas, parks, beside rivers, streams, lakes or swamps,
 * or in juvenile-spaced areas; and some areas have no trees to harvest.
 */
export function TreeOuting({ dest }: { readonly dest: MountainDestination }) {
  const t = dest.practical?.tree;
  if (!t) return null;
  const ask = (a: string) => `/discovery?ask=${encodeURIComponent(a)}`;
  return (
    <section
      className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-black/[0.07] sm:p-6"
      data-testid="tree"
    >
      <h3 className="text-2xl font-black">🎄 A Christmas tree outing</h3>
      <p className="max-w-2xl text-[#1b1712]/80">
        Atlas doesn&apos;t hold where cutting is allowed around {dest.name}, so
        Go Have a Day names no spot. The Province says how it works:
      </p>
      <ol className="max-w-2xl list-decimal space-y-1.5 pl-5 text-[15px]">
        <li>
          Get a <strong>free permit</strong> from the Natural Resource District
          where you&apos;ll cut — one per district — and carry it.
        </li>
        <li>
          Not allowed: private land, plantations, research areas, parks, beside
          rivers, streams, lakes or swamps, or juvenile-spaced areas.
        </li>
        <li>
          Some areas have no trees to harvest, so ask the district office which
          area to go to.
        </li>
        <li>
          Bring ropes, gloves, tools, tire chains, a first aid kit and a phone;
          resource roads are gravel and logging trucks use them.
        </li>
      </ol>
      <div className="flex flex-wrap gap-2">
        <Ext l={t} />
        <Link
          href={ask("Christmas tree farms and lots near Vernon")}
          className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/15 hover:ring-black/40"
        >
          Tree farms &amp; lots near Vernon →
        </Link>
      </div>
    </section>
  );
}

/** A mountain day need not end at the mountain boundary. */
export function Beyond({ dest }: { readonly dest: MountainDestination }) {
  const b = dest.beyond;
  if (!b) return null;
  return (
    <section className="space-y-4" data-testid="beyond">
      <h3 className="text-2xl font-black">Beyond {dest.name}</h3>
      <p className="max-w-2xl text-[#1b1712]/70">
        A mountain day doesn&apos;t have to end at the boundary. {b.town} and
        the valley are on the way home — and a day can hold places from both.
      </p>
      <div className="flex flex-wrap gap-3">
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
    </section>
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
      <Panel
        view="lifts"
        id="lifts"
        kicker="On the hill"
        title="Lifts & runs"
        testId="lifts-runs"
      >
        <p className="text-[#1b1712]/75" data-testid="lifts-none">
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
      </Panel>
    );
  const items = (xs?: readonly LiveItem[]) => xs ?? [];
  const openLifts = items(lifts?.items).filter((i) => i.status === "open");
  const openRuns = items(trails?.items).filter((i) => i.status === "open");
  const named = Boolean(lifts?.items?.length || trails?.items?.length);
  const none = (lifts?.open ?? 0) === 0 && (trails?.open ?? 0) === 0;
  return (
    <Panel
      view="lifts"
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
      <div className="space-y-4">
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
    </Panel>
  );
}

/**
 * **Arriving without a car** (Winter Park Express). The resort's own published
 * lines about the train, each with its page, and the links to book. Passport
 * states no fare and does not say a train is running today: the operators do.
 */
export function Transit({ dest }: { readonly dest: MountainDestination }) {
  const t = dest.transit;
  if (!t) return null;
  const photo = PHOTOS[t.photo];
  return (
    <section
      className="grid gap-5 overflow-hidden rounded-3xl bg-white ring-1 ring-black/[0.07] lg:grid-cols-[1fr_1.1fr]"
      data-testid="transit"
    >
      <figure className="relative min-h-48 lg:min-h-full">
        <Image
          src={photo.image}
          alt={photo.alt}
          fill
          loading="lazy"
          sizes="(min-width: 1024px) 40vw, 100vw"
          className="object-cover"
          style={{ objectPosition: photo.focus }}
        />
        <figcaption className="absolute right-3 bottom-1.5">
          <a
            href={photo.page}
            target="_blank"
            rel="noreferrer"
            className="text-[10px] text-white/90 [text-shadow:0_1px_3px_rgba(0,0,0,0.6)] hover:underline"
          >
            Photo: {photo.author}, {photo.taken} · {photo.license}
          </a>
        </figcaption>
      </figure>
      <div className="space-y-3 p-5 sm:p-6">
        <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
          No car, no problem
        </p>
        <h3 className="text-2xl font-black">🚆 {t.title}</h3>
        <ul className="space-y-2 text-[#1b1712]/80">
          {t.facts.map((f) => (
            <li key={f.text} className="flex gap-2">
              <span aria-hidden="true">•</span>
              <span>{f.text}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-[#1b1712]/60">
          As the resort published it (read 2026-12-22). Check the day&apos;s
          timetable and book with the operators.
        </p>
        <div className="flex flex-col items-start gap-2">
          {t.links.map((l) => (
            <Ext key={l.url} l={l} />
          ))}
        </div>
      </div>
    </section>
  );
}
