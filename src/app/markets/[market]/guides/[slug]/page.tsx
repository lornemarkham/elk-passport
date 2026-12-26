import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MARKETS, marketById } from "@/domain/markets/markets";
import {
  ALL_GUIDES,
  THEME_LABEL,
  guideBySlug,
  guideIsIndexable,
  guidePath,
  guidesFor,
  stopsOf,
} from "@/domain/markets/guides";
import { RememberMarket } from "@/components/markets/RememberMarket";
import { ShareBar } from "@/components/markets/ShareBar";
import { SITE, siteUrl } from "@/lib/seo/site";

/**
 * Not `force-static`: the root layout's GlobalHeader reads the session, and a
 * forced-static prerender builds a Supabase client at build time, which fails
 * wherever the build has no Supabase env (the release runner). The content is
 * still written and Atlas-free; only the header is per-request.
 */

type Props = { params: Promise<{ market: string; slug: string }> };

export function generateStaticParams() {
  return ALL_GUIDES.map((g) => ({ market: g.market, slug: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { market, slug } = await params;
  const g = guideBySlug(market, slug);
  if (!g) return { title: "Not found", robots: { index: false } };
  const url = siteUrl(guidePath(g));
  return {
    title: `${g.title} — ${SITE.name}`,
    description: g.lead,
    alternates: { canonical: url },
    robots: guideIsIndexable(g)
      ? { index: true, follow: true }
      : { index: false, follow: true },
    // Text only: no photograph, whose licence we do not hold.
    openGraph: {
      type: "article",
      siteName: SITE.name,
      title: g.title,
      description: g.lead,
      url,
    },
    twitter: { card: "summary", title: g.title, description: g.lead },
  };
}

export default async function GuidePage({ params }: Props) {
  const { market, slug } = await params;
  const g = guideBySlug(market, slug);
  const m = marketById(market);
  if (!g || !m) notFound();
  const steps = stopsOf(g);
  const names = Object.fromEntries(MARKETS.map((x) => [x.id, x.name]));
  const related = guidesFor(m.id)
    .filter((o) => o.slug !== g.slug && o.theme === g.theme)
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": g.type === "itinerary" ? "TouristTrip" : "ItemList",
    name: g.title,
    description: g.lead,
    url: siteUrl(guidePath(g)),
    ...(g.type === "itinerary"
      ? {
          itinerary: {
            "@type": "ItemList",
            itemListElement: steps.map(({ stop }, i) => ({
              "@type": "ListItem",
              position: i + 1,
              name: stop.name,
            })),
          },
        }
      : {
          itemListElement: steps.map(({ stop }, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: stop.name,
          })),
        }),
  };

  return (
    <main className="mx-auto max-w-[760px] px-4 py-8 sm:px-6 sm:py-12">
      {guideIsIndexable(g) && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <RememberMarket market={m.id} names={names} />
      <p className="text-[11px] font-bold tracking-[0.16em] text-black/60 uppercase">
        <Link href={`/markets/${m.id}/guides`}>{m.name} guides</Link> ·{" "}
        {THEME_LABEL[g.theme]} ·{" "}
        {g.type === "itinerary" ? "day itinerary" : "guide"}
      </p>
      <h1 className="ghad-display mt-2 text-3xl leading-tight font-extrabold tracking-[-0.03em] sm:text-5xl">
        {g.title}
      </h1>
      <p className="mt-3 text-lg text-black/70">{g.lead}</p>
      <ShareBar path={guidePath(g)} title={g.title} origin={SITE.origin} />

      <ol className="mt-10 space-y-8">
        {steps.map(({ step, stop }, i) => (
          <li key={stop.id} className="border-l-2 border-black/10 pl-5">
            <p className="text-xs font-bold tracking-wide text-black/50 uppercase">
              {step.part ?? `Stop ${i + 1}`} · {stop.area}
            </p>
            <h2 className="mt-1 text-xl font-extrabold">{stop.name}</h2>
            <p className="mt-1 text-black/80">{stop.fact}</p>
            {step.note && (
              <p className="mt-1 text-sm text-black/70">{step.note}</p>
            )}
            <p className="mt-2 text-xs text-black/50">
              Source:{" "}
              <a href={stop.sourceUrl} rel="noopener" className="underline">
                {stop.sourceTitle}
              </a>{" "}
              (read {stop.read})
              {stop.lat != null && stop.lng != null && (
                <>
                  {" · "}
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${stop.lat}&mlon=${stop.lng}#map=16/${stop.lat}/${stop.lng}`}
                    rel="noopener"
                    className="underline"
                  >
                    Map
                  </a>
                </>
              )}
            </p>
          </li>
        ))}
      </ol>

      <section className="mt-12 rounded-2xl border border-black/10 p-5 text-sm text-black/70">
        <p>
          <strong>Before you go:</strong> opening hours, prices, tickets,
          conditions and road closures change, and we do not print them, because
          a page read once cannot vouch for today. Check each place first. This
          is an idea for a day, not a booking. Last checked {g.checked}. An
          independent guide; not affiliated with or endorsed by any place
          listed.
        </p>
        <p className="mt-3">
          Want more than ideas? See{" "}
          <Link href={`/markets/${m.id}`} className="underline">
            what&apos;s on in {m.name}
          </Link>
          , or{" "}
          <Link href="/discovery" className="underline">
            start a day in Go Have a Day
          </Link>
          .
        </p>
      </section>

      {related.length > 0 && (
        <section className="mt-10" aria-label="More like this">
          <h2 className="text-lg font-extrabold">More like this</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {related.map((o) => (
              <li key={o.slug}>
                <Link href={guidePath(o)} className="underline">
                  {o.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
