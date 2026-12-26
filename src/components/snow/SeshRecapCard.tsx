"use client";

import { MODES } from "@/domain/snow/sesh/crew";
import { seshRecap } from "@/domain/snow/sesh/recap";
import type { SnowDay } from "@/domain/snow/day";
import { Card } from "./kit";

/**
 * The crew sesh, afterwards: the table, each winner's picture, bingo and
 * trivia. Shown in the sesh tab and in the day's recap, so one phone's
 * "what a day" is the whole crew's.
 */
export function SeshRecapCard({ day }: { day: SnowDay }) {
  const r = seshRecap(day);
  if (r.empty) return null;
  const name = (id: string) =>
    day.people.find((p) => p.id === id)?.name ?? "Someone";
  const ranked = r.standings.filter((s) => s.points > 0);
  return (
    <Card className="space-y-3" data-testid="sesh-recap">
      <p className="text-xs font-bold tracking-widest text-[var(--sn-aurora)] uppercase">
        Sesh Wars recap
      </p>
      {ranked.length > 0 && (
        <ol className="space-y-1" data-testid="sesh-recap-table">
          {ranked.map((s) => (
            <li
              key={s.person.id}
              className="flex justify-between rounded-lg bg-[var(--sn-ice)]/5 px-3 py-2"
            >
              <span>
                <span className="mr-3 font-black text-[var(--sn-glow)]">
                  {s.rank}
                </span>
                {s.person.name}
                {s.wins > 0 && (
                  <span className="ml-2 text-xs">🏆 ×{s.wins}</span>
                )}
              </span>
              <span className="font-bold tabular-nums">{s.points} pts</span>
            </li>
          ))}
        </ol>
      )}
      {r.winners.length > 0 && (
        <ul className="space-y-3" data-testid="sesh-recap-winners">
          {r.winners.map((w) => (
            <li key={`${w.d}-${w.title}`} className="space-y-1">
              <p className="text-sm font-bold">
                {MODES[w.mode].emoji} {w.title}{" "}
                <span className="font-normal text-[var(--sn-frost)]">
                  · {w.d}
                </span>
              </p>
              {w.entries.map((e) => {
                const photo = day.photos.find((p) => p.id === e.photoId);
                return (
                  <div key={e.id} className="flex items-center gap-3">
                    {photo && (
                      // eslint-disable-next-line @next/next/no-img-element -- a data URL or a members-only route
                      <img
                        src={photo.src}
                        alt={`${name(e.personId)}'s winning entry`}
                        className="h-20 w-20 rounded-xl object-cover"
                      />
                    )}
                    <p className="text-sm">
                      🏆 <strong>{name(e.personId)}</strong>
                      {e.text ? ` — “${e.text}”` : ""}
                      <span className="text-[var(--sn-frost)]">
                        {" "}
                        · {w.votes} {w.votes === 1 ? "vote" : "votes"}
                      </span>
                    </p>
                  </div>
                );
              })}
            </li>
          ))}
        </ul>
      )}
      {r.bingo.length > 0 && (
        <p className="text-sm">
          🔲 Bingo:{" "}
          {r.bingo
            .map(
              (b) =>
                `${b.name} ${b.squares} square${b.squares === 1 ? "" : "s"}${b.lines ? `, ${b.lines} line${b.lines === 1 ? "" : "s"}` : ""}`,
            )
            .join(" · ")}
        </p>
      )}
      {r.trivia.length > 0 && (
        <p className="text-sm">
          🎡 Trivia:{" "}
          {r.trivia.map((t) => `${t.name} ${t.right}/${t.tried}`).join(" · ")}
        </p>
      )}
    </Card>
  );
}
