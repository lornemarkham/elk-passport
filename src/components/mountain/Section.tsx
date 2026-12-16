import Link from "next/link";
import type { ReactNode } from "react";

/** A section with the page's one heading style. */
export function Section({
  id,
  kicker,
  title,
  line,
  action,
  children,
  testId,
}: {
  readonly id: string;
  readonly kicker: string;
  readonly title: ReactNode;
  readonly line?: ReactNode;
  readonly action?: ReactNode;
  readonly children: ReactNode;
  readonly testId?: string;
}) {
  return (
    <section
      id={id}
      className="mx-auto max-w-[1280px] scroll-mt-16 space-y-4 pt-14"
      aria-labelledby={`${id}-h`}
      data-testid={testId}
    >
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 lg:px-8">
        <div>
          <p className="text-xs font-black tracking-[0.22em] text-[var(--mt-accent)] uppercase">
            {kicker}
          </p>
          <h2
            id={`${id}-h`}
            className="mt-1 text-3xl leading-none font-black tracking-tight sm:text-4xl"
          >
            {title}
          </h2>
          {line && <p className="max-w-2xl pt-2 text-[#1b1712]/70">{line}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export const More = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <Link
    href={href}
    className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-sm font-bold ring-1 ring-black/12 hover:ring-black/30"
  >
    {children}
  </Link>
);
