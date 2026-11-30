"use client";

import { ExternalLink, MonitorPlay } from "lucide-react";
import { useCallback, useMemo } from "react";
import {
  SERVICES,
  isServiceId,
  serviceOf,
  type Service,
  type ServiceId,
} from "@/domain/christmas/streaming/services";
import { KIND_LABEL, KIND_ORDER } from "@/domain/christmas/streaming/model";
import type { OfferKind } from "@/domain/christmas/streaming/model";
import { useStored } from "../stored";

export const SERVICES_KEY = "passport.christmas.services";

/** The services this visitor says they have, kept on this device. */
export function useMyServices() {
  const [raw, write] = useStored(SERVICES_KEY, "local");
  const mine = useMemo<ServiceId[]>(() => {
    try {
      const v: unknown = JSON.parse(raw ?? "[]");
      return Array.isArray(v) ? v.filter(isServiceId) : [];
    } catch {
      return [];
    }
  }, [raw]);
  const toggle = useCallback(
    (id: ServiceId) =>
      write(
        JSON.stringify(
          mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id],
        ),
      ),
    [mine, write],
  );
  return { mine, toggle };
}

export interface WatchOffer {
  readonly kind: OfferKind;
  readonly provider: string;
}

/**
 * **Where to watch, in Canada — and the only door out.**
 *
 * What is stated comes from a dated, checked Canadian listing (passed in,
 * already vetted for age) or, when there is none, from nothing: the panel
 * says it could not confirm and does not guess. The visitor's own services
 * are chips they set once; the button for each says **Watch on** where that
 * service is listed for this film and **Search** where it is not known, and it
 * is the one place this page leaves Go Have A Day. No aggregator is linked.
 */
export function WatchPanel({
  title,
  status,
  offers,
  checked,
  tone = "light",
}: {
  readonly title: string;
  readonly status: "offers" | "none" | "unknown";
  readonly offers: readonly WatchOffer[];
  /** "Checked Nov 24", or undefined when never checked. */
  readonly checked?: string;
  readonly tone?: "light" | "dark";
}) {
  const { mine, toggle } = useMyServices();
  const listed = (s: Service) =>
    offers.some((o) => serviceOf(o.provider)?.id === s.id);
  const others = [
    ...new Set(
      offers.filter((o) => !serviceOf(o.provider)).map((o) => o.provider),
    ),
  ];
  const dark = tone === "dark";
  return (
    <section
      aria-label="Where to watch in Canada"
      data-testid="watch-panel"
      data-status={status}
      className={`rounded-3xl p-5 ${dark ? "bg-white/10 text-white ring-1 ring-white/20" : "bg-[#f6f1e6] text-[#082319]"}`}
    >
      <h2 className="flex items-center gap-2 text-xl font-extrabold">
        <MonitorPlay className="h-5 w-5" aria-hidden />
        Where to watch in Canada
      </h2>

      {status === "offers" ? (
        <div className="mt-2 space-y-2" data-testid="offers">
          {KIND_ORDER.map((kind) => {
            const names = [
              ...new Set(
                offers.filter((o) => o.kind === kind).map((o) => o.provider),
              ),
            ];
            if (!names.length) return null;
            return (
              <p
                key={kind}
                data-testid={`offers-${kind}`}
                className="text-base"
              >
                <span className="font-bold">{KIND_LABEL[kind].heading}: </span>
                {names.join(", ")}
              </p>
            );
          })}
        </div>
      ) : status === "none" ? (
        <p className="mt-2 text-base" data-testid="none-note">
          No Canadian streaming, rental or purchase is listed for this film.
        </p>
      ) : (
        <p className="mt-2 text-base" data-testid="unknown-note">
          We couldn&apos;t confirm where {title} is on in Canada right now, so
          we won&apos;t say. Pick your services below and look on the ones you
          have.
        </p>
      )}
      <p className="mt-1 text-xs opacity-75" data-testid="checked-line">
        {checked
          ? checked
          : "Not checked yet — availability changes by the week."}
      </p>

      <h3 className="mt-4 text-sm font-bold tracking-wide uppercase opacity-80">
        Your services
      </h3>
      <div
        className="mt-2 flex flex-wrap gap-2"
        role="group"
        aria-label="Your streaming services"
      >
        {SERVICES.map((s) => {
          const on = mine.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              data-testid={`service-${s.id}`}
              onClick={() => toggle(s.id)}
              className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold ${
                on
                  ? "bg-[#0f3b2b] text-white"
                  : dark
                    ? "bg-white/10 text-white ring-1 ring-white/30"
                    : "bg-white text-[#082319] ring-1 ring-black/10 hover:ring-black/30"
              } ${on && dark ? "!bg-[#ffd98a] !text-[#082319]" : ""}`}
            >
              {on ? "✓ " : ""}
              {s.name}
            </button>
          );
        })}
      </div>
      {others.length > 0 && (
        <p className="mt-2 text-sm" data-testid="other-services">
          Also listed: {others.join(", ")}.
        </p>
      )}

      {mine.length === 0 ? (
        <p className="mt-3 text-sm opacity-85" data-testid="pick-services">
          Tell us which you have. We&apos;ll keep it on this phone, and
          you&apos;ll only leave when you choose to watch.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2" data-testid="watch-on">
          {SERVICES.filter((s) => mine.includes(s.id)).map((s) => {
            const yes = listed(s);
            return (
              <li key={s.id}>
                <a
                  href={s.search(title)}
                  target="_blank"
                  rel="noreferrer"
                  data-testid={`watch-on-${s.id}`}
                  data-listed={yes}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#b3242f] px-5 text-base font-bold text-white hover:brightness-110"
                >
                  {yes ? `Watch on ${s.name}` : `Search ${s.name}`}
                  <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {mine.length > 0 && (
        <p className="mt-2 text-xs opacity-75">
          &ldquo;Search&rdquo; opens that service&apos;s own page for the title.
          It is a search, not a promise the film is there.
        </p>
      )}
    </section>
  );
}
