import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import type { OffBeatenCardModel } from "@/domain/discovery/offBeatenPath";
import { SuggestSomething } from "@/components/contributions/SuggestSomething";

/**
 * **The one "Off the beaten path" section.** Every card is the same size and
 * shape: a 3:2 photograph, a title, when, where. The whole card is the link.
 * Three across from a laptop up; on a phone a row that swipes sideways, never
 * the page. Cards come already chosen (`chooseOffBeaten`): this only draws.
 */
export function OffBeatenPath({
  cards,
  testId = "off-beaten-path",
}: {
  readonly cards: readonly OffBeatenCardModel[];
  readonly testId?: string;
}) {
  return (
    <section
      aria-labelledby="obp-h"
      data-testid={testId}
      className="my-8 w-full min-w-0"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <h2
            id="obp-h"
            className="ghad-display text-2xl leading-tight font-extrabold tracking-[-0.02em] sm:text-3xl"
          >
            Off the beaten path
          </h2>
          <p className="mt-1 max-w-xl text-[15px] text-black/65">
            Local things worth a trip, with the dates to prove it.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SuggestSomething
            experience="gohaveaday"
            label="Know something we're missing?"
            moreHref="/local/share"
            testId="share-something"
            className="bg-[var(--gh-sun,#ffd166)] text-[var(--gh-ink,#111)] shadow-sm ring-0"
          />
          <Link
            href="/off-the-beaten-path"
            data-testid="obp-see-all"
            className="text-sm font-bold underline underline-offset-4"
          >
            See all
          </Link>
        </div>
      </div>
      {cards.length > 0 && (
        <ul className="flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:[&>li:nth-child(n+4)]:hidden">
          {cards.map((c) => (
            <li
              key={c.key}
              className="w-[78%] max-w-[22rem] shrink-0 snap-start md:w-auto md:max-w-none"
            >
              <OffBeatenTile card={c} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function OffBeatenTile({ card: c }: { readonly card: OffBeatenCardModel }) {
  return (
    <Link
      href={c.href}
      data-testid="obp-card"
      // `relative` holds the card's `sr-only` labels (absolutely positioned)
      // inside the card. Without it they escape the swipe row's clip and a
      // phone page scrolls sideways by the row's hidden width (M1976).
      className="group relative flex h-full min-h-[22rem] min-w-0 flex-col overflow-hidden rounded-2xl bg-white text-[#111] shadow-sm ring-1 ring-black/10"
    >
      <div className="relative aspect-[3/2] w-full shrink-0 overflow-hidden bg-black/[0.06]">
        {/* eslint-disable-next-line @next/next/no-img-element -- own or Atlas-hosted photographs */}
        <img
          src={c.image.src}
          alt={c.image.alt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <span className="absolute top-3 left-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold tracking-[0.12em] text-white uppercase backdrop-blur">
          {c.label}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-4">
        <h3 className="ghad-display line-clamp-2 text-lg leading-tight font-extrabold tracking-[-0.02em]">
          {c.title}
        </h3>
        {c.blurb && (
          <p className="line-clamp-2 text-sm leading-snug text-black/65">
            {c.blurb}
          </p>
        )}
        <dl className="mt-auto flex flex-col gap-1 pt-2 text-sm">
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <dt className="sr-only">When</dt>
            <dd className="line-clamp-2 font-semibold">{c.when}</dd>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <dt className="sr-only">Where</dt>
            <dd className="line-clamp-2 text-black/70">{c.where}</dd>
          </div>
        </dl>
        {c.credit && <p className="text-[11px] text-black/45">{c.credit}</p>}
      </div>
    </Link>
  );
}
