import type { ReactNode } from "react";
import type { ViewId } from "@/domain/mountain/views";

/**
 * **One category's panel** (M1975). Shown by the root's `data-view`; every
 * panel is in the page, so the address, a search engine and a reader with no
 * script all find it. The heading is the question the panel answers.
 */
export function Panel({
  view,
  kicker,
  title,
  line,
  action,
  children,
  testId,
  id,
}: {
  readonly view: ViewId | `${ViewId} ${ViewId}`;
  readonly kicker?: string;
  readonly title: ReactNode;
  readonly line?: ReactNode;
  readonly action?: ReactNode;
  readonly children: ReactNode;
  readonly testId?: string;
  readonly id?: string;
}) {
  const hid = `${id ?? view.replace(" ", "-")}-h`;
  return (
    <section
      id={id}
      data-panel={view}
      aria-labelledby={hid}
      data-testid={testId}
      className="scroll-mt-20 space-y-5 pt-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {kicker && (
            <p className="text-xs font-black tracking-[0.2em] text-[var(--mt-accent)] uppercase">
              {kicker}
            </p>
          )}
          <h2
            id={hid}
            className="mt-1 text-3xl leading-[1.05] font-black tracking-tight sm:text-4xl"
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
