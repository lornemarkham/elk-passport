import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { SnowPage, Card } from "@/components/snow/kit";
import { PHOTOS } from "@/components/silverstar/photos";
import { Credit } from "@/components/silverstar/front/parts";
import { DESTINATIONS } from "@/domain/mountain/destinations";
import { MyDays } from "@/components/snow/MyDays";
import { SnowMomentLead } from "@/components/snow/SnowMomentLead";
import { OffBeatenSection } from "@/components/featured/OffBeatenCard";
import { offBeatenIn } from "@/domain/featured/offbeaten";
import { localDay } from "@/domain/experience/eventTime";
import { SuggestSomething } from "@/components/contributions/SuggestSomething";

export const metadata: Metadata = {
  title: "Go Have A Snow Day — Passport",
  description:
    "Plan a day on the mountain with your crew: pick the hill, get hyped, take on safe challenges, keep the memories, go again.",
};

const JOURNEY = [
  ["Discover", "Find the mountain that fits your crew."],
  ["Save", "Keep the ones you want."],
  ["Plan", "Date, ride, lunch, après — voted, not argued."],
  ["Share", "Send the plan to the crew."],
  ["Ride", "Meet up, play safe challenges, find each other."],
  ["Remember", "A recap worth sending."],
  ["Go again", "Next one starts from this one."],
] as const;

/**
 * **Snow Day: the mountain gateway** (M1965, Operation First Chair). Warm
 * white and real mountain photographs: choose a mountain (each opens the
 * shared mountain template), plan a personal or crew snow day, find Sesh
 * Wars. Nothing about a single mountain is asked or shown before one is
 * chosen. Static: nothing here needs an account.
 */
