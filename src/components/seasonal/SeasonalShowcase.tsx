import Link from "next/link";
import { SEASONS, ACTIVE_SEASON, type Season } from "@/lib/seasons";

/**
 * **A single strip of seasonal doors** on the homepage: no banner, no popup,
 * no promotion — real links to what is in season, under the questions and
 * above the answers.
 *
 * One row, about 40px tall, because the first answers must still start on the
 * first screen (`discovery-one-search.spec.ts`). On a phone the row scrolls
 * sideways *inside the strip* — never the page — and the next pill peeks to
 * say so. Renders nothing for a season with no doors, so ordinary Discovery is
 * never pushed down by an empty frame.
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
      <ul className="-mx-4 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        <li className="shrink-0 text-[11px] font-semibold tracking-[0.08em] text-black/45 uppercase">
          {season.heading}
        </li>
        {season.doors.map((door) => (
          <li key={door.testId} className="shrink-0">
            <DoorLink
              href={door.href}
              title={door.line}
              data-testid={`season-door-${door.testId}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 text-[13px] font-semibold whitespace-nowrap text-[#111] transition-colors hover:border-black/30 hover:bg-black/[0.03]"
            >
              <span aria-hidden>{door.emoji}</span>
              {door.label}
            </DoorLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * A door into Discovery itself is a full navigation: Discovery reads `?ask=`
 * when it mounts, so a soft one from the homepage would change the address
 * and leave the page unanswered. Every other door is an ordinary client link.
 */
function DoorLink({
  href,
  ...rest
}: { href: string } & Omit<React.ComponentProps<"a">, "href">) {
  if (href.startsWith("/discovery")) return <a href={href} {...rest} />;
  return <Link href={href} {...rest} />;
}
