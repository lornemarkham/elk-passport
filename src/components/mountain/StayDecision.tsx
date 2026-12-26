import Link from "next/link";
import { LeaveBy } from "@/components/mountain/MountainControls";
import type { MountainDestination } from "@/domain/mountain/destinations";
import {
  clockWords,
  daySheet,
  longDay,
  openRank,
  stays,
  weekday,
} from "@/domain/mountain/plan";
import { addDays } from "@/domain/silverstar/filters";
import type { Stop } from "@/domain/silverstar/stops";
import { resortFacts } from "@/domain/snow/resorts";

const NIGHT = 17 * 60;

/**
 * **Stay the night before, or drive up that morning?** (M1975) — the choice
 * a couple actually makes, set out side by side from what is stated: what the
 * evening before offers (dated night events, places that publish hours that
 * evening), what the morning needs (the resort's first-chair hour, the road,
 * your own drive), and where to ask about a bed. No price and no vacancy:
 * those are the hotel's, so the card says so and links to it.
 */
export function StayDecision({
  dest,
  stops,
  date,
}: {
  readonly dest: MountainDestination;
  readonly stops: readonly Stop[];
  readonly date: string;
}) {
  const facts = resortFacts(dest.id);
  const eve = addDays(date, -1);
  const evening = daySheet(stops, facts, eve);
  const morning = daySheet(stops, facts, date);
  const night = evening.events.filter(
    (s) => /night/i.test(s.title) || (s.when.startMin ?? 0) >= NIGHT,
  );
  const open = evening.eats.filter((e) => openRank(e.hours) === 0).slice(0, 3);
  const bed = stays(stops, dest).find((s) => s.book);
  const p = dest.practical;
  const before = evening.season.state === "before";

  return (
    <div
      className="overflow-hidden rounded-3xl bg-white ring-1 ring-black/[0.08]"
      data-testid="stay-decision"
    >
      <div className="grid md:grid-cols-2">
        <div className="space-y-3 p-5 md:border-r md:border-black/[0.07]">
          <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
            Option A · Stay {weekday(eve)} night
          </p>
          <h3 className="text-xl font-black">First chair is a walk away</h3>
          <ul className="space-y-2 text-[15px]" data-testid="stay-facts">
            {before && (
              <li>
                ⚠ {longDay(eve)} is before the resort&apos;s published opening.
              </li>
            )}
            {night.length > 0 ? (
              <li data-testid="eve-night">
                🌙 Dated that evening:{" "}
                {night.slice(0, 2).map((s, i) => (
                  <span key={s.id}>
                    {i > 0 && ", "}
                    <Link
                      href={`/passport/${s.id}`}
                      className="font-bold underline"
                    >
                      {s.title}
                    </Link>
                  </span>
                ))}
                .
              </li>
            ) : (
              <li className="text-[#1b1712]/70" data-testid="eve-night">
                🌙 Atlas lists nothing dated on {weekday(eve)} evening.
              </li>
            )}
            {open.length > 0 ? (
              <li data-testid="eve-eats">
                🍻 Say they&apos;re open {weekday(eve)}:{" "}
                {open.map((e, i) => (
                  <span key={e.stop.id}>
                    {i > 0 && "; "}
                    <Link
                      href={`/passport/${e.stop.id}`}
                      className="font-bold underline"
                    >
                      {e.stop.title}
                    </Link>{" "}
                    <span className="text-[#1b1712]/70">
                      ({e.hours.replace(/^As published: /, "")})
                    </span>
                  </span>
                ))}
                .
              </li>
            ) : (
              <li className="text-[#1b1712]/70" data-testid="eve-eats">
                🍻 Atlas holds no published {weekday(eve)} hours for the
                village&apos;s pubs and restaurants — ask them.
              </li>
            )}
            <li>
              🛏️ Rates and rooms are the hotel&apos;s to say; Go Have a Day
              shows neither.
            </li>
          </ul>
          <div className="flex flex-wrap gap-2">
            {bed?.book && (
              <a
                href={bed.book.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-[var(--mt-accent)] px-5 text-sm font-black text-[var(--mt-on-accent)]"
                data-testid="decision-book"
              >
                {bed.book.label} ↗
              </a>
            )}
            {p?.stay[0] && (
              <a
                href={p.stay[0].url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/20"
              >
                All places to stay ↗
              </a>
            )}
          </div>
        </div>

        <div className="space-y-3 bg-[#fbf8f3] p-5">
          <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
            Option B · Drive up {weekday(date)} morning
          </p>
          <h3 className="text-xl font-black">Nothing to book</h3>
          <ul className="space-y-2 text-[15px]" data-testid="drive-facts">
            {morning.liftHours ? (
              <li data-testid="first-chair">
                🚡 Lifts, as published: {clockWords(morning.liftHours.from)} to{" "}
                {clockWords(morning.liftHours.to)}
              </li>
            ) : (
              <li className="text-[#1b1712]/70" data-testid="first-chair">
                🚡 The resort hasn&apos;t published lift hours for{" "}
                {weekday(date)} that Passport has read.
              </li>
            )}
            {p?.road && (
              <li>
                🛣️ Driving up means the road to {dest.name} in winter:{" "}
                <a
                  href={p.road.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold underline"
                >
                  check {p.road.by} before you leave ↗
                </a>
              </li>
            )}
          </ul>
          {morning.liftHours && (
            <LeaveBy
              firstChair={morning.liftHours.from}
              quote={morning.liftHours.quote}
            />
          )}
        </div>
      </div>
      <p className="border-t border-black/[0.07] bg-[#fff4ec] px-5 py-3 text-sm text-[#1b1712]/80">
        <strong>Rule of thumb:</strong> stay if {weekday(eve)} evening has
        something you want (night skiing, a pub) or you&apos;d rather not meet
        the road at dawn; drive if you want the day without the room. Either
        way, check the road.
      </p>
    </div>
  );
}
