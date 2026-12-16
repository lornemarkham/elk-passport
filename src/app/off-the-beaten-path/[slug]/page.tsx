import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone } from "lucide-react";
import {
  mediaUrl,
  offBeatenBySlug,
  pagePath,
  publishedMedia,
  publishedRecommendation,
  upcomingCourses,
} from "@/domain/featured/offbeaten";
import { RidgeArt, fmtDay } from "@/components/featured/OffBeatenCard";
import { BeenThereDoneThat } from "@/components/featured/BeenThereDoneThat";
import { OffBeatenActions } from "@/components/featured/OffBeatenActions";
import { readStories } from "@/lib/featured/stories";
import { publishedStories } from "@/domain/featured/offbeaten/stories";
import { localDay } from "@/domain/experience/eventTime";

type Props = { params: Promise<{ slug: string }> };
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const f = offBeatenBySlug((await params).slug);
  if (!f) return {};
  const ph = publishedMedia(f).photos;
  const photo = ph.find((p) => p.role === "hero") ?? ph[0];
  return {
    title: `${f.name} — avalanche training at SilverStar — Go Have a Day`,
    description: `Meet ${f.person.name}. ${f.tagline}`,
    alternates: { canonical: pagePath(f) },
    openGraph: {
      title: `${f.name} — meet ${f.person.name}`,
      description: f.tagline,
      ...(photo
        ? { images: [{ url: mediaUrl(f, photo.large ?? photo.file) }] }
        : {}),
    },
  };
}

const h2 =
  "ghad-display text-2xl font-extrabold tracking-[-0.02em] sm:text-3xl";

