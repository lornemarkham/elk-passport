import type { Out } from "@/domain/railjam/operations";
import type { RailEvent, ScoreEntry } from "@/domain/railjam/types";

/** Run an organizer operation on the event and say what happened. Returns true on success. */
export type Run = (
  f: (e: RailEvent, now: string, log: ScoreEntry[]) => Out,
  ok?: string,
) => boolean;

/** Today as `YYYY-MM-DD` on the organizer's own clock. */
export const todayISO = (): string => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export interface TabProps {
  readonly event: RailEvent;
  readonly run: Run;
  readonly log: ScoreEntry[];
}

/** The Dashboard can send the organizer to another tab. */
export interface DashboardProps extends TabProps {
  readonly go: (tab: import("@/domain/railjam/manage").ManageTab) => void;
}
