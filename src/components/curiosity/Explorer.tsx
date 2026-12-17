"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Hammer,
  Mountain,
  Palette,
  Utensils,
  Telescope,
  Users,
  Check,
  Plus,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import {
  IDEAS,
  KINDS,
  SHELVES,
  WHO_LABEL,
  type Idea,
  type KindKey,
  type ShelfKey,
  type Who,
} from "@/domain/curiosity/catalogue";
import { add, remove, shelvesHolding } from "@/domain/curiosity/shelves";
import { useBoards } from "@/lib/curiosity/boardsStore";
import { sizedImage, THUMB_WIDTHS } from "@/lib/media/sizedImage";
import { SuggestSomething } from "@/components/contributions/SuggestSomething";
import { CuriosityNav } from "./CuriosityNav";
import type { AtlasCard, IdeaCard } from "./types";

const ICON: Record<KindKey, LucideIcon> = {
  skills: Hammer,
  outdoors: Mountain,
  making: Palette,
  food: Utensils,
  curious: Telescope,
  together: Users,
};

const WHOS = Object.keys(WHO_LABEL) as Who[];

function Thumb({ card }: { card: AtlasCard }) {
  const [broken, setBroken] = useState(false);
  if (!card.picture || broken) return null;
  const img = sizedImage(card.picture, THUMB_WIDTHS);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={img.src}
      {...(img.srcSet ? { srcSet: img.srcSet } : {})}
      sizes="64px"
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
      className="h-14 w-14 flex-none rounded-xl object-cover"
    />
  );
}

function ShelfPicker({ idea }: { idea: Idea }) {
  const { boards, update } = useBoards();
  const [open, setOpen] = useState(false);
  const item = { t: "idea", id: idea.id } as const;
  const held = shelvesHolding(boards, item);
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        data-testid={`save-${idea.id}`}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${
          held.length
            ? "bg-black text-white"
            : "border border-black/20 bg-white text-black"
        }`}
      >
        {held.length ? <Check size={16} /> : <Plus size={16} />}
        {held.length
          ? `On ${held.length} board${held.length > 1 ? "s" : ""}`
          : "Add to a board"}
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute left-0 z-20 mt-2 w-64 rounded-2xl border border-black/10 bg-white p-2 shadow-xl"
        >
          {SHELVES.map((s) => {
            const on = held.includes(s.key);
            return (
              <li key={s.key} role="none">
                <button
                  role="menuitemcheckbox"
                  aria-checked={on}
                  type="button"
                  onClick={() =>
                    update((b) =>
                      on ? remove(b, s.key, item) : add(b, s.key, item),
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm hover:bg-black/5"
                >
                  <span>{s.title}</span>
                  {on && <Check size={16} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AtlasRow({ card, shelf }: { card: AtlasCard; shelf: ShelfKey }) {
  const { boards, update } = useBoards();
  const item = { t: "atlas", id: card.id, title: card.title } as const;
  const on = shelvesHolding(boards, item).length > 0;
  return (
    <li className="flex items-center gap-3 py-2">
      <Thumb card={card} />
      <div className="min-w-0 flex-1">
        <Link
          href={`/passport/${card.id}`}
          className="block truncate text-sm font-semibold underline-offset-2 hover:underline"
        >
          {card.title}
        </Link>
        <p className="line-clamp-2 text-xs text-black/60">
          {[card.tag, card.area].filter(Boolean).join(" · ") || "Atlas record"}
          {" · "}Atlas&rsquo;s{" "}
          {card.in === "name"
            ? "name"
            : card.in === "kind"
              ? "type"
              : "description"}{" "}
          says &ldquo;{card.evidence}&rdquo;
        </p>
      </div>
      <button
        type="button"
        aria-pressed={on}
        aria-label={
          on
            ? `Remove ${card.title} from my boards`
            : `Keep ${card.title} on my boards`
        }
        onClick={() =>
          update((b) => (on ? remove(b, shelf, item) : add(b, shelf, item)))
        }
        className={`flex h-9 w-9 flex-none items-center justify-center rounded-full ${on ? "bg-black text-white" : "border border-black/20"}`}
      >
        {on ? <Check size={16} /> : <Plus size={16} />}
      </button>
    </li>
  );
}

function IdeaTile({ idea, card }: { idea: Idea; card?: IdeaCard }) {
  const kind = KINDS.find((k) => k.key === idea.kind)!;
  const Icon = ICON[idea.kind];
  const [more, setMore] = useState(false);
  return (
    <li
      id={idea.id}
      data-testid="idea"
      className="flex flex-col overflow-hidden rounded-3xl border border-black/10 bg-white shadow-sm"
    >
      <div
        className={`relative flex h-40 items-end bg-gradient-to-br ${kind.tone} p-5 text-white sm:h-44`}
        aria-hidden="false"
      >
        <Icon
          aria-hidden
          className="absolute top-4 right-4 opacity-30"
          size={96}
          strokeWidth={1.25}
        />
        <div>
          <p className="text-[11px] font-semibold tracking-widest uppercase opacity-90">
            {kind.label} · {idea.depth}
          </p>
          <h2 className="mt-1 text-2xl leading-tight font-extrabold">
            {idea.title}
          </h2>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <p className="text-[15px] leading-relaxed text-black/80">{idea.hook}</p>
        <p className="text-xs text-black/50">
          An idea from Passport, not a listing.{" "}
          {idea.who.map((w) => WHO_LABEL[w]).join(" · ")}
        </p>

        <div className="rounded-2xl bg-[#faf7f2] p-3">
          <p className="text-xs font-semibold tracking-wide text-black/60 uppercase">
            Real ones, from Atlas
          </p>
          {!card ? (
            <p className="mt-1 text-sm text-black/60">
              Atlas isn&rsquo;t answering just now, so no real records are
              shown. Try again in a minute.
            </p>
          ) : card.atlas.length === 0 ? (
            <div className="mt-1 text-sm text-black/70">
              <p>
                Atlas doesn&rsquo;t hold a {idea.title.toLowerCase()} club,
                class or place we can point at yet. That is a gap, not a no.
              </p>
              <SuggestSomething
                experience="gohaveaday"
                label={`+ Know one?`}
                className="mt-2"
                testId={`suggest-${idea.id}`}
              />
            </div>
          ) : (
            <>
              <ul className="divide-y divide-black/5">
                {(more ? card.atlas : card.atlas.slice(0, 2)).map((a) => (
                  <AtlasRow
                    key={a.id}
                    card={a}
                    shelf={idea.shelf === "learn" ? "learn" : "explore"}
                  />
                ))}
              </ul>
              {card.atlas.length > 2 && (
                <button
                  type="button"
                  onClick={() => setMore((m) => !m)}
                  className="mt-1 text-sm font-semibold underline underline-offset-2"
                >
                  {more ? "Show fewer" : `Show ${card.atlas.length - 2} more`}
                </button>
              )}
              {card.total > card.atlas.length && (
                <p className="mt-1 text-xs text-black/50">
                  Atlas mentions it in {card.total} records; the strongest are
                  shown.
                </p>
              )}
            </>
          )}
        </div>

        <p className="text-sm text-black/70">
          <span className="font-semibold">Where to start:</span> {idea.start}
        </p>
        {idea.worthKnowing && (
          <p className="rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm text-black/80">
            {idea.worthKnowing}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          <ShelfPicker idea={idea} />
          <Link
            href={`/go?say=${encodeURIComponent(idea.say)}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#111] px-4 py-2 text-sm font-semibold text-white"
          >
            <Sparkles size={16} /> Make it a day
          </Link>
        </div>
      </div>
    </li>
  );
}

