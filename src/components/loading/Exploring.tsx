"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ButtonHTMLAttributes,
} from "react";
import { LoaderCircle } from "lucide-react";

/**
 * **One way for every search to say "I heard you".**
 *
 * Owner QA on production (2026-11-30): a natural-language search in Go Have
 * a Day showed nothing between the press and the answer — the thin line at
 * the top is not feedback anyone looks at. This is the shared replacement,
 * used by every box where somebody types a sentence and waits:
 *
 * - `useSearchRun` — the state of one search: running, failed (timeout or
 *   error), the original request kept, and a second press refused while one
 *   is running.
 * - `SearchButton` — the button that reads "Exploring…" with a spinner.
 * - `ExploringResults` — skeleton cards where the answer will be, with the
 *   request said back.
 * - `SearchFailure` — what a timeout or an error looks like, with the way
 *   to try again.
 *
 * **Nothing here reports progress.** There is no percentage, no bar that
 * fills and no stage names: the wait is real and its length is not known, so
 * all this says is that it is happening.
 */

export const EXPLORING = "Exploring…";

/** Long enough to outlast Atlas's slowest measured cold read (19 s). */
export const SEARCH_TIMEOUT_MS = 30_000;

/**
 * A search that is answered in a few milliseconds still shows the state for
 * this long, so the button visibly changed — a flash gone before the next
 * frame is the defect this replaces.
 */
export const SEARCH_MIN_VISIBLE_MS = 450;

/** Mutable so a test can turn the floor off; nothing else touches it. */
export const searchPacing = { minVisibleMs: SEARCH_MIN_VISIBLE_MS };

export type SearchFailureReason = "timeout" | "error";

type Run =
  | { readonly phase: "idle" }
  | {
      readonly phase: "running";
      readonly request: string;
      readonly workDone: boolean;
      readonly minDone: boolean;
    }
  | {
      readonly phase: "failed";
      readonly request: string;
      readonly reason: SearchFailureReason;
    };

interface Options {
  /**
   * A real wait the work started but did not itself await — a navigation held
   * in a transition. The search is running until it clears.
   */
  readonly waiting?: boolean;
  readonly timeoutMs?: number;
  readonly minVisibleMs?: number;
}

export interface SearchRun {
  /** A search is in flight: the button says so and takes no second press. */
  readonly exploring: boolean;
  /** What was asked — kept while running and after a failure. */
  readonly request: string | undefined;
  readonly failure: SearchFailureReason | undefined;
  /** Start one. `false` if one is already running (the press is ignored). */
  readonly begin: (
    request: string,
    work: () => void | Promise<void>,
  ) => boolean;
  /** Run the last request again after a failure. */
  readonly retry: () => void;
  readonly dismiss: () => void;
}

export function useSearchRun(options: Options = {}): SearchRun {
  const {
    waiting = false,
    timeoutMs = SEARCH_TIMEOUT_MS,
    minVisibleMs = searchPacing.minVisibleMs,
  } = options;
  const [run, setRun] = useState<Run>({ phase: "idle" });
  const [, startTransition] = useTransition();
  const last = useRef<{ request: string; work: () => void | Promise<void> }>(
    null,
  );
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Read by the timeout, which must not fail a search that has already ended.
  const live = useRef({ waiting, running: false });
  const settled =
    run.phase === "running" && run.workDone && run.minDone && !waiting;
  const running = run.phase === "running" && !settled;
  useEffect(() => {
    live.current = { waiting, running };
  }, [waiting, running]);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const begin = useCallback(
    (request: string, work: () => void | Promise<void>) => {
      if (live.current.running) return false;
      live.current = { ...live.current, running: true };
      last.current = { request, work };
      timers.current.forEach(clearTimeout);
      setRun({
        phase: "running",
        request,
        workDone: false,
        minDone: minVisibleMs <= 0,
      });
      const fail = (reason: SearchFailureReason) =>
        setRun((now) =>
          now.phase === "running" && now.request === request
            ? { phase: "failed", request, reason }
            : now,
        );
      timers.current = [
        setTimeout(
          () =>
            setRun((now) =>
              now.phase === "running" && now.request === request
                ? { ...now, minDone: true }
                : now,
            ),
          minVisibleMs,
        ),
        setTimeout(() => {
          // Ended in time (or still waiting only on a navigation that landed):
          // nothing to report.
          if (live.current.running) fail("timeout");
        }, timeoutMs),
      ];
      // The press paints first; the work is a transition behind it.
      const done = () =>
        setRun((now) =>
          now.phase === "running" && now.request === request
            ? { ...now, workDone: true }
            : now,
        );
      startTransition(() => {
        try {
          const pending = work();
          if (pending) return pending.then(done, () => fail("error"));
          done();
        } catch {
          fail("error");
        }
      });
      return true;
    },
    [minVisibleMs, timeoutMs],
  );

  return {
    exploring: running,
    request: run.phase === "idle" ? undefined : run.request,
    failure: run.phase === "failed" ? run.reason : undefined,
    begin,
    retry: () => {
      const again = last.current;
      if (!again) return;
      live.current = { ...live.current, running: false };
      begin(again.request, again.work);
    },
    dismiss: () => setRun({ phase: "idle" }),
  };
}

