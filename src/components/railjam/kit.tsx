"use client";

import Link from "next/link";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import QRCode from "qrcode";
import { brandOf } from "@/domain/railjam/types";
import type { RailEvent } from "@/domain/railjam/types";
import { useRailJam } from "./store";

export const rjBase = "/rail-jam";

const noop = () => () => {};
/** The site's origin in the browser; empty while rendering on the server. */
export const useOrigin = () =>
  useSyncExternalStore(
    noop,
    () => window.location.origin,
    () => "",
  );

/** Resort colours as CSS variables on one wrapper; everything below reads them. */
export function themeStyle(resortId: string): CSSProperties {
  const b = brandOf(resortId);
  return {
    "--rj-accent": b.accent,
    "--rj-deep": b.deep,
    "--rj-tint": b.tint,
  } as CSSProperties;
}

/**
 * Pages opened once keep working with no signal (M2283): `rail-jam-sw.js`,
 * scoped to /rail-jam. Production builds only, so a dev server's unhashed
 * chunks are never cached.
 */
function useOfflineShell() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/rail-jam-sw.js", { scope: rjBase })
      .catch(() => {});
  }, []);
}

export function Page({
  resortId = "silverstar",
  event,
  children,
  nav,
  wide,
}: {
  resortId?: string;
  event?: Pick<
    RailEvent,
    "id" | "title" | "demo" | "resortId" | "date" | "status"
  > | null;
  children: ReactNode;
  nav?:
    | "spectator"
    | "organizer"
    | "judge"
    | "rider"
    | "register"
    | "hub"
    | "event"
    | "checkin"
    | "feedback";
  wide?: boolean;
}) {
  useOfflineShell();
  const brand = brandOf(event?.resortId ?? resortId);
  const id = event?.id;
  const links = id
    ? [
        ["spectator", "Live", `${rjBase}/${id}`],
        ["event", "Event page", `${rjBase}/${id}/event`],
        ["register", "Register", `${rjBase}/${id}/register`],
        ["judge", "Judges", `${rjBase}/${id}/judge`],
        ["organizer", "Organizer", `${rjBase}/${id}/organize`],
      ]
    : [];
  return (
    <div
      data-testid="rj-page"
      style={themeStyle(event?.resortId ?? resortId)}
      className="min-h-screen bg-[#f4f6f9] pt-14 text-[#14202e]"
    >
      <header className="text-white" style={{ background: "var(--rj-deep)" }}>
        <div
          className={`mx-auto flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 ${wide ? "max-w-6xl" : "max-w-4xl"}`}
        >
          <Link
            href={rjBase}
            className="flex min-h-11 items-center gap-2 font-extrabold tracking-tight"
          >
            <span
              aria-hidden
              className="inline-block h-7 w-7 rounded-md"
              style={{ background: "var(--rj-accent)" }}
            />
            <span>
              {brand.mountain}{" "}
              <span className="font-medium opacity-80">{brand.tagline}</span>
            </span>
          </Link>
          <nav
            aria-label="Rail jam sections"
            className="ml-auto flex flex-wrap gap-1 text-sm"
          >
            {links.map(([k, label, href]) => (
              <Link
                key={k}
                href={href!}
                aria-current={nav === k ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-full px-3 font-semibold ${nav === k ? "bg-white text-[#14202e]" : "text-white/85 hover:bg-white/10"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        {event?.demo ? (
          <p
            data-testid="rj-demo-banner"
            className="px-4 py-2 text-center text-xs font-bold tracking-wide uppercase"
            style={{ background: "var(--rj-accent)" }}
          >
            Demonstration · fictional riders, judges and sponsors · not an
            announced event · not endorsed by {brand.mountain}
          </p>
        ) : null}
      </header>
      <main
        className={`mx-auto space-y-5 px-4 py-6 ${wide ? "max-w-6xl" : "max-w-4xl"}`}
      >
        {children}
      </main>
      <footer className="mx-auto max-w-4xl px-4 pb-10 text-xs text-[#14202e]/80">
        Event software by Go Have a Day · Sesh Wars. Resort colours are
        demonstration styling only: no resort logo is used, and nothing here
        states or implies that {brand.mountain} has agreed to host, sponsor or
        endorse an event.
      </footer>
    </div>
  );
}

export function Card({
  children,
  className = "",
  title,
  testId,
  id,
  aside,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
  testId?: string;
  /** An anchor other pages can link to (`#id`). */
  id?: string;
  aside?: ReactNode;
}) {
  return (
    <section
      data-testid={testId}
      id={id}
      className={`rounded-2xl border border-[#d5dde8] bg-white p-4 shadow-sm sm:p-5 ${className}`}
    >
      {title || aside ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title ? (
            <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
          ) : (
            <span />
          )}
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Btn({
  children,
  onClick,
  href,
  kind = "primary",
  disabled,
  testId,
  type = "button",
  small,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  kind?: "primary" | "ghost" | "danger" | "dark";
  disabled?: boolean;
  testId?: string;
  type?: "button" | "submit";
  small?: boolean;
}) {
  const tone =
    kind === "primary"
      ? "text-white border-transparent"
      : kind === "dark"
        ? "bg-[#14202e] text-white border-transparent"
        : kind === "danger"
          ? "bg-[#b3261e] text-white border-transparent"
          : "bg-white text-[#14202e] border-[#b9c4d3]";
  const cls = `inline-flex ${small ? "min-h-11 px-4 text-sm" : "min-h-11 px-5 text-sm"} items-center justify-center rounded-full border font-bold disabled:opacity-40 ${tone}`;
  const style =
    kind === "primary" ? { background: "var(--rj-accent)" } : undefined;
  if (href)
    return (
      <Link href={href} data-testid={testId} className={cls} style={style}>
        {children}
      </Link>
    );
  return (
    <button
      type={type}
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className={cls}
      style={style}
    >
      {children}
    </button>
  );
}

export const inputCls =
  "min-h-11 w-full rounded-lg border border-[#b9c4d3] bg-white px-3 py-2 text-base";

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
      <span className="block text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="block text-xs text-[#14202e]/80">{hint}</span>
      ) : null}
    </label>
  );
}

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
        className="rounded-lg bg-[#b3261e] px-3 py-2 text-sm font-semibold text-white"
      >
        {error}
      </p>
    );
  if (ok)
    return (
      <p
        role="status"
        className="rounded-lg bg-[#1b6b3a] px-3 py-2 text-sm font-semibold text-white"
      >
        {ok}
      </p>
    );
  return null;
}

export function Chip({
  children,
  tone = "plain",
}: {
  children: ReactNode;
  tone?: "plain" | "live" | "warn" | "ok" | "accent";
}) {
  const t =
    tone === "live"
      ? "bg-[#b3261e] text-white"
      : tone === "warn"
        ? "bg-[#fff1c7] text-[#6b4b00]"
        : tone === "ok"
          ? "bg-[#d8f1e0] text-[#17532e]"
          : tone === "accent"
            ? "text-white"
            : "bg-[#e7ecf3] text-[#14202e]";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide uppercase ${t}`}
      style={tone === "accent" ? { background: "var(--rj-accent)" } : undefined}
    >
      {children}
    </span>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly (readonly [T, string])[];
  value: T;
  onChange: (t: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto rounded-full bg-[#e7ecf3] p-1"
    >
      {tabs.map(([k, l]) => (
        <button
          key={k}
          role="tab"
          aria-selected={value === k}
          data-testid={`tab-${k}`}
          onClick={() => onChange(k)}
          className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ${value === k ? "bg-white shadow" : "text-[#14202e]/90"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

/** A QR code drawn in the browser, for whatever host this is. No app to install. */
export function Qr({
  path,
  size = 168,
  label,
}: {
  path: string;
  size?: number;
  label: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const origin = useOrigin();
  const url = origin ? `${origin}${path}` : "";
  useEffect(() => {
    const full = `${window.location.origin}${path}`;
    QRCode.toDataURL(full, {
      margin: 1,
      width: size * 2,
      errorCorrectionLevel: "M",
    })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [path, size]);
  return (
    <figure
      data-testid="rj-qr"
      className="flex flex-col items-center gap-2 text-center"
    >
      <div
        className="rounded-xl border border-[#d5dde8] bg-white p-2"
        style={{ width: size + 18, height: size + 18 }}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`QR code: ${label}`} width={size} height={size} />
        ) : (
          <div className="h-full w-full rounded-lg bg-[#e7ecf3]" />
        )}
      </div>
      <figcaption className="max-w-[220px] text-xs break-all text-[#14202e]/80">
        <strong className="block text-[#14202e]">{label}</strong>
        {url.replace(/^https?:\/\//, "")}
      </figcaption>
    </figure>
  );
}

/** A highlight's poster frame, drawn: the pilot ships no photographs of anyone. */
export function Poster({
  hue,
  title,
  className = "",
}: {
  hue: number;
  title: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 320 180"
      role="img"
      aria-label={`Highlight frame: ${title}`}
      className={`w-full rounded-xl ${className}`}
    >
      <defs>
        <linearGradient id={`g${hue}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 60% 28%)`} />
          <stop offset="1" stopColor={`hsl(${(hue + 40) % 360} 70% 52%)`} />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill={`url(#g${hue})`} />
      <path
        d="M0 140 L120 118 L320 150 L320 180 L0 180Z"
        fill="rgba(255,255,255,.18)"
      />
      <rect
        x="86"
        y="108"
        width="150"
        height="9"
        rx="3"
        fill="rgba(255,255,255,.85)"
        transform="rotate(-6 160 112)"
      />
      <circle cx="160" cy="62" r="22" fill="rgba(255,255,255,.9)" />
      <path d="M160 40 l13 22 -13 -6 -13 6z" fill="rgba(0,0,0,.25)" />
      <circle cx="160" cy="90" r="16" fill="rgba(255,255,255,.95)" />
      <path
        d="M150 90 l22 0 -22 14z"
        fill={`hsl(${hue} 60% 28%)`}
        transform="translate(-1,-7) scale(.8)"
      />
    </svg>
  );
}

/** Judges' connection: online, offline, or N waiting to send. */
export function SyncChip() {
  const { outbox, offline, state, syncNow } = useRailJam();
  const n = outbox.length;
  const off = offline || state.lastError;
  return (
    <button
      type="button"
      data-testid="rj-sync"
      data-pending={n}
      data-offline={off ? "1" : "0"}
      onClick={() => void syncNow()}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-xs font-extrabold ${off ? "bg-[#fff1c7] text-[#6b4b00]" : n ? "bg-[#dbe9ff] text-[#0b3a7a]" : "bg-[#d8f1e0] text-[#17532e]"}`}
    >
      <span
        aria-hidden
        className={`h-2 w-2 rounded-full ${off ? "bg-[#d99a00]" : n ? "bg-[#2f7fd1]" : "bg-[#1b6b3a]"}`}
      />
      {off
        ? n
          ? `Offline · ${n} saved on this phone`
          : "Offline"
        : n
          ? `Sending ${n}…`
          : "All scores synced"}
    </button>
  );
}

export function dateWords(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "Date to be set";
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-CA", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const fmt = (n: number) => n.toFixed(1);
export const sportWord = (s: string) => (s === "ski" ? "Ski" : "Snowboard");

/** Wait for the store to hydrate; nothing real is drawn on the server. */
export function Loading({ what = "event" }: { what?: string }) {
  return (
    <p
      role="status"
      className="rounded-xl bg-white p-6 text-center text-sm text-[#14202e]/80"
    >
      Loading the {what}…
    </p>
  );
}

export function NotFound({ what }: { what: string }) {
  return (
    <Card title={`We couldn't find that ${what}`}>
      <p className="mb-3 text-sm">
        This demonstration keeps its events on this device. If you cleared the
        browser, start again from the front door.
      </p>
      <Btn href={rjBase}>Back to the rail jam hub</Btn>
    </Card>
  );
}
