import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marketById } from "@/domain/markets/markets";
import { THEME_LABEL, guidePath, stopsOf } from "@/domain/markets/guides";
import {
  ORIGINS,
  closeStops,
  guidesNear,
  kmLabel,
  originBySlug,
} from "@/domain/markets/near";
import { RememberMarket } from "@/components/markets/RememberMarket";
import { SITE, siteUrl } from "@/lib/seo/site";

type Props = { params: Promise<{ market: string; origin: string }> };

export function generateStaticParams() {
  return ORIGINS.map((o) => ({ market: o.market, origin: o.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market, origin } = await params;
  const o = originBySlug(market, origin);
  if (!o) return { title: "Not found", robots: { index: false } };
  const title = `Near ${o.name}: after work, team outings and day trips — ${SITE.name}`;
  const description = `Places and plans close to ${o.address}. Every place is sourced; distances are straight-line.`;
  return {
    title,
    description,
    alternates: { canonical: siteUrl(`/markets/${market}/near/${origin}`) },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      title,
      description,
      url: siteUrl(`/markets/${market}/near/${origin}`),
    },
  };
}

export default async function NearPage({ params }: Props) {
  const { market, origin } = await params;
  const m = marketById(market);
  const o = originBySlug(market, origin);
  if (!m || !o) notFound();
  const close = closeStops(o).filter((n) => n.stop.id !== "park-meadows");
  const guides = guidesNear(o);
  const names = { denver: "Denver", utah: "Utah" };

  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 sm:py-12">
      <RememberMarket market={m.id} names={names} />
      <p className="text-[11px] font-bold tracking-[0.16em] text-black/60 uppercase">
        <Link href={`/markets/${m.id}`}>{m.name}</Link> · near {o.name}
      </p>
      <h1 className="ghad-display mt-2 text-4xl leading-tight font-extrabold tracking-[-0.03em] sm:text-5xl">
        Near {o.name}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-black/70">
        Staying or meeting around {o.address}? Plans for an evening after work,
        a team outing, or a day away. Distances are straight-line from there:
        check the route and the time before you set off.
      </p>

      <h2 className="mt-10 text-2xl font-extrabold tracking-[-0.02em]">
        Plans that start near here
      </h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {guides.map((g) => (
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
        ))}
      </ul>

      <h2 className="mt-12 text-2xl font-extrabold tracking-[-0.02em]">
        Closest places we have sourced
      </h2>
      <ol className="mt-4 divide-y divide-black/10 rounded-2xl border border-black/10">
        {close.map(({ stop, km }) => (
          <li key={stop.id} className="flex items-start gap-3 p-4">
            <span className="w-16 shrink-0 text-sm font-bold tabular-nums">
              {kmLabel(km)}
            </span>
            <span>
              <span className="block font-bold">{stop.name}</span>
              <span className="block text-sm text-black/70">{stop.fact}</span>
              <a
                href={stop.sourceUrl}
                rel="noopener noreferrer"
                className="text-xs text-black/50 underline"
              >
                Source: {stop.sourceTitle}
              </a>
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-12 text-sm text-black/60">
        What is on in Denver this week is on the{" "}
        <Link href={`/markets/${m.id}`} className="underline">
          {m.name} page
        </Link>
        . Restaurants are not here yet: we do not recommend what we have not
        sourced.
      </p>
    </main>
  );
}
