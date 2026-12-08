import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  composeTownPage,
  nearbyTowns,
  townForPage,
  townHref,
  shortTownName,
  type TownPage,
} from "@/domain/towns/townPage";
import type { Experience } from "@/domain/experience/types";
import { ACTIVE_SEASON } from "@/lib/seasons";
import { townPool } from "@/lib/towns/pool";
import { SITE, siteUrl } from "@/lib/seo/site";

/**
 * **`/places/in/vernon`: things to do in a town, from Atlas.** One page for
 * every town (`composeTownPage`), revalidated with the sitemap. It leads
 * into Discovery for that town, where a day is actually shaped; the list is
 * the evidence that there is a day here worth having.
 */
export const revalidate = 21600;

type Props = { params: Promise<{ town: string }> };

async function pageFor(
  id: string,
): Promise<{ page: TownPage; pool: Experience[] } | null> {
  const town = townForPage(id);
  if (!town) return null;
  const pool = await townPool().catch(() => []);
  return { page: composeTownPage(town, pool), pool };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { town } = await params;
  const found = await pageFor(town);
  if (!found) return { title: "Not found", robots: { index: false } };
  const { page } = found;
  const url = siteUrl(`/places/in/${page.town.id}`);
  const title = `Things to do in ${page.shortName}, BC — ${SITE.name}`;
  const description =
    page.editorial?.lead ??
    `Places and local businesses in ${page.shortName}, with a page each, and a day to plan from them.`;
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
      title: `Things to do in ${page.shortName}`,
      description,
      url,
    },
  };
}

export default async function TownPlacesPage({ params }: Props) {
  const { town } = await params;
  const found = await pageFor(town);
  if (!found || found.page.count === 0) notFound();
  const { page, pool } = found;
  // Only towns whose page has something on it, or that have a page of their
  // own elsewhere: a link to an empty town is a link to a 404.
  const nearby = nearbyTowns(page.town).filter((other) => {
    const own = townForPage(other.id);
    return !own || composeTownPage(own, pool).count > 0;
  });
  const seasonal =
    ACTIVE_SEASON === "christmas" && page.town.area === "Okanagan";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Things to do in ${page.shortName}`,
    itemListElement: page.shelves
      .flatMap((shelf) => shelf.subjects)
      .filter((s) => s.kind === "Place")
      .map((s, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: s.name,
        url: siteUrl(s.href),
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
        {page.town.area} · {page.count} things with a page of their own
      </p>
      <h1 className="ghad-display mt-2 text-4xl leading-tight font-extrabold tracking-[-0.03em] sm:text-6xl">
        Things to do in {page.shortName}
      </h1>
      {page.editorial && (
        <p className="mt-3 max-w-2xl text-lg text-black/70">
          {page.editorial.lead}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={`/discovery?at=${page.town.id}`}
          className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white"
        >
          Plan a day from {page.shortName}
        </Link>
        {seasonal && (
          <Link
            href={`/christmas?at=${page.town.id}`}
            className="rounded-full bg-black/5 px-4 py-2 text-sm font-semibold"
          >
            Christmas around {page.shortName}
          </Link>
        )}
      </div>

      {page.shelves.map((shelf) => (
        <section key={shelf.key} className="mt-10" aria-label={shelf.heading}>
          <h2 className="text-2xl font-extrabold tracking-[-0.02em]">
            {shelf.heading}
          </h2>
          {shelf.note && (
            <p className="mt-1 text-sm text-black/60">{shelf.note}</p>
          )}
          <ul className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shelf.subjects.map((subject) => (
              <li
                key={subject.id}
                className="overflow-hidden rounded-2xl border border-black/10"
              >
                <Link href={subject.href} className="block h-full">
                  {subject.picture && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={subject.picture.src}
                      alt={subject.picture.alt}
                      loading="lazy"
                      className="h-40 w-full object-cover"
                    />
                  )}
                  <div className="p-4">
                    <h3 className="text-lg font-bold">{subject.name}</h3>
                    {subject.subtype && (
                      <p className="text-xs font-semibold tracking-wide text-black/50 uppercase">
                        {subject.subtype}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-black/70">
                      {subject.description}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {nearby.length > 0 && (
        <nav className="mt-12" aria-label="Nearby towns">
          <h2 className="text-xl font-extrabold">Nearby</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {nearby.map((other) => (
              <li key={other.id}>
                <Link
                  href={townHref(other)}
                  className="rounded-full bg-black/5 px-3 py-1.5 text-sm font-semibold"
                >
                  {shortTownName(other)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {page.editorial && (
        <footer className="mt-12 text-xs text-black/50">
          About {page.shortName}:{" "}
          {page.editorial.sources.map((source, i) => (
            <span key={source.url}>
              {i > 0 && " · "}
              <a href={source.url} rel="noopener" className="underline">
                {source.title}
              </a>{" "}
              (read {source.read})
            </span>
          ))}
          . Places and descriptions: Atlas.
        </footer>
      )}
    </main>
  );
}
