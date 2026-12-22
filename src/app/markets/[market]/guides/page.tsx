import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MARKETS, marketById } from "@/domain/markets/markets";
import {
  THEME_LABEL,
  guideIsIndexable,
  guidePath,
  guidesFor,
  stopsOf,
} from "@/domain/markets/guides";
import { RememberMarket } from "@/components/markets/RememberMarket";
import { SITE, siteUrl } from "@/lib/seo/site";

/** Guides are written content with sourced facts: no Atlas read. */
/**
 * Not `force-static`: the root layout's GlobalHeader reads the session, and a
 * forced-static prerender builds a Supabase client at build time, which fails
 * wherever the build has no Supabase env (the release runner). The content is
 * still written and Atlas-free; only the header is per-request.
 */

type Props = { params: Promise<{ market: string }> };

export function generateStaticParams() {
  return MARKETS.map((m) => ({ market: m.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market } = await params;
  const m = marketById(market);
  if (!m) return { title: "Not found", robots: { index: false } };
  const title = `${m.name} guides and day itineraries — ${SITE.name}`;
  const description = `Date nights, family days, ski days, road trips and game days in ${m.place}. Every place is sourced; none is invented.`;
  return {
    title,
    description,
    alternates: { canonical: siteUrl(`/markets/${m.id}/guides`) },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      title,
      description,
      url: siteUrl(`/markets/${m.id}/guides`),
    },
  };
}

export default async function GuidesIndex({ params }: Props) {
  const { market } = await params;
  const m = marketById(market);
  if (!m) notFound();
  const all = guidesFor(m.id).filter(guideIsIndexable);
  const itineraries = all.filter((g) => g.type === "itinerary");
  const guides = all.filter((g) => g.type === "guide");
  const names = Object.fromEntries(MARKETS.map((x) => [x.id, x.name]));

  const card = (g: (typeof all)[number]) => (
    <li key={g.slug}>
      <Link
        href={guidePath(g)}
        className="block h-full rounded-2xl border border-black/10 p-5 hover:border-black"
      >
        <p className="text-xs font-semibold tracking-wide text-black/50 uppercase">
          {THEME_LABEL[g.theme]} · {stopsOf(g).length} stops
        </p>
        <h3 className="mt-1 text-lg font-extrabold">{g.title}</h3>
        <p className="mt-2 text-sm text-black/70">{g.lead}</p>
      </Link>
    </li>
  );

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 sm:py-12">
      <RememberMarket market={m.id} names={names} />
      <p className="text-[11px] font-bold tracking-[0.16em] text-black/60 uppercase">
        <Link href={`/markets/${m.id}`}>{m.name}</Link> · guides
      </p>
      <h1 className="ghad-display mt-2 text-4xl leading-tight font-extrabold tracking-[-0.03em] sm:text-5xl">
        {m.name}: where to go and how to spend a day
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-black/70">
        Plans for {m.place}: a night out, a day with the kids, a ski day, a
        drive. Every place is read from a page we name; none is made up. Hours,
        prices and conditions change, so we send you to the place for those.
      </p>

      <h2 className="mt-10 text-2xl font-extrabold tracking-[-0.02em]">
        Day itineraries
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {itineraries.map(card)}
      </ul>

      <h2 className="mt-12 text-2xl font-extrabold tracking-[-0.02em]">
        Guides
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">{guides.map(card)}</ul>

      <p className="mt-12 text-sm text-black/60">
        An independent guide from Go Have a Day. Not affiliated with, or
        endorsed by, any place listed. Know somewhere we are missing? Use{" "}
        <strong>+ Suggest something</strong> on any page.
      </p>
    </main>
  );
}
