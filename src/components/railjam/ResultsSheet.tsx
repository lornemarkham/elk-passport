"use client";

import { publicEvent } from "@/domain/railjam/manage";
import { boards, tieBreakWords } from "@/domain/railjam/scoring";
import {
  Btn,
  dateWords,
  fmt,
  Loading,
  NotFound,
  Page,
  rjBase,
  sportWord,
} from "./kit";
import { useRailJam } from "./store";

/**
 * **The results sheet (M2283).** One page that prints cleanly for the base
 * area or the podium: every division, rank, bib, rider, score and runs, the
 * tie-break rule, and whether the results are official or provisional. Minors
 * print by first name, as on every public page.
 */
export function ResultsSheet({ eventId }: { eventId: string }) {
  const { ready, eventById, logOf } = useRailJam();
  if (!ready)
    return (
      <Page>
        <Loading />
      </Page>
    );
  const found = eventById(eventId);
  if (!found)
    return (
      <Page>
        <NotFound what="event" />
      </Page>
    );
  const event = publicEvent(found);
  const bs = boards(event, logOf(eventId));
  const published = found.audit
    .slice()
    .reverse()
    .find((a) => a.what === "Results published");
  return (
    <Page event={event} nav="spectator">
      <div data-testid="rj-results-sheet" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wider text-[#14202e]/80 uppercase">
              Results · {dateWords(event.date)}
              {event.demo ? " (demonstration date)" : ""}
            </p>
            <h1 className="text-3xl font-black tracking-tight">
              {event.title}
            </h1>
            <p
              data-testid="sheet-status"
              className={`mt-1 font-extrabold ${event.resultsPublished ? "text-[#17532e]" : "text-[#6b4b00]"}`}
            >
              {event.resultsPublished
                ? `Official results${published ? `, published by ${published.who}` : ""}`
                : "Provisional: not yet published by the organizer"}
            </p>
          </div>
          <div className="flex gap-2 print:hidden">
            <Btn testId="sheet-print" onClick={() => window.print()}>
              Print
            </Btn>
            <Btn
              kind="ghost"
              href={`${rjBase}/${event.id}/organize?tab=results`}
            >
              Back to organizer
            </Btn>
          </div>
        </div>
        {event.demo ? (
          <p className="rounded-lg border border-dashed border-[#14202e]/40 p-2 text-sm font-bold">
            SAMPLE EVENT · fictional riders and judges · not real SilverStar
            results
          </p>
        ) : null}
        {bs.map((b) => (
          <section key={b.divisionId} className="break-inside-avoid">
            <h2 className="text-xl font-extrabold">{b.label}</h2>
            {b.rows.length === 0 ? (
              <p className="text-sm text-[#14202e]/80">No scores yet.</p>
            ) : (
              <table className="mt-1 w-full text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-[#14202e]">
                    <th className="py-1 pr-2">Place</th>
                    <th className="py-1 pr-2">Bib</th>
                    <th className="py-1 pr-2">Rider</th>
                    <th className="py-1 pr-2 text-right">Score</th>
                    <th className="hidden py-1 text-right sm:table-cell print:table-cell">
                      Runs
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r) => (
                    <tr
                      key={r.rider.id}
                      data-testid="sheet-row"
                      className="border-b border-[#d5dde8]"
                    >
                      <td className="py-1.5 pr-2 font-black tabular-nums">
                        {r.tied ? "T" : ""}
                        {r.rank}
                      </td>
                      <td className="py-1.5 pr-2 tabular-nums">
                        #{r.rider.bib}
                      </td>
                      <td className="py-1.5 pr-2">
                        {r.rider.name}{" "}
                        <span className="text-[#14202e]/80">
                          · {sportWord(r.rider.sport)}
                          {r.round === "final" ? " · final" : ""}
                        </span>
                      </td>
                      <td className="py-1.5 pr-2 text-right font-bold tabular-nums">
                        {fmt(r.score)}
                      </td>
                      <td className="hidden py-1.5 text-right tabular-nums sm:table-cell print:table-cell">
                        {r.runs.map(fmt).join(" / ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ))}
        <p data-testid="sheet-tiebreak" className="text-sm">
          <strong>Tie-break:</strong> {tieBreakWords(event)}
        </p>
      </div>
    </Page>
  );
}
