import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  composeMarket,
  marketById,
  marketIsLive,
  type MarketPage,
} from "@/domain/markets/markets";
import { townPool } from "@/lib/towns/pool";
import { SITE, siteUrl } from "@/lib/seo/site";
import { MarketEventList } from "../_card";
import { guidesFor } from "@/domain/markets/guides";

/**
 * **`/markets/denver`, `/markets/utah`: what is on, from Atlas, and what is not
 * yet.** Composed per request window from Discovery's own cached corpus read
 * (`townPool`), so a market costs no extra Atlas work when Discovery is warm.
 * A market Atlas holds too little of is a 404, and the capabilities Atlas
 * cannot yet support are listed as not available, with the number behind that.
 */
export const revalidate = 1800;

/** A page of what is next, not the whole calendar: the rest is Discovery's. */
const SOON_SHOWN = 36;
const ONGOING_SHOWN = 12;

type Props = { params: Promise<{ market: string }> };

async function pageFor(id: string): Promise<MarketPage | null> {
  const market = marketById(id);
  if (!market) return null;
  const pool = await townPool().catch(() => []);
  return composeMarket(pool, market, new Date());
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market } = await params;
  const page = await pageFor(market);
  if (!page || !marketIsLive(page))
    return { title: "Not found", robots: { index: false } };
  const url = siteUrl(`/markets/${page.market.id}`);
  const title = `What's on in ${page.market.name} — ${SITE.name}`;
  const description =
    page.editorial?.lead ??
    `Dated events in ${page.market.place}, read from Atlas.`;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: page.indexable
      ? { index: true, follow: true }
      : { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      title,
      description,
      url,
    },
  };
}

export default async function MarketPageRoute({ params }: Props) {
  const { market } = await params;
  const page = await pageFor(market);
  if (!page || !marketIsLive(page)) notFound();
  const { coverage } = page;
  const notYet = page.capabilities.filter((c) => !c.live);
  const weekendLabel =
    page.weekendDays.length > 1 ? "this weekend" : "today's weekend day";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `What's on in ${page.market.name}`,
    itemListElement: [...page.weekend, ...page.soon]
      .slice(0, 30)
      .map((e, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: e.title,
        url: siteUrl(e.href),
      })),
  };

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      {page.indexable && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <p className="text-[11px] font-bold tracking-[0.16em] text-black/60 uppercase">
        {page.market.region} · {coverage.upcoming} dated events from Atlas · new
        market
      </p>
      <h1 className="ghad-display mt-2 text-4xl leading-tight font-extrabold tracking-[-0.03em] sm:text-6xl">
        What&apos;s on in {page.market.name}
      </h1>
      {page.editorial && (
        <p className="mt-3 max-w-2xl text-lg text-black/70">
          {page.editorial.lead}
        </p>
      )}

      {guidesFor(page.market.id).length > 0 && (
        <p className="mt-6">
          <Link
            href={`/markets/${page.market.id}/guides`}
            className="inline-flex min-h-11 items-center rounded-full bg-black px-5 text-sm font-bold text-white"
          >
            {guidesFor(page.market.id).length} guides and day itineraries for{" "}
            {page.market.name}
          </Link>
          {page.market.id === "denver" && (
            <Link
              href="/markets/denver/near/park-meadows"
              className="ml-2 inline-flex min-h-11 items-center rounded-full border border-black px-5 text-sm font-bold"
            >
              Near Park Meadows
            </Link>
          )}
        </p>
      )}

      <section className="mt-10" aria-label="Today">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em]">Today</h2>
        <MarketEventList
          events={page.tonight}
          empty="Atlas lists nothing for today here. That is Atlas's list, not a promise that nothing is on."
        />
      </section>

      <section className="mt-10" aria-label="This weekend">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em]">
          {weekendLabel[0]!.toUpperCase() + weekendLabel.slice(1)}
        </h2>
        <MarketEventList
          events={page.weekend}
          empty="Atlas lists nothing for the weekend yet."
        />
      </section>

      <section className="mt-10" aria-label="Coming up">
        <h2 className="text-2xl font-extrabold tracking-[-0.02em]">
          In the next 30 days
        </h2>
        <MarketEventList
          events={page.soon.slice(0, SOON_SHOWN)}
          empty="Nothing further dated in the next 30 days."
        />
      </section>

      {page.ongoing.length > 0 && (
        <section className="mt-10" aria-label="Ongoing">
          <h2 className="text-2xl font-extrabold tracking-[-0.02em]">
            Running now
          </h2>
          <p className="mt-1 text-sm text-black/60">
            Exhibitions and seasons that span days, so not
            &ldquo;tonight&rdquo;.
          </p>
          <MarketEventList
            events={page.ongoing.slice(0, ONGOING_SHOWN)}
            empty=""
          />
        </section>
      )}

      <section
        className="mt-14 rounded-2xl border border-black/10 p-5"
        aria-label="What Go Have a Day does here yet"
      >
        <h2 className="text-xl font-extrabold">
          What Go Have a Day does in {page.market.name} today
        </h2>
        <p className="mt-1 text-sm text-black/60">
          We are new here. These are measured from what Atlas holds, not
          promised.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {page.capabilities.map((c) => (
            <li key={c.id} className="text-sm">
              <span
                className={
                  c.live
                    ? "font-bold text-black"
                    : "font-bold text-black/40 line-through"
                }
              >
                {c.label}
              </span>{" "}
              <span className="text-black/60">
                — {c.live ? "available." : "not yet."} {c.evidence}
              </span>
            </li>
          ))}
        </ul>
        {notYet.length > 0 && (
          <p className="mt-4 text-sm text-black/70">
            Know a place we are missing? Tell us from any page with{" "}
            <strong>+ Suggest something</strong>; a person reads every one
            before it is shown.{" "}
            <Link href="/contribute" className="underline">
              How suggestions work
            </Link>
            .
          </p>
        )}
      </section>

      {page.editorial && (
        <footer className="mt-12 text-xs text-black/50">
          About {page.market.name}:{" "}
          {page.editorial.sources.map((source, i) => (
            <span key={source.url}>
              {i > 0 && " · "}
              <a href={source.url} rel="noopener" className="underline">
                {source.title}
              </a>{" "}
              (read {source.read})
            </span>
          ))}
          . Events and venues: Atlas, from the venues&apos; and tourism
          boards&apos; own listings. Dates are as published; check the organiser
          for times. Days are counted in Mountain time.
        </footer>
      )}
    </main>
  );
}
