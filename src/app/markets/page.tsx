import type { Metadata } from "next";
import Link from "next/link";
import { MARKETS, composeMarket, marketIsLive } from "@/domain/markets/markets";
import { townPool } from "@/lib/towns/pool";
import { SITE, siteUrl } from "@/lib/seo/site";
import { guidesFor } from "@/domain/markets/guides";
import { RememberMarket } from "@/components/markets/RememberMarket";

/**
 * **`/markets`: where Go Have a Day is outside British Columbia, and only
 * where Atlas holds enough to be useful.** A market with too little is not
 * listed at all: no "coming soon" card for a place with nothing behind it.
 */
export const revalidate = 1800;

export const metadata: Metadata = {
  title: `New cities — ${SITE.name}`,
  description: "What's on in Denver and Utah, from Atlas.",
  alternates: { canonical: siteUrl("/markets") },
};

export default async function MarketsIndex() {
  const pool = await townPool().catch(() => []);
  const now = new Date();
  const live = MARKETS.map((market) => composeMarket(pool, market, now)).filter(
    marketIsLive,
  );
  return (
    <main className="mx-auto max-w-[900px] px-4 py-8 sm:px-6 sm:py-12">
      <RememberMarket
        names={Object.fromEntries(MARKETS.map((m) => [m.id, m.name]))}
      />
      <h1 className="ghad-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
        Go Have a Day, beyond BC
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-black/70">
        We are new in these places. Each page says what Atlas knows there, and
        what it does not yet.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2" aria-label="Guides">
        {MARKETS.map((market) => (
          <li key={market.id}>
            <Link
              href={`/markets/${market.id}/guides`}
              className="block rounded-2xl bg-black p-5 text-white"
            >
              <p className="text-xs font-semibold tracking-wide uppercase opacity-70">
                {market.region}
              </p>
              <h2 className="mt-1 text-2xl font-extrabold">
                {market.name} guides
              </h2>
              <p className="mt-2 text-sm opacity-80">
                {guidesFor(market.id).length} guides and day itineraries: date
                night, family, ski, road trips, game days.
              </p>
            </Link>
          </li>
        ))}
      </ul>
      {live.length === 0 ? (
        <p className="mt-8 text-black/60">
          Nothing outside British Columbia is ready to show right now.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {live.map((page) => (
            <li key={page.market.id}>
              <Link
                href={`/markets/${page.market.id}`}
                className="block rounded-2xl border border-black/10 p-5"
              >
                <p className="text-xs font-semibold tracking-wide text-black/50 uppercase">
                  {page.market.region}
                </p>
                <h2 className="mt-1 text-2xl font-extrabold">
                  {page.market.name}
                </h2>
                <p className="mt-2 text-sm text-black/70">
                  {page.coverage.upcoming} dated events across{" "}
                  {page.coverage.venues} venues. {page.weekend.length} this
                  weekend.
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
