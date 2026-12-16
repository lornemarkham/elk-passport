"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  VIEWS,
  routeAsk,
  viewHref,
  wantsPlan,
  type ViewId,
} from "@/domain/mountain/views";
import { askPlanner } from "./MountainPlanner";
import type { DateChip } from "@/domain/mountain/plan";
import {
  PLAN_STORE,
  decodePlan,
  planHref,
  type Plan,
  EMPTY_PLAN,
} from "@/domain/silverstar/plan";
import { DAY_CHANGED } from "@/components/silverstar/front/StopActions";
import { applyView, useView } from "./viewBus";

/** The date, one tap: a link per day and a date box, keeping the category. */
export function DateStrip({
  path,
  chips,
  date,
  today,
  max,
  initial,
}: {
  readonly path: string;
  readonly chips: readonly DateChip[];
  readonly date: string;
  readonly today: string;
  readonly max: string;
  readonly initial: ViewId;
}) {
  const view = useView(initial);
  const router = useRouter();
  const [custom, setCustom] = useState(date);
  return (
    <div
      id="when"
      className="flex scroll-mt-20 flex-wrap items-center gap-2"
      data-testid="date-chips"
    >
      {chips.map((c) => (
        <Link
          key={c.date + c.label}
          href={viewHref(path, view, c.date)}
          scroll={false}
          aria-current={c.date === date ? "date" : undefined}
          data-testid={`date-${c.label.toLowerCase().replace(/\s+/g, "-")}`}
          className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ring-1 transition ${
            c.date === date
              ? "bg-[var(--mt-accent)] text-[var(--mt-on-accent)] ring-transparent"
              : "bg-white text-[#1b1712] ring-black/15 hover:ring-black/40"
          }`}
        >
          {c.label}
        </Link>
      ))}
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (custom)
            router.push(viewHref(path, view, custom), { scroll: false });
        }}
        action={path}
        method="get"
      >
        <label className="sr-only" htmlFor="day-date">
          Choose a date
        </label>
        <input
          id="day-date"
          name="date"
          type="date"
          required
          min={today}
          max={max}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          className="min-h-11 rounded-full border border-black/15 bg-white px-4 text-sm text-[#1b1712]"
          data-testid="date-input"
        />
        {view !== "plan" && <input type="hidden" name="view" value={view} />}
        <button
          type="submit"
          className="min-h-11 rounded-full bg-white px-4 text-sm font-bold text-[#1b1712] ring-1 ring-black/15 hover:ring-black/40"
        >
          Show this day
        </button>
      </form>
    </div>
  );
}

/**
 * **Say what you want, near the top** (M1975). A sentence is read, by rules,
 * to the panel that answers it ("coffee before first chair" is Coffee, "should
 * we stay Friday night" is Stay). A sentence that is a whole day — who, money,
 * what they won't do, "what should we do?" — goes to the planner on the page
 * (M1983, `wantsPlan`); without one, anything else goes to Discovery held to
 * the mountain. Starter sentences are one tap. The routing itself is rules.
 */
export function AskBar({
  name,
  discoveryAt,
  asks,
  planner = false,
}: {
  readonly name: string;
  readonly discoveryAt?: string;
  readonly asks: readonly string[];
  /** Whether a planner sits on this page to take a whole day (M1983). */
  readonly planner?: boolean;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [said, setSaid] = useState<{ view: ViewId; text: string } | null>(null);

  const go = (sentence: string) => {
    const s = sentence.trim();
    if (!s) return;
    // A day to plan goes to the planner (M1983); a short ask opens its panel.
    if (planner && wantsPlan(s)) {
      setSaid(null);
      askPlanner(s);
      return;
    }
    const view = routeAsk(s);
    if (view) {
      setSaid({ view, text: s });
      applyView(view);
      return;
    }
    const q = new URLSearchParams({ ask: s });
    if (discoveryAt) q.set("at", discoveryAt);
    router.push(`/discovery?${q.toString()}`);
  };

  const label = said ? VIEWS.find((v) => v.id === said.view)?.label : "";
  return (
    <div data-testid="ask-bar" className="min-w-0">
      <form
        action="/discovery"
        method="get"
        onSubmit={(e) => {
          e.preventDefault();
          go(text);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        {discoveryAt && <input type="hidden" name="at" value={discoveryAt} />}
        <label className="sr-only" htmlFor="ask-mountain">
          Tell Go Have a Day what you want to do at {name}
        </label>
        <input
          id="ask-mountain"
          name="ask"
          required
          maxLength={300}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          enterKeyHint="go"
          placeholder={`Ask about ${name}: “coffee before first chair”`}
          className="min-h-13 min-w-0 flex-1 rounded-full border border-black/15 bg-white px-5 text-base text-[#1b1712] shadow-sm"
          data-testid="ask-input"
        />
        <button
          type="submit"
          className="min-h-13 rounded-full bg-[var(--mt-accent)] px-7 font-black text-[var(--mt-on-accent)] uppercase shadow-sm"
          data-testid="ask-go"
        >
          Show me
        </button>
      </form>
      <ul className="mt-2 flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        {asks.map((a) => (
          <li key={a} className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setText(a);
                go(a);
              }}
              className="inline-flex min-h-10 items-center rounded-full bg-white px-3.5 text-sm font-semibold text-[#1b1712]/85 ring-1 ring-black/12 hover:ring-black/35"
            >
              {a}
            </button>
          </li>
        ))}
      </ul>
      {said && (
        <p
          className="mt-1 text-sm text-[#1b1712]/75"
          role="status"
          data-testid="ask-said"
        >
          Showing <strong>{label}</strong> for “{said.text}”.{" "}
          <Link
            className="font-bold underline"
            href={`/discovery?${new URLSearchParams({
              ask: said.text,
              ...(discoveryAt ? { at: discoveryAt } : {}),
            }).toString()}`}
          >
            Ask Discovery instead →
          </Link>
        </p>
      )}
    </div>
  );
}

function readPlan(): Plan {
  try {
    return decodePlan(localStorage.getItem(PLAN_STORE));
  } catch {
    return EMPTY_PLAN;
  }
}

/**
 * **The day you are building, always in reach** (M1975): appears with the
 * first stop added from any card, names what is in it, opens it, and sends it
 * to the person you are going with through the phone's own share sheet
 * (texting is the channel — nothing here claims a message was sent).
 */
export function DayDock({
  titles,
  name,
}: {
  readonly titles: Readonly<Record<string, string>>;
  readonly name: string;
}) {
  const [plan, setPlan] = useState<Plan>(EMPTY_PLAN);
  useEffect(() => {
    const read = () => setPlan(readPlan());
    read();
    window.addEventListener(DAY_CHANGED, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(DAY_CHANGED, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  if (plan.items.length === 0) return null;

  const names = plan.items.map((i) => titles[i.id]).filter(Boolean);
  const href = planHref(plan);
  const send = async () => {
    const url = `${window.location.origin}${href}`;
    const text = `Our ${name} day — ${names.slice(0, 4).join(", ")}${names.length > 4 ? "…" : ""}. What do you think?`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${name} day`, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      toast.success("Link copied. Paste it to who you're going with.");
    } catch (error) {
      if ((error as Error)?.name !== "AbortError")
        toast(`Send this to them: ${url}`);
    }
  };

  return (
    <aside
      aria-label="Your day"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-black/10 bg-white/95 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.35)] backdrop-blur"
      data-testid="day-dock"
    >
      <div className="mx-auto flex max-w-[1280px] items-center gap-3 lg:px-5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black" data-testid="dock-count">
            🗓️ My day
            {plan.date
              ? ` · ${new Date(`${plan.date}T12:00:00Z`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}`
              : ""}{" "}
            · {plan.items.length} {plan.items.length === 1 ? "stop" : "stops"}
          </p>
          {names.length > 0 && (
            <p className="truncate text-xs text-[#1b1712]/70">
              {names.join(" · ")}
            </p>
          )}
        </div>
        <Link
          href={href}
          className="inline-flex min-h-11 items-center rounded-full bg-[var(--mt-accent)] px-5 text-sm font-black text-[var(--mt-on-accent)]"
          data-testid="dock-open"
        >
          Open
        </Link>
        <button
          type="button"
          onClick={send}
          className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold text-[#1b1712] ring-1 ring-black/20"
          data-testid="dock-send"
        >
          Send it
        </button>
      </div>
    </aside>
  );
}

/**
 * **When to leave, from your own drive time** (M1975). Passport does not know
 * where you are coming from, so it asks; first chair is the resort's published
 * hour, and the half hour is a stated allowance for parking, tickets and boots.
 */
export function LeaveBy({
  firstChair,
  quote,
}: {
  readonly firstChair: string;
  readonly quote: string;
}) {
  const [mins, setMins] = useState("");
  const drive = Number(mins);
  const [h, m] = firstChair.split(":").map(Number);
  const target = h! * 60 + m! - (Number.isFinite(drive) ? drive : 0) - 30;
  const ok = mins !== "" && drive > 0 && drive < 300 && target >= 0;
  const t = (n: number) => {
    const hh = Math.floor(n / 60);
    return `${hh % 12 === 0 ? 12 : hh % 12}:${String(n % 60).padStart(2, "0")} ${hh < 12 ? "a.m." : "p.m."}`;
  };
  return (
    <div className="rounded-2xl bg-[#fff4ec] p-4" data-testid="leave-by">
      <label htmlFor="drive-min" className="text-sm font-bold">
        How long is your drive to the village?
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          id="drive-min"
          inputMode="numeric"
          type="number"
          min={1}
          max={299}
          value={mins}
          onChange={(e) => setMins(e.target.value)}
          placeholder="minutes"
          className="min-h-11 w-28 rounded-full border border-black/15 bg-white px-4 text-base"
          data-testid="drive-input"
        />
        {ok ? (
          <p className="text-base font-black" data-testid="leave-time">
            Leave by {t(target)}
          </p>
        ) : (
          <p className="text-sm text-[#1b1712]/65">
            and we&apos;ll work out when to leave.
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-[#1b1712]/65">
        First chair {t(h! * 60 + m!)} is the resort&apos;s published hour (“
        {quote}”), and may change; we allow 30 minutes for parking, tickets and
        boots. Check the road before you go.
      </p>
    </div>
  );
}

/** A link to another category that opens it in place (and still works as a link). */
export function ViewLink({
  path,
  view,
  date,
  className,
  children,
  testId,
}: {
  readonly path: string;
  readonly view: ViewId;
  readonly date?: string;
  readonly className?: string;
  readonly children: React.ReactNode;
  readonly testId?: string;
}) {
  return (
    <a
      href={`${viewHref(path, view, date)}#panels`}
      data-testid={testId}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        applyView(view);
      }}
    >
      {children}
    </a>
  );
}
