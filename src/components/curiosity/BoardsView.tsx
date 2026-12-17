"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarPlus, Link2, Trash2, Sparkles, Share2 } from "lucide-react";
import { SHELVES, ideaById, type ShelfKey } from "@/domain/curiosity/catalogue";
import {
  add,
  encodeShare,
  keyOf,
  remove,
  schedule,
  total,
  validSlot,
  type Boards,
  type Item,
} from "@/domain/curiosity/shelves";
import { entriesFor, toIcs } from "@/domain/curiosity/calendar";
import {
  notConnectedCalendar,
  notConnectedLearning,
} from "@/domain/curiosity/ports";
import { useBoards } from "@/lib/curiosity/boardsStore";
import { CuriosityNav } from "./CuriosityNav";

const title = (i: Item) =>
  i.t === "idea" ? (ideaById(i.id)?.title ?? i.id) : i.title;
const href = (i: Item) =>
  i.t === "idea" ? `/new#${i.id}` : `/passport/${i.id}`;
const sayFor = (i: Item) =>
  i.t === "idea"
    ? (ideaById(i.id)?.say ?? title(i))
    : `A day that includes ${i.title}`;

function Row({
  shelf,
  item,
  boards,
  readOnly,
  update,
}: {
  shelf: ShelfKey;
  item: Item;
  boards: Boards;
  readOnly: boolean;
  update: (f: (b: Boards) => Boards) => void;
}) {
  const slot = boards.planned[keyOf(item)];
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(slot?.on ?? "");
  const [at, setAt] = useState(slot?.at ?? "10:00");
  const [minutes, setMinutes] = useState(String(slot?.minutes ?? 120));
  const [bad, setBad] = useState(false);
  const idea = item.t === "idea" ? ideaById(item.id) : undefined;
  return (
    <li className="py-3" data-testid="board-item">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={href(item)}
            className="font-semibold underline-offset-2 hover:underline"
          >
            {title(item)}
          </Link>
          {item.t === "atlas" && (
            <span className="ml-2 text-xs text-black/50">Atlas record</span>
          )}
          {slot && (
            <p className="text-sm text-emerald-800" data-testid="slot">
              Planned {slot.on} at {slot.at}, {slot.minutes} min
            </p>
          )}
        </div>
        {!readOnly && (
          <button
            type="button"
            aria-label={`Remove ${title(item)}`}
            onClick={() => update((b) => remove(b, shelf, item))}
            className="rounded-full p-2 text-black/50 hover:bg-black/5"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link
          href={`/go?say=${encodeURIComponent(sayFor(item))}`}
          className="inline-flex items-center gap-1 rounded-full bg-[#111] px-3 py-1.5 text-sm font-semibold text-white"
        >
          <Sparkles size={14} /> Make it a day
        </Link>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="inline-flex items-center gap-1 rounded-full border border-black/20 px-3 py-1.5 text-sm font-semibold"
          >
            <CalendarPlus size={14} /> {slot ? "Change time" : "Pick a time"}
          </button>
        )}
      </div>
      {open && !readOnly && (
        <form
          className="mt-3 grid grid-cols-2 gap-2 rounded-2xl bg-[#faf7f2] p-3 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            const next = { on, at, minutes: Number(minutes) };
            if (!validSlot(next)) return setBad(true);
            setBad(false);
            update((b) => schedule(b, item, next));
            setOpen(false);
          }}
        >
          <label className="text-xs font-semibold">
            Day
            <input
              type="date"
              value={on}
              onChange={(e) => setOn(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/15 bg-white p-2 text-base"
            />
          </label>
          <label className="text-xs font-semibold">
            Start
            <input
              type="time"
              value={at}
              onChange={(e) => setAt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/15 bg-white p-2 text-base"
            />
          </label>
          <label className="text-xs font-semibold">
            Minutes
            <input
              type="number"
              min={15}
              max={1440}
              step={15}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-black/15 bg-white p-2 text-base"
            />
          </label>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white"
            >
              Save
            </button>
            {slot && (
              <button
                type="button"
                className="text-sm underline"
                onClick={() => {
                  update((b) => schedule(b, item, null));
                  setOpen(false);
                }}
              >
                Clear
              </button>
            )}
          </div>
          {bad && (
            <p role="alert" className="col-span-full text-sm text-red-700">
              Pick a day, a start time, and at least 15 minutes.
            </p>
          )}
        </form>
      )}
      {idea?.learning && !readOnly && (
        <p className="mt-2 text-xs text-black/50" data-testid="ell-note">
          A skill worth building. {notConnectedLearning.name} isn&rsquo;t
          connected yet; when it is, Passport will hand it a want, never a
          score.
        </p>
      )}
    </li>
  );
}

export function BoardsView({
  shared,
  sharedGiven,
}: {
  shared?: Boards;
  sharedGiven: boolean;
}) {
  const { boards: mine, ready, update } = useBoards();
  const readOnly = Boolean(shared);
  const boards = shared ?? mine;
  const [note, setNote] = useState("");

  const link = () =>
    `${window.location.origin}/new/boards?b=${encodeShare(boards)}`;

  async function share() {
    const url = link();
    try {
      if (navigator.share) {
        await navigator.share({
          title: "My boards: things I want to try",
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setNote(
        "Link copied. Slots and times stay private: only the boards are shared.",
      );
    } catch {
      setNote(url);
    }
  }

  function download() {
    const entries = entriesFor(mine, window.location.origin);
    const blob = new Blob([toIcs(entries)], {
      type: "text/calendar;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "something-new.ics";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const planned = entriesFor(mine).length;

  function copyAll() {
    update((b) => {
      let next = b;
      for (const s of SHELVES)
        for (const i of shared!.shelves[s.key]) next = add(next, s.key, i);
      return next;
    });
    setNote("Copied onto your boards.");
  }

  return (
    <main className="mx-auto w-full max-w-4xl bg-[#fffdf9] px-4 pt-6 pb-24 text-[#111] sm:px-6">
      <header className="rounded-3xl bg-gradient-to-br from-[#111] via-[#2b2140] to-[#7a2e4d] p-6 text-white sm:p-8">
        <p className="text-xs font-semibold tracking-widest uppercase opacity-80">
          {readOnly ? "A friend's boards" : "My boards"}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
          {readOnly ? "Things someone wants to try" : "Want a lot. Do a few."}
        </h1>
        <p className="mt-2 max-w-xl opacity-90">
          {readOnly
            ? "Read-only. Copy them onto your own boards to plan any of it."
            : "Keep what surprised you. Give the good ones a time. Kept on this phone; no account needed."}
        </p>
        <CuriosityNav here="boards" />
      </header>

      {sharedGiven && !shared && (
        <p role="status" className="mt-4 rounded-2xl bg-amber-50 p-3 text-sm">
          That link had nothing we could read. Here are your own boards.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {readOnly ? (
          <button
            type="button"
            onClick={copyAll}
            className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white"
          >
            Copy to my boards
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={share}
              disabled={!ready || total(boards) === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              {typeof navigator !== "undefined" && "share" in navigator ? (
                <Share2 size={16} />
              ) : (
                <Link2 size={16} />
              )}
              Share my boards
            </button>
            <button
              type="button"
              onClick={download}
              disabled={planned === 0}
              data-testid="ics"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            >
              <CalendarPlus size={16} /> Add {planned || ""} to my calendar
              (.ics)
            </button>
          </>
        )}
      </div>
      {note && (
        <p role="status" className="mt-2 text-sm break-all text-black/70">
          {note}
        </p>
      )}
      {!readOnly && planned === 0 && total(boards) > 0 && (
        <p className="mt-2 text-xs text-black/50">
          Pick a time on anything and it goes to any calendar, including{" "}
          {notConnectedCalendar.name}, as a file. A direct link to{" "}
          {notConnectedCalendar.name} isn&rsquo;t connected yet.
        </p>
      )}

      {ready && total(boards) === 0 && (
        <div className="mt-8 rounded-3xl border border-dashed p-10 text-center">
          <p className="text-lg font-semibold">Nothing here yet</p>
          <p className="mt-1 text-black/60">
            Find something you never thought of, and put it on a board.
          </p>
          <Link
            href="/new"
            className="mt-4 inline-block rounded-full bg-black px-5 py-2.5 text-sm font-semibold text-white"
          >
            Find something new
          </Link>
        </div>
      )}

      <div className="mt-6 space-y-5">
        {SHELVES.map((s) => {
          const items = boards.shelves[s.key];
          if (!items.length && readOnly) return null;
          return (
            <section
              key={s.key}
              aria-labelledby={`shelf-${s.key}`}
              className="rounded-3xl border border-black/10 bg-white p-5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 id={`shelf-${s.key}`} className="text-xl font-extrabold">
                  {s.title}
                </h2>
                <span className="text-sm text-black/50">{items.length}</span>
              </div>
              <p className="text-sm text-black/50">{s.blurb}</p>
              {items.length === 0 ? (
                <p className="mt-3 text-sm text-black/50">
                  Empty.{" "}
                  <Link href="/new" className="underline">
                    Find something
                  </Link>
                  .
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-black/5">
                  {items.map((item) => (
                    <Row
                      key={keyOf(item)}
                      shelf={s.key}
                      item={item}
                      boards={boards}
                      readOnly={readOnly}
                      update={update}
                    />
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