export default function SnowHome() {
  const hero = PHOTOS.bigWhiteGemLake;
  return (
    <>
      <SnowPage tone="light">
        <main>
          <section className="relative isolate flex min-h-[64svh] flex-col justify-end overflow-hidden">
            <Image
              src={hero.image}
              alt={hero.alt}
              fill
              priority
              sizes="100vw"
              className="-z-10 object-cover"
              style={{ objectPosition: hero.focus }}
            />
            <span
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/30 to-black/10"
            />
            <div className="mx-auto w-full max-w-[1280px] space-y-5 px-5 pt-24 pb-10 lg:px-8">
              <p className="text-sm font-bold tracking-[0.2em] text-white uppercase">
                Snow Day · Skiing · Snowboarding · Winter
              </p>
              <h1 className="max-w-3xl text-5xl leading-[0.95] font-black tracking-tight text-white sm:text-7xl">
                The mountain&apos;s calling.{" "}
                <span className="text-[#ff8a4d]">Bring everyone.</span>
              </h1>
              <p className="max-w-xl text-lg text-white/90">
                Pick a mountain, see what it&apos;s doing today, and plan a day
                for you or the whole crew.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#mountains"
                  className="inline-flex min-h-12 items-center rounded-full bg-[#e2572b] px-7 font-black text-white uppercase shadow-lg"
                >
                  Choose a mountain
                </a>
                <Link
                  href="/snow/new"
                  className="inline-flex min-h-12 items-center rounded-full bg-white px-6 font-bold text-[#1b1712]"
                >
                  Plan a snow day
                </Link>
                <Link
                  href="/snow/sesh-wars"
                  className="inline-flex min-h-12 items-center rounded-full border border-white/70 px-6 font-bold text-white backdrop-blur hover:bg-white/15"
                >
                  ⚔️ Sesh Wars
                </Link>
              </div>
              <Credit id="bigWhiteGemLake" />
            </div>
          </section>

          <div className="mx-auto max-w-[1280px] space-y-14 px-5 pt-12 pb-24 lg:px-8">
            <section aria-labelledby="mountains" className="scroll-mt-16">
              <p className="text-xs font-black tracking-[0.22em] text-[#e2572b] uppercase">
                Discover mountains
              </p>
              <h2
                id="mountains"
                className="mt-1 text-3xl font-black tracking-tight sm:text-4xl"
              >
                Where are you riding?
              </h2>
              <p className="mt-2 max-w-2xl text-[#1b1712]/70">
                Each mountain opens on its snow today, what&apos;s on, things to
                do, where to eat and a day to plan — the same way every time.
              </p>
              <ul
                className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
                data-testid="mountain-cards"
              >
                {DESTINATIONS.map((d) => {
                  const p = PHOTOS[d.hero];
                  return (
                    <li key={d.id}>
                      <Link
                        href={d.path}
                        className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/[0.07] transition hover:-translate-y-0.5 hover:shadow-lg"
                        data-testid={`mountain-${d.id}`}
                      >
                        <span className="relative block aspect-[4/3] overflow-hidden">
                          <Image
                            src={p.image}
                            alt={p.alt}
                            fill
                            sizes="(min-width: 1024px) 33vw, 100vw"
                            className="object-cover transition duration-700 group-hover:scale-[1.03]"
                            style={{ objectPosition: p.focus }}
                          />
                        </span>
                        <span className="flex flex-1 flex-col gap-1.5 p-5">
                          <span
                            className="text-xs font-black tracking-[0.18em] uppercase"
                            style={{ color: d.accent }}
                          >
                            {d.where}
                          </span>
                          <span className="text-2xl font-black">{d.name}</span>
                          <span className="text-sm text-[#1b1712]/70">
                            {d.line}
                          </span>
                          <span
                            className="mt-auto pt-3 text-sm font-black"
                            style={{ color: d.accent }}
                          >
                            Conditions, what&apos;s on &amp; a day →
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link
                    href="/snow/mountains"
                    className="flex h-full min-h-[220px] flex-col justify-end gap-1.5 rounded-2xl bg-[#eef3f7] p-5 ring-1 ring-black/[0.07] transition hover:-translate-y-0.5"
                    data-testid="mountain-more"
                  >
                    <span aria-hidden="true" className="text-4xl">
                      🗺️
                    </span>
                    <span className="text-2xl font-black">Every mountain</span>
                    <span className="text-sm text-[#1b1712]/70">
                      Whistler, Sun Peaks, Revelstoke, Red, Fernie and more:
                      distance, the sky and a day to plan.
                    </span>
                    <span className="pt-3 text-sm font-black text-[#1f6fb2]">
                      Find a mountain →
                    </span>
                  </Link>
                </li>
              </ul>
              <p className="mt-3 text-xs text-[#1b1712]/55">
                Go Have a Day is an independent guide, not any resort&apos;s own
                site. Photos: Wikimedia Commons, credited on each mountain.
              </p>
            </section>

            <section aria-labelledby="plan" className="space-y-4">
              <div>
                <p className="text-xs font-black tracking-[0.22em] text-[#e2572b] uppercase">
                  Plan a snow day
                </p>
                <h2
                  id="plan"
                  className="mt-1 text-3xl font-black tracking-tight sm:text-4xl"
                >
                  Just you, or the whole crew.
                </h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <Link
                  href="/snow/new"
                  className="flex flex-col gap-2 rounded-2xl bg-white p-6 ring-1 ring-black/[0.07] transition hover:ring-black/25"
                  data-testid="plan-solo"
                >
                  <span className="text-3xl" aria-hidden="true">
                    🎿
                  </span>
                  <span className="text-xl font-black">A day for me</span>
                  <span className="text-sm text-[#1b1712]/70">
                    Pick the hill, the gear and lunch. Kept on your phone, no
                    account, works with no signal.
                  </span>
                  <span className="pt-2 text-sm font-black text-[#e2572b]">
                    Start my day →
                  </span>
                </Link>
                <Link
                  href="/snow/new"
                  className="flex flex-col gap-2 rounded-2xl bg-white p-6 ring-1 ring-black/[0.07] transition hover:ring-black/25"
                  data-testid="plan-crew"
                >
                  <span className="text-3xl" aria-hidden="true">
                    🏂
                  </span>
                  <span className="text-xl font-black">
                    A day with the crew
                  </span>
                  <span className="text-sm text-[#1b1712]/70">
                    Send one link. Vote the mountain, lunch and après, call
                    predictions, take on safe challenges, keep the story.
                  </span>
                  <span className="pt-2 text-sm font-black text-[#e2572b]">
                    Start a crew day →
                  </span>
                </Link>
              </div>
              <SnowMomentLead />
              <MyDays />
            </section>

            <Link
              href="/snow/sesh-wars"
              aria-label="Sesh Wars — every feature has a champion"
              className="flex flex-wrap items-center gap-5 rounded-[20px] border-[3px] border-[#2b2a27] bg-[#1a1712] p-6 text-[#efe6cf] shadow-[6px_6px_0_#2b2a27] transition hover:-translate-y-0.5"
              data-testid="snow-sesh"
            >
              <span aria-hidden="true" className="text-5xl">
                ⚔️
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold tracking-[0.2em] text-[#f3c969] uppercase">
                  Park competitions · every mountain
                </span>
                <span className="block text-3xl font-black tracking-tight uppercase">
                  Sesh Wars
                </span>
                <span className="block text-sm opacity-90">
                  Film a lap on a park feature, get challenged from the
                  chairlift, let the mountain vote. Every feature has a
                  champion. Every rider has a shot.
                </span>
              </span>
              <span className="rounded-full border-2 border-[#2b2a27] bg-[#c8641e] px-5 py-3 text-sm font-extrabold text-white uppercase">
                Enter
              </span>
            </Link>

            <OffBeatenSection
              items={offBeatenIn("snow")}
              today={localDay(new Date())}
              testId="snow-otbp"
              equal
            />

            <section aria-labelledby="journey">
              <h2 id="journey" className="mb-4 text-2xl font-extrabold">
                One day, start to story
              </h2>
              <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {JOURNEY.map(([name, line], i) => (
                  <li key={name}>
                    <Card className="h-full">
                      <p className="text-xs font-bold text-[#e2572b]">
                        0{i + 1}
                      </p>
                      <p className="text-lg font-bold">{name}</p>
                      <p className="text-sm text-[#1b1712]/70">{line}</p>
                    </Card>
                  </li>
                ))}
              </ol>
            </section>

            <section
              className="grid gap-4 sm:grid-cols-3"
              aria-label="What makes it Snow"
            >
              <Card>
                <h3 className="font-bold">Safe by design</h3>
                <p className="mt-1 text-sm text-[#1b1712]/70">
                  Challenges are about photos, moments and runs at your own
                  level. Nothing rewards speed, risk or breaking mountain rules.
                  The crew rides at its most careful member&apos;s level.
                </p>
              </Card>
              <Card>
                <h3 className="font-bold">Honest about conditions</h3>
                <p className="mt-1 text-sm text-[#1b1712]/70">
                  Passport never makes up snow, lifts, trails or ticket prices.
                  Every fact is marked live or static, and the resort&apos;s own
                  report is one tap away.
                </p>
              </Card>
              <Card>
                <h3 className="font-bold">Works on the mountain</h3>
                <p className="mt-1 text-sm text-[#1b1712]/70">
                  Your day is kept on your phone, so the plan, the gear list and
                  the meeting points still open and update with no signal.
                </p>
              </Card>
            </section>

            <section
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 ring-1 ring-black/[0.07]"
              aria-label="Suggest something"
            >
              <p className="text-sm text-[#1b1712]/75">
                Know a lunch spot, a rental shop or an après place on the
                mountain we&apos;re missing?
              </p>
              <SuggestSomething experience="snow" />
            </section>
          </div>
        </main>
      </SnowPage>
    </>
  );
}