/**
 * The search button. While `exploring` it reads "Exploring…" with a spinner,
 * is announced as busy, and ignores presses (kept focusable, so keyboard
 * users do not lose their place).
 */
export function SearchButton({
  exploring,
  idle,
  busyLabel = EXPLORING,
  className = "",
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "children"> & {
  readonly exploring: boolean;
  /** What it says at rest. */
  readonly idle: React.ReactNode;
  readonly busyLabel?: string;
}) {
  return (
    <button
      type="submit"
      aria-disabled={exploring || undefined}
      aria-busy={exploring || undefined}
      data-pending={exploring ? "true" : undefined}
      onClick={(event) => {
        if (exploring) event.preventDefault();
      }}
      className={`${className} ${exploring ? "cursor-progress" : ""}`}
      {...rest}
    >
      {exploring ? (
        <>
          <LoaderCircle
            className="mr-2 h-5 w-5 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden
          />
          {busyLabel}
        </>
      ) : (
        idle
      )}
    </button>
  );
}

const shape =
  "animate-pulse rounded-xl bg-black/[0.07] motion-reduce:animate-none";

/**
 * Skeleton cards where the answer will be — photograph, name, a line or two,
 * the shape of a result — with what was asked said back above them.
 */
export function ExploringResults({
  request,
  cards = 3,
  className = "",
}: {
  readonly request?: string | undefined;
  readonly cards?: number;
  readonly className?: string;
}) {
  return (
    <section
      data-testid="exploring"
      aria-busy="true"
      className={`rounded-2xl bg-black/[0.03] p-4 sm:p-6 ${className}`}
    >
      <p
        role="status"
        data-testid="exploring-status"
        className="text-[13px] font-semibold text-black/60"
      >
        {EXPLORING}
        {request ? <span className="sr-only"> {request}</span> : null}
      </p>
      {request && (
        <p
          aria-hidden
          data-testid="exploring-request"
          className="mt-1 text-[17px] font-semibold break-words text-[#111] sm:text-[20px]"
        >
          “{request}”
        </p>
      )}
      <ul
        aria-hidden
        className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {Array.from({ length: cards }, (_, i) => (
          <li
            key={i}
            data-testid="exploring-card"
            className="overflow-hidden rounded-2xl bg-white ring-1 ring-black/10"
          >
            <div className={`${shape} aspect-[16/10] w-full rounded-none`} />
            <div className="space-y-2 p-4">
              <div className={`${shape} h-5 w-3/4`} />
              <div className={`${shape} h-3.5 w-full`} />
              <div className={`${shape} h-3.5 w-2/3`} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A timeout or an error, with the request kept and a way to try again. */
export function SearchFailure({
  reason,
  request,
  onRetry,
  onDismiss,
  className = "",
}: {
  readonly reason: SearchFailureReason;
  readonly request?: string | undefined;
  readonly onRetry: () => void;
  readonly onDismiss?: () => void;
  readonly className?: string;
}) {
  return (
    <section
      role="alert"
      data-testid="search-failure"
      className={`rounded-2xl bg-red-50 p-4 text-[#111] ring-1 ring-red-200 sm:p-6 ${className}`}
    >
      <p className="text-[17px] font-semibold">
        {reason === "timeout"
          ? "That is taking longer than it should."
          : "That did not work."}
      </p>
      {request && (
        <p className="mt-1 text-[14px] break-words text-black/65">
          Your request is kept: “{request}”
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          data-testid="search-retry"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center rounded-full bg-[#111] px-5 text-[14px] font-semibold text-white"
        >
          Try again
        </button>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex min-h-11 items-center rounded-full px-5 text-[14px] font-semibold ring-1 ring-black/25 ring-inset"
          >
            Dismiss
          </button>
        )}
      </div>
    </section>
  );
}
