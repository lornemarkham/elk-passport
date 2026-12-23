"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { blankCompetition } from "@/domain/competitions/engine";
import { demoById, draftFrom } from "@/domain/competitions/demo";
import { MOUNTAINS } from "@/domain/snow/mountains";
import { Btn, Card, Field, Say, StatusBadge, dateWords, inputCls } from "./kit";
import { COMPETITIONS_PATH } from "./CompetitionsHub";
import { useCompetitions } from "./store";

/**
 * The organizer's front door: for resorts, ski shops, clubs and independent
 * organizers. Starting one creates a **draft**, which nobody can see.
 */
export function OrganizerHome({ from }: { from?: string }) {
  const store = useCompetitions();
  const router = useRouter();
  const [mountain, setMountain] = useState("silverstar");
  const [err, setErr] = useState<string | null>(null);
  const template = from ? demoById(from) : undefined;

  const start = () => {
    const id = store.newId();
    const today = store.today;
    const competition = template
      ? { ...draftFrom(template, id, today), mountainId: mountain }
      : blankCompetition(id, mountain, today);
    const r = store.dispatch({ t: "create", competition });
    if (!r.ok) return setErr(r.error);
    router.push(`${COMPETITIONS_PATH}/organize/${id}`);
  };

  return (
    <div
      className="mx-auto max-w-4xl space-y-6 px-4 py-8"
      data-testid="organizer-home"
    >
      <header className="space-y-2">
        <p className="text-xs font-black tracking-[0.22em] text-[#a8322d] uppercase">
          <Link href={COMPETITIONS_PATH} className="underline">
            Local competitions
          </Link>{" "}
          · For organizers
        </p>
        <h1 className="font-[family-name:var(--font-sesh-display)] text-4xl uppercase sm:text-5xl">
          Run a competition
        </h1>
        <p className="max-w-2xl">
          Resorts, ski shops, clubs and independent organizers: set up the
          event, open registration, judge or time it, show a live board, and
          hand out the awards. Passport does the paperwork; you stay in charge.
        </p>
      </header>

      <Card className="space-y-3" testId="responsibilities">
        <h2 className="text-lg font-black uppercase">
          What you&apos;re responsible for
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            <strong>The resort&apos;s permission.</strong> You record who gave
            it and a reference. Without it the event can&apos;t be announced.
          </li>
          <li>
            <strong>Safety.</strong> A named first-aid contact, an inspected
            course, insurance or the resort&apos;s sanction, and helmets for
            everyone.
          </li>
          <li>
            <strong>The waiver.</strong> You write it. Passport doesn&apos;t
            give legal advice.
          </li>
          <li>
            <strong>Under-18s.</strong> If you allow them, a parent or guardian
            must consent for each. Their pictures are never shown if
            they&apos;re under 13, and teens show a first name only.
          </li>
          <li>
            <strong>Money.</strong> Passport takes no payment. You say how
            riders pay you, mark them paid, and own your refunds. A paid event
            needs your own approval of paid entry.
          </li>
          <li>
            <strong>Timing.</strong> Times come only from a named timekeeper on
            a resort-run race course. Passport has no stopwatch.
          </li>
          <li>
            <strong>Nothing is announced until you approve it.</strong>
          </li>
        </ul>
      </Card>

      <Card className="space-y-3" testId="new-competition">
        <h2 className="text-lg font-black uppercase">
          {template ? `Start from “${template.title}”` : "New competition"}
        </h2>
        {template ? (
          <p className="text-sm">
            Copies its shape (method, divisions, format). You supply everything
            real: dates, organizer, permission, safety.
          </p>
        ) : null}
        <Field label="Which mountain?">
          <select
            className={inputCls}
            value={mountain}
            onChange={(e) => setMountain(e.target.value)}
            data-testid="new-mountain"
          >
            {MOUNTAINS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Say error={err} />
        <div className="flex flex-wrap gap-3">
          <Btn onClick={start} disabled={!store.hydrated} testId="new-start">
            Start a draft
          </Btn>
          {!template ? (
            <Link
              href={`${COMPETITIONS_PATH}/organize?from=demo-silverstar-rail-jam`}
              className="inline-flex min-h-11 items-center rounded-full border-2 border-[#2b2a27] px-5 text-sm font-extrabold uppercase"
            >
              Start from the SilverStar rail jam
            </Link>
          ) : null}
        </div>
      </Card>

      <section className="space-y-3" data-testid="my-competitions">
        <h2 className="font-[family-name:var(--font-sesh-display)] text-2xl uppercase">
          Your competitions
        </h2>
        {!store.hydrated ? (
          <p>Loading…</p>
        ) : store.mine.length === 0 ? (
          <p className="text-sm">None yet.</p>
        ) : (
          <ul className="space-y-2">
            {store.mine.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3">
                <StatusBadge c={c} />
                <Link
                  className="font-bold underline"
                  href={`${COMPETITIONS_PATH}/organize/${c.id}`}
                >
                  {c.title || "Untitled draft"}
                </Link>
                <span className="text-sm">{dateWords(c.date)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs">
          These are kept on this device. Sharing an event across devices needs
          the shared tables Passport hasn&apos;t switched on yet.
        </p>
      </section>
    </div>
  );
}
