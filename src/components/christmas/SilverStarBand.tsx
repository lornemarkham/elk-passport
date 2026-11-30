import Link from "next/link";
import { ArrowRight, Mountain } from "lucide-react";

/**
 * **Silver Star, one tap from Christmas** (M1266). The mountain village is its
 * own place to plan: the resort map, today and tonight, restaurants and
 * pubs, night skiing, tubing, skating, live music, family things and a day you
 * can build. That guide lives at `/snow/silverstar/explore`; this is the door
 * Christmas opens on it. Whoever is looking at Silver Star gets the full
 * band; everyone else gets one quiet line, because the village is a short
 * drive from Vernon and the whole region plans trips there.
 */
const HREF = "/snow/silverstar/explore?from=christmas";

export function SilverStarBand({ here }: { readonly here: boolean }) {
  if (!here)
    return (
      <p
        data-testid="silverstar-line"
        className="text-center text-sm font-semibold text-[#082319]"
      >
        Heading up the mountain?{" "}
        <Link href={HREF} className="underline underline-offset-4">
          Silver Star village guide
        </Link>
      </p>
    );
  return (
    <section
      aria-labelledby="silverstar-band-title"
      data-testid="silverstar-band"
      className="overflow-hidden rounded-[26px] bg-[#0b2a3d] p-5 text-white shadow-[0_10px_30px_rgba(8,35,25,0.25)] sm:p-6"
    >
      <p className="inline-flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-[#ffd98a] uppercase">
        <Mountain className="h-4 w-4" aria-hidden /> The village guide
      </p>
      <h2
        id="silverstar-band-title"
        className="ghad-display mt-1 text-3xl leading-tight font-extrabold"
      >
        Everything at Silver Star, not only Christmas
      </h2>
      <p className="mt-2 max-w-2xl text-white/85">
        The resort map, what&apos;s on today and tonight, every restaurant and
        pub Atlas holds, night skiing, tubing, skating, live music, family
        things and a day you can plan. Places that are there are kept apart from
        events on a date.
      </p>
      <Link
        href={HREF}
        className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ffd98a] px-6 font-bold text-[#082319] hover:brightness-105"
        data-testid="silverstar-band-link"
      >
        Open the Silver Star village guide{" "}
        <ArrowRight className="h-5 w-5" aria-hidden />
      </Link>
    </section>
  );
}
