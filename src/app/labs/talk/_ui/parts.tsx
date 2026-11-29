"use client";

import { useState } from "react";

import type {
  Card,
  CardDetail,
  CompareRow,
  PlanView,
} from "@/lib/converse/respond";
import type { Action } from "@/lib/converse/actions";
import { StopsMap } from "@/components/adventures/journey/StopsMap";

/**
 * The Lab's pieces. Every button here sends one of the shared actions
 * (`lib/converse/actions.ts`) — the same ones the words become — so a tap
 * and a sentence can never disagree about what "save" means.
 */
export type Send = (action: Action) => void;

const ROLE_TINT: Readonly<Record<string, string>> = {
  meal: "from-[#5b2a1d] to-[#c0612b]",
  treat: "from-[#3b2418] to-[#a46a3c]",
  drink: "from-[#2b1b33] to-[#7a3e68]",
  outside: "from-[#12322b] to-[#3f7d5c]",
  do: "from-[#1b2540] to-[#4f6db0]",
  stay: "from-[#2d2d2d] to-[#6b6b6b]",
};
const ROLE_WORD: Readonly<Record<string, string>> = {
  meal: "Eat",
  treat: "Warm & sweet",
  drink: "Drink",
  outside: "Outside",
  do: "Do",
  stay: "Stay",
};

