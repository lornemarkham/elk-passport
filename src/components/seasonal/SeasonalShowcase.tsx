import Link from "next/link";
import { SEASONS, ACTIVE_SEASON, type Season } from "@/lib/seasons";

/**
 * **A compact row of seasonal doors** on the homepage: no banner, no popup,
 * no promotion — real links to what is in season, under the questions and
 * above the answers. One column on a phone, a row from `sm` up. Renders
 * nothing for a season with no doors, so ordinary Discovery is never pushed
 * down by an empty frame.
 */
export function SeasonalShowcase({
  season = SEASONS[ACTIVE_SEASON],
  className,
}: {
  readonly season?: Season;
  readonly className?: string;
}) {
  if (season.doors.length === 0) return null;
  return (
    <nav
      aria-label="In season"
      data-testid="seasonal-showcase"
      data-season={season.key}
      className={className}
    >
      <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-black/45 uppercase">
        {season.heading}
      </p>
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {season.doors.map((door) => (
          <li key={door.testId}>
            <Link
              href={door.href}
              data-testid={`season-door-${door.testId}`}
              className="flex h-full min-h-14 items-center gap-2.5 rounded-xl border border-black/10 bg-white px-3 py-2 transition-colors hover:border-black/30 hover:bg-black/[0.02]"
            >
              <span aria-hidden className="text-xl leading-none">
                {door.emoji}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] leading-tight font-semibold text-[#111]">
                  {door.label}
                </span>
                <span className="mt-0.5 hidden text-[12px] leading-snug text-black/55 sm:line-clamp-2 sm:block">
                  {door.line}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
