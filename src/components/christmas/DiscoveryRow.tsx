"use client";

import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * **The one way Christmas lays out a row of events** (M1175, "standardize
 * event cards" and "horizontal discovery"). Three cards across the content
 * width on a desktop, two on a tablet, and on a phone one card with the edge
 * of the next, so it reads as more to see. Every card is the same width
 * whatever is left in the row: a last card is never stretched to fill it.
 *
 * It scrolls sideways — touch, trackpad, or the quiet arrows beside the
 * heading when there is more — and snaps a card to the edge. The page itself
 * never scrolls sideways: the row bleeds to the screen's edge on a phone
 * exactly as far as the page's own margin. "View all" opens the whole list
 * as a grid.
 */
/** The grid every complete list uses: the same three columns, the same gap. */
export const CARD_GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

export function DiscoveryRow({
  id,
  kicker,
  title,
  small = false,
  band,
  line,
  count,
  viewAll,
  children,
  testId,
}: {
  readonly id: string;
  readonly kicker?: ReactNode;
  readonly title?: ReactNode;
  /** A title said small, as a row inside a band (Tomorrow, This weekend). */
  readonly small?: boolean;
  /** The row is the band itself: its title is the band's `h2`, in this class. */
  readonly band?: string;
  readonly line?: ReactNode;
  readonly count?: number;
  /** An address with the complete list, or an action that shows it here. */
  readonly viewAll?:
    | { readonly href: string; readonly label?: string }
    | { readonly onClick: () => void; readonly label?: string };
  readonly children: ReactNode;
  readonly testId?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 2,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
    });
  }, []);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [measure]);
  // A new set of cards (a category chosen above) starts from the beginning.
  const n = Children.count(children);
  useEffect(() => {
    scroller.current?.scrollTo({ left: 0 });
    measure();
  }, [n, measure]);

  const page = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollBy({
      left: dir * el.clientWidth,
      behavior: reduce ? "auto" : "smooth",
    });
  };
  const more = !(edges.start && edges.end);
  const arrow =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-black/10 bg-white text-[#0f3b2b] shadow-sm transition hover:border-black/30 disabled:cursor-default disabled:opacity-30 motion-reduce:transition-none";
  const titleId = `row-${id}-title`;

  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      data-testid={testId ?? `row-${id}`}
      className="scroll-mt-24"
      id={`row-${id}`}
    >
      {(kicker || title || viewAll) && (
        <div className="mb-3 flex items-end justify-between gap-3">
          <div className="min-w-0">
            {kicker && (
              <p className="text-sm font-bold tracking-[0.14em] text-[#b3242f] uppercase">
                {kicker}
              </p>
            )}
            {title && band && (
              <h2 id={titleId} className={band}>
                {title}
              </h2>
            )}
            {title && !band && (
              <h3
                id={titleId}
                className={
                  small
                    ? "text-sm font-bold tracking-[0.14em] text-[#b3242f] uppercase"
                    : "ghad-display mt-1 text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl"
                }
              >
                {title}
                {count !== undefined && (
                  <span className="ml-2 text-lg font-semibold text-[var(--gh-ink-soft)]">
                    {count}
                  </span>
                )}
              </h3>
            )}
            {line && (
              <p className="mt-1 max-w-2xl text-base text-[var(--gh-ink-soft)]">
                {line}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {viewAll &&
              ("href" in viewAll ? (
                <Link
                  href={viewAll.href}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold whitespace-nowrap text-[#8e1d26] underline-offset-4 hover:underline"
                  data-testid="row-view-all"
                >
                  {viewAll.label ?? "View all"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={viewAll.onClick}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold whitespace-nowrap text-[#8e1d26] underline-offset-4 hover:underline"
                  data-testid="row-view-all"
                >
                  {viewAll.label ?? "View all"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </button>
              ))}
            {more && (
              <span className="hidden gap-1.5 sm:flex" data-testid="row-arrows">
                <button
                  type="button"
                  className={arrow}
                  onClick={() => page(-1)}
                  disabled={edges.start}
                  aria-label="Previous"
                  data-testid="row-prev"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  className={arrow}
                  onClick={() => page(1)}
                  disabled={edges.end}
                  aria-label="Next"
                  data-testid="row-next"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden />
                </button>
              </span>
            )}
          </div>
        </div>
      )}
      <div
        ref={scroller}
        role="region"
        aria-label={typeof title === "string" ? title : undefined}
        tabIndex={more ? 0 : -1}
        className={cn(
          "-mx-4 flex snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] gap-4 overflow-x-auto overscroll-x-contain px-4 pt-1 pb-3 sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden",
          "[&>*]:w-[85%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[calc((100%_-_1rem)/2)] lg:[&>*]:w-[calc((100%_-_2rem)/3)]",
        )}
        data-testid="row-track"
      >
        {children}
      </div>
    </section>
  );
}