/** A picture of the thing itself, or the honest text treatment. */
export function Picture({
  card,
  className,
  eager,
}: {
  card: Card;
  className: string;
  eager?: boolean;
}) {
  // A picture Atlas points at that will not load gets the text treatment,
  // never a broken-image icon.
  const [failed, setFailed] = useState<string | null>(null);
  if (card.image && failed !== card.image.src)
    return (
      <div className={`overflow-hidden bg-black/30 ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Atlas-hosted, outside the Next image pipeline */}
        <img
          src={card.image.src}
          alt={card.image.alt ?? ""}
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(card.image!.src)}
          className="talk-drift h-full w-full object-cover"
        />
      </div>
    );
  return (
    <div
      className={`flex items-end bg-gradient-to-br p-4 ${ROLE_TINT[card.role] ?? ROLE_TINT.do} ${className}`}
      aria-hidden
    >
      <span className="text-[11px] font-semibold tracking-[0.18em] text-white/70 uppercase">
        {ROLE_WORD[card.role] ?? "Do"} ·{" "}
        {card.image ? "photo didn’t load" : "no photo in Atlas yet"}
      </span>
    </div>
  );
}

export function CardRail({
  cards,
  saved,
  planIds,
  hasPlan,
  send,
}: {
  cards: readonly Card[];
  saved: ReadonlySet<string>;
  planIds: ReadonlySet<string>;
  hasPlan: boolean;
  send: Send;
}) {
  return (
    <ol
      data-testid="talk-cards"
      className="talk-rail -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4"
    >
      {cards.map((card, i) => (
        <li
          key={card.id}
          data-testid="talk-card"
          className="talk-in w-[78vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <article className="flex h-full flex-col overflow-hidden rounded-3xl bg-white text-[#16181d] shadow-[0_18px_40px_-18px_rgba(0,0,0,.6)]">
            <button
              type="button"
              onClick={() => send({ kind: "explore", id: card.id })}
              className="relative block text-left"
              aria-label={`Details: ${card.title}`}
            >
              <Picture
                card={card}
                className="aspect-[4/3] w-full"
                eager={i < 2}
              />
              <span className="absolute top-3 left-3 grid h-8 w-8 place-items-center rounded-full bg-white/95 text-sm font-bold shadow">
                {i + 1}
              </span>
              {card.distance && (
                <span className="absolute right-3 bottom-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                  {card.distance}
                </span>
              )}
            </button>
            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <h3 className="text-lg leading-snug font-semibold">
                {card.title}
              </h3>
              <p className="text-xs text-black/50">
                {[card.subtype ?? card.kind, card.where]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {card.when && (
                <p className="text-sm font-medium text-[#9a3d14]">
                  {card.when}
                </p>
              )}
              {card.reasons[0] && (
                <p className="text-sm text-black/75">{card.reasons[0]}</p>
              )}
              {card.caveat && (
                <p className="text-xs text-[#8a5a00]">⚠︎ {card.caveat}</p>
              )}
              <div className="mt-auto flex flex-wrap gap-2 pt-3">
                <CardButton
                  onClick={() =>
                    send(
                      saved.has(card.id)
                        ? { kind: "remove", id: card.id }
                        : { kind: "save", id: card.id },
                    )
                  }
                  pressed={saved.has(card.id)}
                  testId="talk-save"
                >
                  {saved.has(card.id) ? "♥ Saved" : "♡ Save"}
                </CardButton>
                <a
                  href={card.directions}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-black/10 px-3 py-1.5 text-sm font-medium"
                >
                  Directions
                </a>
                {!planIds.has(card.id) && (
                  <CardButton
                    onClick={() =>
                      send(
                        hasPlan
                          ? {
                              kind: "modify-plan",
                              said: "add it",
                              add: card.id,
                            }
                          : { kind: "build-plan", ids: [card.id] },
                      )
                    }
                  >
                    + Plan
                  </CardButton>
                )}
              </div>
            </div>
          </article>
        </li>
      ))}
    </ol>
  );
}

function CardButton({
  children,
  onClick,
  pressed,
  testId,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pressed?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...(pressed !== undefined ? { "aria-pressed": pressed } : {})}
      {...(testId ? { "data-testid": testId } : {})}
      className={`rounded-full px-3 py-1.5 text-sm font-medium ${
        pressed
          ? "bg-[#c2410c] text-white"
          : "border border-black/10 bg-white text-[#16181d]"
      }`}
    >
      {children}
    </button>
  );
}

export function Sheet({
  title,
  onClose,
  children,
  testId,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
      />
      <div
        data-testid={testId}
        className="talk-sheet relative max-h-[88svh] w-full max-w-2xl overflow-y-auto rounded-t-[28px] bg-white pb-[170px] text-[#16181d] shadow-2xl sm:rounded-[28px]"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-lg shadow"
          aria-label="Close"
        >
          ×
        </button>
        {children}
      </div>
    </div>
  );
}

export function FocusSheet({
  card,
  saved,
  hasPlan,
  others,
  send,
}: {
  card: CardDetail;
  saved: boolean;
  hasPlan: boolean;
  others: readonly Card[];
  send: Send;
}) {
  const other = others.find((c) => c.id !== card.id);
  return (
    <Sheet
      title={card.title}
      onClose={() => send({ kind: "close", what: "explore" })}
      testId="talk-focus"
    >
      <Picture card={card} className="aspect-[16/10] w-full" eager />
      <div className="space-y-4 p-5">
        <div>
          <h2 className="text-2xl leading-tight font-semibold">{card.title}</h2>
          <p className="mt-1 text-sm text-black/55">
            {[card.subtype ?? card.kind, card.where, card.distance]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {card.when && (
            <p className="mt-1 font-medium text-[#9a3d14]">{card.when}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <CardButton
            onClick={() =>
              send(
                saved
                  ? { kind: "remove", id: card.id }
                  : { kind: "save", id: card.id },
              )
            }
            pressed={saved}
            testId="talk-focus-save"
          >
            {saved ? "♥ Saved" : "♡ Save"}
          </CardButton>
          <a
            href={card.directions}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full bg-[#16181d] px-3 py-1.5 text-sm font-medium text-white"
          >
            Directions
          </a>
          <CardButton
            onClick={() =>
              send(
                hasPlan
                  ? { kind: "modify-plan", said: "add it", add: card.id }
                  : { kind: "build-plan", ids: [card.id] },
              )
            }
          >
            {hasPlan ? "+ Add to plan" : "Build a plan around it"}
          </CardButton>
          {other && (
            <CardButton
              onClick={() =>
                send({ kind: "compare", ids: [card.id, other.id] })
              }
            >
              Compare with{" "}
              {other.title.length > 18
                ? `${other.title.slice(0, 17)}…`
                : other.title}
            </CardButton>
          )}
        </div>
        {(card.description ?? card.blurb) && (
          <p className="leading-relaxed text-black/80">
            {card.description ?? card.blurb}
          </p>
        )}
        {card.reasons.length > 0 && (
          <ul className="space-y-1 text-sm text-black/70">
            {card.reasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
        )}
        {card.caveat && (
          <p className="text-sm text-[#8a5a00]">⚠︎ {card.caveat}</p>
        )}
        {card.facts.length > 0 && (
          <dl className="grid gap-2 rounded-2xl bg-black/[0.04] p-4 text-sm">
            {card.facts.map((f) => (
              <div key={`${f.label}${f.value}`}>
                <dt className="text-xs font-semibold tracking-wide text-black/45 uppercase">
                  {f.label}
                </dt>
                <dd>{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {card.facts.length === 0 && (
          <p className="text-sm text-black/50">
            Atlas holds no hours or prices for this one — check before you go.
          </p>
        )}
        {card.nearby.length > 0 && (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Close by</h3>
            <ul className="grid grid-cols-2 gap-2">
              {card.nearby.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => send({ kind: "explore", id: n.id })}
                    className="w-full overflow-hidden rounded-2xl border border-black/10 text-left"
                  >
                    <Picture card={n} className="aspect-[16/9] w-full" />
                    <span className="block p-2 text-sm leading-tight font-medium">
                      {n.title}
                    </span>
                    <span className="block px-2 pb-2 text-xs text-black/50">
                      {n.reasons[0]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <a
          href={card.href}
          className="block text-sm font-medium text-[#c2410c] underline"
        >
          Open the full page for {card.title}
        </a>
      </div>
    </Sheet>
  );
}

export function CompareSheet({
  rows,
  saved,
  send,
}: {
  rows: readonly CompareRow[];
  saved: ReadonlySet<string>;
  send: Send;
}) {
  const labels = [...new Set(rows.flatMap((r) => r.facts.map((f) => f.label)))];
  return (
    <Sheet
      title="Side by side"
      onClose={() => send({ kind: "close", what: "compare" })}
      testId="talk-compare"
    >
      <div className="p-5">
        <h2 className="mb-4 text-xl font-semibold">Side by side</h2>
        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))`,
          }}
        >
          {rows.map((r) => (
            <div key={r.card.id} className="min-w-0">
              <Picture
                card={r.card}
                className="aspect-square w-full rounded-2xl"
              />
              <h3 className="mt-2 leading-tight font-semibold">
                {r.card.title}
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <CardButton
                  onClick={() =>
                    send(
                      saved.has(r.card.id)
                        ? { kind: "remove", id: r.card.id }
                        : { kind: "save", id: r.card.id },
                    )
                  }
                  pressed={saved.has(r.card.id)}
                >
                  {saved.has(r.card.id) ? "♥" : "♡"}
                </CardButton>
                <CardButton
                  onClick={() => send({ kind: "explore", id: r.card.id })}
                >
                  More
                </CardButton>
              </div>
            </div>
          ))}
          {labels.map((label) =>
            rows.map((r) => (
              <div
                key={`${label}-${r.card.id}`}
                className="min-w-0 border-t border-black/10 pt-2 text-sm"
              >
                <p className="text-[10px] font-semibold tracking-wide text-black/40 uppercase">
                  {label}
                </p>
                <p className="break-words">
                  {r.facts.find((f) => f.label === label)?.value ?? "—"}
                </p>
              </div>
            )),
          )}
        </div>
      </div>
    </Sheet>
  );
}