export function Explorer({
  cards,
  status,
}: {
  cards: readonly IdeaCard[];
  status: "connected" | "unavailable";
}) {
  const [kind, setKind] = useState<KindKey | "all">("all");
  const [who, setWho] = useState<Who | "all">("all");
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const shown = IDEAS.filter(
    (i) =>
      (kind === "all" || i.kind === kind) &&
      (who === "all" || i.who.includes(who)) &&
      (!q.trim() ||
        `${i.title} ${i.hook} ${i.words.join(" ")}`
          .toLowerCase()
          .includes(q.trim().toLowerCase())),
  );
  const chip = (on: boolean) =>
    `flex-none rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap ${
      on ? "bg-black text-white" : "border border-black/15 bg-white text-black"
    }`;

  return (
    <main className="mx-auto w-full max-w-6xl bg-[#fffdf9] px-4 pt-6 pb-24 text-[#111] sm:px-6">
      <header className="rounded-3xl bg-gradient-to-br from-[#111] via-[#2b2140] to-[#7a2e4d] p-6 text-white sm:p-10">
        <p className="text-xs font-semibold tracking-widest uppercase opacity-80">
          Make 2027 interesting
        </p>
        <h1 className="mt-2 max-w-2xl text-3xl leading-tight font-extrabold sm:text-5xl">
          Things you never thought about doing.
        </h1>
        <p className="mt-3 max-w-2xl text-base opacity-90 sm:text-lg">
          Amateur radio. Welding. Sausage making. Avalanche courses. Pick the
          ones that make you say &ldquo;wait, that&rsquo;s a thing?&rdquo;, keep
          them on a board, and turn one into a real day.
        </p>
        <CuriosityNav here="explore" />
      </header>

      <div className="mt-6 space-y-3">
        <label className="block">
          <span className="sr-only">Search ideas</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search: welding, radio, kids, couples…"
            className="w-full rounded-2xl border border-black/15 bg-white px-4 py-3 text-base"
          />
        </label>
        <div
          role="group"
          aria-label="Kind of thing"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <button
            type="button"
            className={chip(kind === "all")}
            onClick={() => setKind("all")}
          >
            Everything
          </button>
          {KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              className={chip(kind === k.key)}
              onClick={() => setKind(k.key)}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label="Who is coming"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          <button
            type="button"
            className={chip(who === "all")}
            onClick={() => setWho("all")}
          >
            Anyone
          </button>
          {WHOS.map((w) => (
            <button
              key={w}
              type="button"
              className={chip(who === w)}
              onClick={() => setWho(w)}
            >
              {WHO_LABEL[w]}
            </button>
          ))}
        </div>
      </div>

      {status === "unavailable" && (
        <p role="status" className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm">
          Atlas isn&rsquo;t answering just now. The ideas are here; the real
          clubs and classes will come back with it.
        </p>
      )}

      <p
        className="mt-4 text-sm text-black/60"
        aria-live="polite"
        data-testid="count"
      >
        {shown.length} idea{shown.length === 1 ? "" : "s"}
      </p>
      {shown.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed p-8 text-center text-black/60">
          Nothing matches that. Try fewer filters, or tell us what&rsquo;s
          missing.
          <span className="mt-3 block">
            <SuggestSomething
              experience="gohaveaday"
              label="+ Suggest something"
              testId="suggest-empty"
            />
          </span>
        </p>
      ) : (
        <ul className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((idea) => (
            <IdeaTile
              key={idea.id}
              idea={idea}
              {...(status === "connected" && byId.get(idea.id)
                ? { card: byId.get(idea.id)! }
                : {})}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
