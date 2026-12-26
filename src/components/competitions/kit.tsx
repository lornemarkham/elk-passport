"use client";

import type { ReactNode } from "react";
import { type Competition, type Status } from "@/domain/competitions/types";

/** The poster palette Sesh Wars already wears (see `/snow/sesh-wars` layout). */
export const INK = "#1d1c1a";

export function Card({
  children,
  className = "",
  testId,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={`rounded-2xl border-[3px] border-[#2b2a27] bg-[#efe6cf] p-4 text-[#1d1c1a] shadow-[4px_4px_0_#2b2a27] sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function Btn({
  children,
  onClick,
  kind = "primary",
  disabled,
  type = "button",
  testId,
}: {
  children: ReactNode;
  onClick?: () => void;
  kind?: "primary" | "ghost" | "danger";
  disabled?: boolean;
  type?: "button" | "submit";
  testId?: string;
}) {
  const tone =
    kind === "primary"
      ? "bg-[#c8641e] text-white border-[#2b2a27]"
      : kind === "danger"
        ? "bg-[#a8322d] text-white border-[#2b2a27]"
        : "bg-transparent text-[#1d1c1a] border-[#2b2a27]";
  return (
    <button
      type={type}
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center rounded-full border-2 px-5 text-sm font-extrabold uppercase disabled:opacity-40 ${tone}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="block text-xs font-extrabold tracking-wider uppercase">
        {label}
      </span>
      {children}
      {hint ? <span className="block text-xs opacity-70">{hint}</span> : null}
    </label>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-lg border-2 border-[#2b2a27] bg-white px-3 py-2 text-base text-[#1d1c1a]";

export function Say({
  error,
  ok,
}: {
  error?: string | null;
  ok?: string | null;
}) {
  if (error)
    return (
      <p
        role="alert"
        className="rounded-lg bg-[#a8322d] px-3 py-2 text-sm font-bold text-white"
      >
        {error}
      </p>
    );
  if (ok)
    return (
      <p
        role="status"
        className="rounded-lg bg-[#4b5320] px-3 py-2 text-sm font-bold text-white"
      >
        {ok}
      </p>
    );
  return null;
}

const STATUS_WORDS: Record<Status, string> = {
  draft: "Draft",
  proposed: "Proposed",
  approved: "Approved",
  open: "Registration open",
  live: "Live",
  complete: "Finished",
  cancelled: "Cancelled",
};

/**
 * The label that keeps a proposal from passing as an announcement. A demo or
 * proposed event always says so, in words, wherever it appears.
 */
export function StatusBadge({
  c,
}: {
  c: Pick<Competition, "status" | "demo">;
}) {
  const proposed = c.status === "proposed" || c.status === "draft";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`rounded-full border-2 border-[#2b2a27] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${
          proposed
            ? "bg-[#f3c969]"
            : c.status === "cancelled"
              ? "bg-[#a8322d] text-white"
              : "bg-[#4b5320] text-white"
        }`}
      >
        {STATUS_WORDS[c.status]}
      </span>
      {c.demo ? (
        <span className="rounded-full border-2 border-[#2b2a27] bg-white px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase">
          Demo · not a real event
        </span>
      ) : null}
    </span>
  );
}

export function dateWords(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "Date to be set";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const titleCase = (s: string) =>
  s.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