export function PlanPanel({ plan, send }: { plan: PlanView; send: Send }) {
  const pins = plan.stops.flatMap((s, i) =>
    s.card.at ? [{ n: i + 1, name: s.card.title, at: s.card.at }] : [],
  );
  return (
    <section
      data-testid="talk-plan"
      className="talk-in overflow-hidden rounded-[28px] bg-white text-[#16181d] shadow-[0_24px_60px_-24px_rgba(0,0,0,.7)]"
    >
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[#c2410c] uppercase">
            Your plan{plan.startsFrom ? ` · from ${plan.startsFrom}` : ""}
          </p>
          <h2 className="mt-1 text-xl leading-tight font-semibold">
            {plan.title}
          </h2>
          <p className="mt-1 text-sm text-black/60">{plan.opening}</p>
        </div>
        <button
          type="button"
          onClick={() => send({ kind: "close", what: "plan" })}
          className="shrink-0 rounded-full border border-black/10 px-3 py-1 text-sm"
        >
          Close
        </button>
      </div>
      {plan.warnings.length > 0 && (
        <ul className="mx-5 mb-3 space-y-1 rounded-2xl bg-[#fff4e5] p-3 text-sm text-[#7a4a00]">
          {plan.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
      {pins.length > 0 && (
        <StopsMap
          pins={pins}
          missing={plan.stops.length - pins.length}
          tone="#c2410c"
          className="h-[220px] sm:h-[300px]"
        />
      )}
      <ol className="space-y-0 px-5 pt-4 pb-2">
        {plan.stops.map((s, i) => (
          <li
            key={s.card.id}
            data-testid="talk-plan-stop"
            className="relative flex gap-3 pb-5"
          >
            <div className="flex flex-col items-center">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c2410c] text-sm font-bold text-white">
                {i + 1}
              </span>
              {i < plan.stops.length - 1 && (
                <span className="mt-1 w-px flex-1 bg-black/15" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-black/45">
                {s.arrive
                  ? `${plan.timesAbout ? "About " : ""}${s.arrive} – ${s.leave}`
                  : `${s.minutes} min`}
                {s.kept ? " · your pick" : ""}
              </p>
              <button
                type="button"
                onClick={() => send({ kind: "explore", id: s.card.id })}
                className="text-left text-lg leading-snug font-semibold underline-offset-2 hover:underline"
              >
                {s.card.title}
              </button>
              <p className="text-sm text-black/65">{s.because}</p>
              {[s.open, s.hours, s.cost].filter(Boolean).map((line) => (
                <p key={line} className="text-xs text-black/50">
                  {line}
                </p>
              ))}
              <div className="mt-2 flex flex-wrap gap-2">
                <a
                  href={s.card.directions}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-black/10 px-3 py-1 text-xs font-medium"
                >
                  Directions
                </a>
                <button
                  type="button"
                  onClick={() =>
                    send({
                      kind: "modify-plan",
                      said: `swap the ${ORD[i]} stop`,
                    })
                  }
                  className="rounded-full border border-black/10 px-3 py-1 text-xs font-medium"
                >
                  Swap
                </button>
                {plan.stops.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      send({
                        kind: "modify-plan",
                        said: `remove the ${ORD[i]} stop`,
                      })
                    }
                    className="rounded-full border border-black/10 px-3 py-1 text-xs font-medium"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="space-y-2 border-t border-black/10 p-5 text-sm">
        {plan.home && (
          <p className="font-medium">
            Home {plan.timesAbout ? "about " : ""}
            {plan.home}.
          </p>
        )}
        {plan.verdict && <p className="text-[#7a4a00]">{plan.verdict}</p>}
        {plan.timesAbout && (
          <p className="text-xs text-black/50">
            Times are the plan&apos;s allowance for each drive, not a routed
            estimate.
          </p>
        )}
        {plan.unknowns.map((u) => (
          <p key={u} className="text-xs text-black/50">
            {u}
          </p>
        ))}
        <a
          href={plan.dayBuilderHref}
          className="inline-block rounded-full bg-[#16181d] px-4 py-2 font-medium text-white"
        >
          Open in the Day Builder — print, keep, share
        </a>
      </div>
    </section>
  );
}

const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"];