export default async function FeaturedPage({ params }: Props) {
  const f = offBeatenBySlug((await params).slug);
  if (!f) notFound();
  const today = localDay(new Date());
  const { videos, photos } = publishedMedia(f);
  const rec = publishedRecommendation(f);
  const upcoming = upcomingCourses(f, today);
  const first = f.person.name.split(" ")[0];
  // A store that is not ready shows the page without stories, never a 500.
  const stories = await readStories(f.slug)
    .then((r) => publishedStories(r.doc))
    .catch(() => []);
  const heroPhoto = photos.find((p) => p.role === "hero") ?? photos[0];
  const portrait = photos.find((p) => p.role === "person");
  const gallery = photos.filter((p) => p !== portrait);

  return (
    <main className="bg-white pb-16" data-testid="otbp-page">
      <section className="relative isolate overflow-hidden bg-[#0b1d33] text-white">
        {heroPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={mediaUrl(f, heroPhoto.large ?? heroPhoto.file)}
            alt={heroPhoto.alt}
            className="absolute inset-0 -z-10 h-full w-full object-cover opacity-80"
          />
        ) : (
          <RidgeArt className="absolute inset-0 -z-10 h-full w-full" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0b1d33] via-[#0b1d33]/45 to-[#0b1d33]/10" />
        <div className="mx-auto flex min-h-[62dvh] max-w-[1100px] flex-col justify-end gap-4 px-5 pt-24 pb-10 sm:pb-14">
          <p className="text-[11px] font-bold tracking-[0.16em] uppercase opacity-80">
            Off the beaten path · {f.place}
          </p>
          <h1 className="ghad-display text-5xl leading-[0.95] font-black tracking-tight sm:text-7xl">
            Learn the mountain
            <br />
            with {first}.
          </h1>
          <p className="max-w-xl text-lg opacity-90">
            {f.name} teaches avalanche skills and guides the backcountry in the
            BC Interior — including at SilverStar.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="#courses"
              className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-bold text-[#0b1d33]"
            >
              See upcoming courses
            </a>
            <a
              href="#meet"
              className="inline-flex min-h-12 items-center rounded-full px-6 font-semibold text-white ring-1 ring-white/50"
            >
              Meet {first}
            </a>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1100px] space-y-14 px-5 pt-8">
        <OffBeatenActions
          slug={f.slug}
          name={f.name}
          path={pagePath(f)}
          line={f.tagline}
        />

        <section
          aria-labelledby="meet"
          data-testid="otbp-meet"
          className="grid items-center gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10"
        >
          {portrait && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mediaUrl(f, portrait.large ?? portrait.file)}
              alt={portrait.alt}
              width={portrait.width}
              height={portrait.height}
              className="aspect-[4/3] w-full rounded-2xl object-cover object-[55%_30%] shadow-sm ring-1 ring-black/10 md:aspect-[4/5]"
            />
          )}
          <div>
            <p className="text-[11px] font-bold tracking-[0.16em] text-black/60 uppercase">
              {f.person.role}
            </p>
            <h2 id="meet" className={`${h2} mt-1`}>
              Meet {f.person.name}
            </h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed">
              {f.person.bio.value}
            </p>
            <p className="mt-3 text-xs text-black/50">
              From{" "}
              <a className="underline" href={f.person.bio.source}>
                avaware.ca
              </a>
              , read {f.person.bio.checked}. Photos from avaware.ca.
            </p>
          </div>
        </section>

        {rec && (
          <section aria-labelledby="rec" data-testid="otbp-recommendation">
            <h2 id="rec" className={h2}>
              Our founder&apos;s recommendation
            </h2>
            <blockquote className="mt-3 max-w-2xl border-l-4 border-[#f2b88a] pl-4 text-xl leading-relaxed">
              “{rec.text}”
              <footer className="mt-2 text-sm font-semibold text-black/60">
                — {rec.by}
              </footer>
            </blockquote>
          </section>
        )}

        <BeenThereDoneThat
          slug={f.slug}
          name={f.name}
          path={pagePath(f)}
          initial={stories}
        />

        {videos.length > 0 && (
          <section aria-labelledby="vids" data-testid="otbp-videos">
            <h2 id="vids" className={h2}>
              On the mountain
            </h2>
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {videos.map((v) => (
                <li key={v.id}>
                  <video
                    controls
                    playsInline
                    preload="none"
                    poster={mediaUrl(f, v.thumb)}
                    className="aspect-video w-full rounded-xl bg-black"
                    aria-label={v.alt}
                    width={v.width}
                    height={v.height}
                  >
                    <source src={mediaUrl(f, v.file)} type="video/mp4" />
                  </video>
                  {v.caption && (
                    <p className="mt-1 text-sm text-black/70">{v.caption}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {gallery.length > 0 && (
          <section aria-labelledby="pics" data-testid="otbp-photos">
            <h2 id="pics" className={h2}>
              On the snow
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {gallery.map((p) => (
                <li key={p.id}>
                  <a href={mediaUrl(f, p.large ?? p.file)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mediaUrl(f, p.thumb)}
                      alt={p.alt}
                      loading="lazy"
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                  </a>
                  {p.caption && (
                    <p className="mt-1 text-sm text-black/70">{p.caption}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="courses" data-testid="otbp-courses">
          <h2 id="courses" className={h2}>
            Upcoming courses
          </h2>
          {upcoming.length ? (
            <ul className="mt-4 divide-y divide-black/10 rounded-xl ring-1 ring-black/10">
              {upcoming.map((c) => {
                const d = new Date(`${c.start}T12:00:00Z`);
                return (
                  <li
                    key={c.id}
                    className="flex flex-wrap items-center gap-4 p-4"
                  >
                    <div
                      aria-hidden
                      className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-[#0b1d33] text-white"
                    >
                      <span className="text-[10px] font-bold tracking-wider uppercase">
                        {d.toLocaleDateString("en-CA", {
                          month: "short",
                          timeZone: "UTC",
                        })}
                      </span>
                      <span className="text-xl leading-none font-black">
                        {d.getUTCDate()}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1 basis-[10rem]">
                      <p className="font-bold">{c.title}</p>
                      <p className="text-sm text-black/70">
                        {fmtDay(c.start)} · {c.where}
                      </p>
                    </div>
                    <a
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#111] px-5 font-bold text-white sm:w-auto"
                      href={f.courses.source}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Book on Avaware
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3">
              No dates are listed right now.{" "}
              <a className="underline" href={f.courses.source}>
                Check Avaware&apos;s calendar
              </a>
              .
            </p>
          )}
          <p className="mt-2 text-xs text-black/50">
            Read from Avaware&apos;s calendar on {f.courses.checked}.{" "}
            {f.yearNote} Dates change: Avaware&apos;s calendar is the one to
            trust.
          </p>
        </section>

        <section aria-labelledby="offers">
          <h2 id="offers" className={h2}>
            What they run
          </h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {f.offers.map((o) => (
              <li
                key={o.label}
                className="rounded-2xl bg-black/[0.03] p-5 ring-1 ring-black/10"
              >
                <p className="font-bold">{o.label}</p>
                <p className="mt-2 text-xl leading-snug font-extrabold">
                  {o.price.value}
                </p>
                <p className="mt-1 text-sm text-black/70">{o.line}</p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-black/50">
            Prices as printed on avaware.ca, read {f.offers[0]!.price.checked}.
          </p>
        </section>

        <section aria-labelledby="expect" data-testid="otbp-expect">
          <h2 id="expect" className={h2}>
            What to expect
          </h2>
          <p className="mt-3 max-w-2xl">
            AST 1 is a two-day course. Avaware says you will work on:
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {f.learn.map((l) => (
              <li
                key={l}
                className="rounded-full bg-black/5 px-3 py-1.5 text-sm font-semibold"
              >
                {l}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="prereq" data-testid="otbp-prereq">
          <h2 id="prereq" className={h2}>
            Equipment and prerequisites
          </h2>
          <ul className="mt-3 max-w-2xl list-disc space-y-2 pl-5">
            {f.unpublished.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
          <p className="mt-4 max-w-2xl text-sm text-black/70">
            Before any day in the backcountry, read the official forecast at{" "}
            <a className="underline" href="https://www.avalanche.ca/">
              Avalanche Canada
            </a>
            . Nothing on this page replaces it or a qualified instructor.
          </p>
        </section>

        <section aria-labelledby="book" data-testid="otbp-booking">
          <h2 id="book" className={h2}>
            How booking works
          </h2>
          <ol className="mt-3 max-w-2xl list-decimal space-y-2 pl-5">
            {f.steps.value.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <ul className="mt-4 flex flex-wrap gap-2">
            {f.bookingLinks.map((l) => (
              <li key={l.url + l.label}>
                <a
                  className="inline-flex min-h-11 items-center rounded-full px-4 font-semibold ring-1 ring-black/20"
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex flex-wrap gap-4 text-sm">
            <a
              className="inline-flex items-center gap-1 underline"
              href={`mailto:${f.contact.email.value}`}
            >
              <Mail className="h-4 w-4" aria-hidden />
              {f.contact.email.value}
            </a>
            <a
              className="inline-flex items-center gap-1 underline"
              href={`tel:${f.contact.phone.value.replace(/\D/g, "")}`}
            >
              <Phone className="h-4 w-4" aria-hidden />
              {f.contact.phone.value}
            </a>
          </p>
        </section>

        <p className="text-sm text-black/60">
          Our pick, written by Go Have a Day; the facts come from avaware.ca.{" "}
          <Link className="underline" href="/snow/silverstar">
            SilverStar
          </Link>{" "}
          ·{" "}
          <Link className="underline" href="/off-the-beaten-path">
            More off the beaten path
          </Link>
        </p>
      </div>
    </main>
  );
}
