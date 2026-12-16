"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PlanConversation } from "@/components/plan/PlanConversation";

/** Said on this window when the ask box hands a sentence to the planner. */
export const PLAN_EVENT = "mountain:plan";

export function askPlanner(said: string) {
  window.dispatchEvent(new CustomEvent(PLAN_EVENT, { detail: said }));
}

/**
 * **Where a planned day appears on a mountain page** (M1983), directly under
 * the ask box and above the categories, so the page's design and navigation
 * are untouched. Opens when the ask box sends it a sentence (or when this tab
 * already has a conversation for this mountain) and keeps the page's date and
 * the plan's date the same:
 *
 * - words that name a day ("on Saturday") move the page to that day;
 * - choosing another day on the page re-plans the same request for it.
 */
export function MountainPlanner({
  at,
  name,
  date,
  myDay,
}: {
  readonly at: string;
  readonly name: string;
  readonly date: string;
  readonly myDay: "village" | "builder";
}) {
  const router = useRouter();
  const [ask, setAsk] = useState<{ said: string; n: number } | undefined>();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- a conversation already in this tab reopens with the page
      if (sessionStorage.getItem(`plan-conversation:${at}`)) setOpen(true);
    } catch {
      /* no storage: nothing to reopen */
    }
    const on = (e: Event) => {
      const said = (e as CustomEvent<string>).detail;
      setAsk((a) => ({ said, n: (a?.n ?? 0) + 1 }));
      setOpen(true);
      requestAnimationFrame(() =>
        document
          .getElementById("plan-your-day")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    };
    window.addEventListener(PLAN_EVENT, on);
    return () => window.removeEventListener(PLAN_EVENT, on);
  }, [at]);

  if (!open) return <div id="plan-your-day" />;
  return (
    <div
      id="plan-your-day"
      className="scroll-mt-24 pt-4"
      data-testid="mountain-planner"
    >
      <PlanConversation
        at={at}
        name={name}
        date={date}
        myDay={myDay}
        theme="snow"
        {...(ask ? { ask } : {})}
        onDate={(next) => {
          const url = new URL(window.location.href);
          url.searchParams.set("date", next);
          router.replace(`${url.pathname}?${url.searchParams.toString()}`, {
            scroll: false,
          });
        }}
        onClose={() => {
          try {
            sessionStorage.removeItem(`plan-conversation:${at}`);
          } catch {
            /* fine */
          }
          setOpen(false);
        }}
      />
    </div>
  );
}
