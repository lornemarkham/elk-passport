import { Suspense } from "react";
import type { Metadata } from "next";
import { discoveryPageCandidates } from "@/lib/discovery/corpus";
import { forDiscoveryWire } from "@/domain/discovery/wire";
import { forDiscoveryPool } from "@/domain/discovery/hygiene";
import { DiscoverySkeleton } from "@/components/discovery-list/DiscoverySkeleton";
import { candidateToExperience } from "@/domain/experience/atlasMapper";
import { DiscoveryListView } from "@/components/discovery-list/DiscoveryListView";
import { activeScope } from "@/domain/discovery/activeScope";
import { currentUser } from "@/lib/auth/currentUser";
import { PassportNav } from "@/components/shell/PassportNav";
import { dayLine } from "@/domain/discovery/dayLine";
import { OCTOBER_PLACES } from "@/domain/environment/places";
import { weatherToday } from "@/lib/environment/today";
import { publishedListings } from "@/lib/insiders/service";
import { stopwatch } from "@/lib/discovery/stopwatch";

export const metadata: Metadata = {
  title: "Discovery — Passport",
};

// List mode is now the default Discovery MVP experience (see the
// Discovery MVP Pivot prompt this was built against) — optimized for
// finding and saving quickly rather than visual immersion. The prior
// immersive implementation this route used to render is untouched and
// still fully live at /labs/discovery-space; it's the future
// "Inspiration" mode, not deleted or refactored away.
export default async function DiscoveryPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  // **The one thing on this page that changes what Atlas is asked.**
  //
  // `?age=N` means somebody said how old the child with them is, so Atlas is
  // asked `childAge=N` and answers with `suitability.forAge` — its verdict,
  // with the statements behind it. Absent means nobody said, and Passport
  // does not guess: there is no default age.
  const query = await searchParams;
  const asked = Number(query?.["age"]);
  const childAge =
    Number.isInteger(asked) && asked >= 0 && asked <= 17 ? asked : undefined;
  // **And the day they picked**, for the same reason: Atlas answers `on=` with
  // whether stated hours, a stated season or a held interval cover that day.
  // "Closed Mondays" and "closed for the season" are Atlas's to say.
  const askedOn = query?.["on"];
  const on =
    typeof askedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(askedOn)
      ? askedOn
      : undefined;

  // **The day, resolved once on the server.** Composition is time-aware — what
  // is on today leads the page — and a client that reads its own clock during
  // render hydrates into a mismatch with the markup it was sent. Both halves
  // read this one instant, and `ZONE` keeps "today" meaning the day it is
  // where the subjects are rather than where the reader happens to be.
  const now = new Date();
  const today = dayLine(now);

  // **Who is asking, started now and awaited twice** — by the bar and by the
  // page — so the two boundaries share one Supabase round trip instead of
  // each making their own.
  const user = currentUser();

  // **Nothing above this line waits on anything.** The bar and a page-shaped
  // frame are in the first bytes of the response; Atlas's corpus (8–19 s on a
  // cold instance) and the reader's identity stream in behind them, each in
  // its own boundary. Before this, the whole route was one wait: a loading
  // screen that looked like a different site, then the page.
  return (
    <>
      <Suspense fallback={<DiscoverySkeleton today={today} />}>
        <DiscoveryBody
          user={user}
          childAge={childAge}
          on={on}
          now={now.toISOString()}
          today={today}
        />
      </Suspense>
    </>
  );
}

type Reader = Awaited<ReturnType<typeof currentUser>>;

async function DiscoveryBody({
  user,
  childAge,
  on,
  now,
  today,
}: {
  user: Promise<Reader>;
  childAge: number | undefined;
  on: string | undefined;
  now: string;
  today: string;
}) {
  // Every kind Atlas holds, not just Places — `The BullWheel` is an
  // Organization and was invisible here until now.
  //
  // **Through the shared slice on Vercel** (M1878): a cold instance stitches
  // the corpus out of the Data Cache instead of waiting ~26 s on Atlas, which
  // is what timed the guardian out on `gohaveaday.com/`. `?age=` and `?on=`
  // still ask Atlas directly (`discoveryPageCandidates`).
  //
  // **Each wait is timed** (M2020): the root answers its shell in 0.25 s and
  // then went quiet for about 3 s on a warm instance with the corpus in
  // memory, and nothing said which of these it was. `took` names them.
  const took = stopwatch();
  const [atlas, scope, reader, weather, insiders] = await Promise.all([
    took.wait("corpus", discoveryPageCandidates(childAge, on)),
    // The one call site that decides where Passport is looking.
    took.wait("scope", activeScope()),
    took.wait("reader", user),
    // **The weather, which the person should never have to type.** One area,
    // because a forecast per card is the mistake the batched port exists to
    // prevent — and **the corpus's area, not the reader's**: this page is
    // rendered on a server that knows nothing about where the request came
    // from, and nothing here guesses. The surface labels it as the default it
    // is, and offers to replace it with the reader's own. Started alongside
    // the corpus rather than after it, so the two waits overlap.
    took.wait("weather", forecastForDiscovery()),
    // **What locals told us about** (the Local Insider Network, ADR 018):
    // published listings only, and never a reason for Discovery to fail.
    took.wait("insiders", publishedListings(now ? new Date(now) : new Date())),
  ]);
  took.mark("waits");

  // **What is sent, and what is not** — see `forDiscoveryWire`. The whole
  // pool is serialised to the browser so search can be instant, and most of
  // what the mapper produced is working the page never reads.
  // **And what is not a possibility at all** — over, out of season, or a
  // stand-in photograph — is left out before any of it is sent
  // (`forDiscoveryPool`, owner brief M817).
  const experiences = forDiscoveryPool(
    atlas.candidates.map(candidateToExperience),
    new Date(now),
  ).map(forDiscoveryWire);
  took.mark("shape");
  const timing = took.line(experiences.length);
  // One line a request in the runtime log, which otherwise carries no
  // durations (M2017 could not see where the time went).
  console.info(`[discovery] ${timing}`);

  return (
    <>
      {/* How this answer came by its Atlas read, for a probe (M1878, as M1832
          did for October). Hidden; only on Vercel. */}
      {atlas.via ? <span hidden data-discovery-read={atlas.via} /> : null}
      {/* Where this answer's server time went before the list rendered
          (M2020). Hidden, everywhere. */}
      <span hidden data-discovery-ms={timing} />
      <DiscoveryListView
        experiences={experiences}
        scope={scope}
        displayName={reader?.displayName ?? null}
        now={now}
        today={today}
        {...(weather ? { weather } : {})}
        insiders={insiders}
      />
    </>
  );
}

/**
 * **The area the corpus is about, which is not where anybody is.**
 *
 * Vernon because Atlas holds 813 Okanagan candidates and 33 from anywhere
 * else — a fact about the knowledge, carried here as the default context and
 * nothing more. It used to be presented as simply *the* weather; it is now
 * labelled "the Vernon area" and a reader can replace it in one tap
 * (`useHere`), which is the only thing in Passport that knows where somebody
 * actually is.
 *
 * Deliberately hard-failing to `undefined`: a page that cannot get a forecast
 * says nothing about the weather, which is honest and cannot mislead.
 */
const CORPUS_AREA = OCTOBER_PLACES.find((p) => p.id === "vernon");

async function forecastForDiscovery() {
  if (!CORPUS_AREA) return undefined;
  return weatherToday(CORPUS_AREA, new Date(), CORPUS_AREA.name);
}
