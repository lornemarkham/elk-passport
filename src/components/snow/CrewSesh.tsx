"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BINGO_SIZE,
  EXPLORE,
  MODES,
  ROOKIE,
  TIERS,
  TIER_LABEL,
  RACE_MAX_CS,
  RACE_MIN_CS,
  formatRaceTime,
  parseRaceTime,
  raceBoards,
  raceCourseId,
  type Tier,
  PROMPTS,
  SESH_MODES,
  SESH_POINTS,
  SPEED_RULE,
  VERTICAL_CAP_M,
  ballotsOf,
  bingoCard,
  bingoScore,
  checkSeshText,
  entriesOf,
  groupResults,
  groupOf,
  promptsFor,
  seshDays,
  seshStandings,
  titleOf,
  triviaFor,
  type SeshEntry,
  type SeshMode,
} from "@/domain/snow/sesh/crew";
import { challengeById } from "@/domain/snow/challenges";
import { CUSTOM_PREFIX } from "@/domain/snow/challenges";
import {
  WARS,
  activeEvents,
  recordsOf,
  trophiesOf,
  warStandings,
  type WarId,
} from "@/domain/snow/sesh/wars";
import type { TabProps } from "./tabs";
import { frameOf, shrink, uuid } from "./media";
import { Card, btn, btnOn, field } from "./kit";
import { SeshRecapCard } from "./SeshRecapCard";

/**
 * **Sesh Wars: the whole mountain.** A friendly day-long competition for a
 * crew: photos, a funny clip, a vertical figure, exploring, outfits, trivia,
 * bingo, mystery landmarks, après and the crew's own challenges. Skiers,
 * boarders, families and people who are not skiing at all can all play.
 *
 * Nothing here times anyone or ranks speed (`SPEED_RULE`). Everything is a
 * pure function of what the crew recorded (`domain/snow/sesh/crew.ts`), and
 * on a shared day every submission is kept on the phone until it reaches
 * the crew if the signal drops.
 */
export function CrewSesh({ day, me, act, today, shared }: TabProps) {
  const [mode, setMode] = useState<SeshMode | null>(null);
  const [view, setView] = useState<string>(today);
  const [war, setWar] = useState<WarId | "all">("all");
  const [tier, setTier] = useState<Tier | "all">("all");
  const [disc, setDisc] = useState<"ski" | "snowboard" | "all">("all");
  const warInfo = WARS.find((w) => w.id === war);
  const days = useMemo(() => seshDays(day), [day]);
  const when = view === "all" ? undefined : view;
  const division = {
    ...(tier !== "all" ? { tier } : {}),
    ...(disc !== "all" ? { discipline: disc } : {}),
  };
  const table =
    warInfo && warInfo.modes.length
      ? warStandings(day, warInfo, when, division)
      : seshStandings(day, when, division);
  const trophies = trophiesOf(day);
  const records = recordsOf(day, me.id);
  const events = activeEvents(today);
  const shownModes = SESH_MODES.filter(
    (m) => !warInfo || warInfo.modes.includes(m),
  );
  const before = !!day.date && today < day.date;
  const waiting = shared && !shared.seshReady && shared.seshReady !== undefined;

  return (
    <div className="space-y-4" data-testid="crew-sesh">
      <Card className="space-y-2">
        <p className="text-xs font-bold tracking-widest text-[var(--sn-aurora)] uppercase">
          Sesh Wars · the whole mountain
        </p>
        <h2 className="text-2xl font-black">Seven wars, one crew</h2>
        <p className="text-sm text-[var(--sn-frost)]">
          Thirteen ways to play with your crew, at any level, skiing or not.
          Points for taking part, votes from the crew and a daily table in your
          own skill division. Racing happens only on a resort-run course.{" "}
          <span data-testid="speed-rule">{SPEED_RULE}</span>
        </p>
        {before && (
          <p className="text-sm font-semibold" data-testid="sesh-before">
            📅 You&apos;re early: the crew is in, and the sesh starts on{" "}
            {day.date}. Dress-up and crew challenges can be set up now; the rest
            opens on the day.
          </p>
        )}
        {waiting && (
          <p
            role="status"
            className="text-sm font-semibold"
            data-testid="sesh-warming"
          >
            ⏳ Shared scoring is warming up for this day. Entries will say so
            until it&apos;s switched on.
          </p>
        )}
        {shared && shared.queued > 0 && (
          <p
            role="status"
            className="text-sm font-semibold"
            data-testid="sesh-queued"
          >
            📶 {shared.queued} waiting for signal. They&apos;re saved on this
            phone and will reach the crew by themselves.
          </p>
        )}
      </Card>

      <Card className="space-y-1" data-testid="local-competitions-door">
        <p className="text-xs font-bold tracking-widest uppercase">
          Local competitions
        </p>
        <p className="text-sm">
          Rail jams, club slaloms and photo contests run by resorts, shops and
          clubs: register, ride in your division and watch the live board.{" "}
          <Link
            className="font-bold underline"
            href="/snow/sesh-wars/competitions"
          >
            See what&apos;s on
          </Link>
          .
        </p>
      </Card>

      {events.map((ev) => (
        <Card key={ev.id} className="space-y-1" data-testid="resort-event">
          <p className="text-xs font-bold tracking-widest uppercase">
            Resort event · {ev.title}
          </p>
          <p className="text-sm">{ev.blurb}</p>
        </Card>
      ))}

      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Wars"
        data-testid="wars"
      >
        <button
          className={`${btn} ${war === "all" ? btnOn : ""}`}
          aria-pressed={war === "all"}
          data-testid="war-all"
          onClick={() => setWar("all")}
        >
          All wars
        </button>
        {WARS.map((w) =>
          w.door ? (
            <a
              key={w.id}
              className={btn}
              href={w.door}
              data-testid={`war-${w.id}`}
            >
              {w.emoji} {w.title} →
            </a>
          ) : (
            <button
              key={w.id}
              className={`${btn} ${war === w.id ? btnOn : ""}`}
              aria-pressed={war === w.id}
              data-testid={`war-${w.id}`}
              onClick={() => {
                setWar(w.id);
                setMode(null);
              }}
            >
              {w.emoji} {w.title}
            </button>
          ),
        )}
      </div>
      {warInfo && (
        <p className="text-sm text-[var(--sn-frost)]" data-testid="war-line">
          {warInfo.tagline}
        </p>
      )}

      <Card className="space-y-2" data-testid="sesh-table">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold">
            {view === "all" ? "Whole sesh" : view === today ? "Today" : view}
          </h2>
          <select
            className={`${field} !w-auto`}
            aria-label="Leaderboard day"
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            <option value={today}>Today</option>
            {days
              .filter((d) => d !== today)
              .map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            <option value="all">All days</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            className={`${field} !w-auto`}
            aria-label="Skill division"
            value={tier}
            onChange={(e) => setTier(e.target.value as Tier | "all")}
          >
            <option value="all">All levels</option>
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {TIER_LABEL[t]} division
              </option>
            ))}
          </select>
          <select
            className={`${field} !w-auto`}
            aria-label="Skis or snowboard"
            value={disc}
            onChange={(e) =>
              setDisc(e.target.value as "ski" | "snowboard" | "all")
            }
          >
            <option value="all">Skiers and riders</option>
            <option value="ski">Skiers</option>
            <option value="snowboard">Snowboarders</option>
          </select>
        </div>
        <ol className="space-y-1">
          {table.map((s) => (
            <li
              key={s.person.id}
              className="flex items-center justify-between rounded-lg bg-[var(--sn-ice)]/5 px-3 py-2"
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
          {table.length === 0 && (
            <li className="text-sm text-[var(--sn-frost)]">
              Nobody in this division yet.
            </li>
          )}
        </ol>
      </Card>

      {(trophies.length > 0 || records.entries > 0) && (
        <Card className="space-y-2" data-testid="sesh-bragging">
          <h2 className="text-xl font-extrabold">Bragging rights</h2>
          {trophies.length > 0 && (
            <ul className="space-y-1" data-testid="sesh-trophies">
              {trophies.map((t) => (
                <li key={`${t.id}-${t.personId}`} className="text-sm">
                  {t.emoji}{" "}
                  <strong>
                    {day.people.find((p) => p.id === t.personId)?.name}
                  </strong>{" "}
                  · {t.title}{" "}
                  <span className="text-[var(--sn-frost)]">({t.why})</span>
                </li>
              ))}
            </ul>
          )}
          {records.entries > 0 && (
            <p className="text-sm" data-testid="sesh-records">
              <strong>Your bests:</strong> {records.entries} entries over{" "}
              {records.daysPlayed} {records.daysPlayed === 1 ? "day" : "days"}
              {records.bestDayPoints > 0 &&
                ` · best day ${records.bestDayPoints} pts`}
              {records.bestVerticalM !== null &&
                ` · vertical ${records.bestVerticalM} m`}
              {records.firsts > 0 && ` · ${records.firsts} firsts`}
              {records.raceBests.map(
                (r) => ` · ${r.course} ${formatRaceTime(r.cs)}`,
              )}
            </p>
          )}
        </Card>
      )}

      <div
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        role="group"
        aria-label="Ways to play"
      >
        {shownModes.map((m) => {
          const info = MODES[m];
          return (
            <button
              key={m}
              className={`${btn} !min-h-20 flex-col !items-start text-left ${mode === m ? btnOn : ""}`}
              aria-pressed={mode === m}
              data-testid={`mode-${m}`}
              onClick={() => setMode(mode === m ? null : m)}
            >
              <span className="block text-2xl" aria-hidden="true">
                {info.emoji}
              </span>
              <span className="block">{info.title}</span>
              {info.nonSkier && (
                <span className="block text-[11px] font-normal opacity-70">
                  Anyone can play
                </span>
              )}
            </button>
          );
        })}
      </div>

      {mode && (
        <ModePanel
          key={mode}
          mode={mode}
          day={day}
          me={me}
          act={act}
          today={today}
          before={before}
          isHost={!!shared?.isOwner}
        />
      )}

      <SeshRecapCard day={day} />
    </div>
  );
}

type PanelProps = {
  mode: SeshMode;
  day: TabProps["day"];
  me: TabProps["me"];
  act: TabProps["act"];
  today: string;
  before: boolean;
  isHost: boolean;
};

function ModePanel(p: PanelProps) {
  const info = MODES[p.mode];
  const closed =
    p.before &&
    ![
      "outfit",
      "custom",
      "apres",
      "video",
      "photo",
      "landmark",
      "style",
    ].includes(p.mode);
  return (
    <Card className="space-y-3" data-testid={`panel-${p.mode}`}>
      <h2 className="text-xl font-extrabold">
        {info.emoji} {info.title}
      </h2>
      <p className="text-sm text-[var(--sn-frost)]">{info.blurb}</p>
      <p className="text-xs">
        <span aria-hidden="true">🛟 </span>
        {info.safety}
      </p>
      {closed ? (
        <p className="text-sm font-semibold">Opens on the day, {p.day.date}.</p>
      ) : p.mode === "vertical" ? (
        <Vertical {...p} />
      ) : p.mode === "explore" ? (
        <Ticks {...p} list={EXPLORE} />
      ) : p.mode === "rookie" ? (
        <Ticks {...p} list={ROOKIE} />
      ) : p.mode === "race" ? (
        <Race {...p} />
      ) : p.mode === "bingo" ? (
        <Bingo {...p} />
      ) : p.mode === "trivia" ? (
        <Trivia {...p} />
      ) : (
        <Judged {...p} />
      )}
    </Card>
  );
}

// ------------------------------------------------------------------ judged

function Judged({ mode, day, me, act, today, isHost }: PanelProps) {
  const info = MODES[mode];
  const prompts =
    mode === "custom"
      ? day.customChallenges.flatMap((c) => {
          const ch = challengeById(c.id, day.customChallenges);
          return ch ? [{ id: ch.id, mode, title: ch.title }] : [];
        })
      : promptsFor(mode);
  const [promptId, setPromptId] = useState(prompts[0]?.id ?? "");
  const [kind, setKind] = useState(info.kinds[0]!);
  const [caption, setCaption] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState("");
  const prompt = prompts.find((x) => x.id === promptId) ?? prompts[0];
  const results = groupResults(day, today).filter((r) =>
    mode === "custom" ? r.mode === "custom" : r.mode === mode,
  );
  const ballots = ballotsOf(day);
  const wantsFile = kind === "photo" || kind === "video";

  async function submit(file: File | null) {
    if (!prompt) return;
    const text = caption.trim();
    const said = checkSeshText(text);
    if (!said.ok) return setNote(said.reason);
    setBusy(true);
    setNote(null);
    try {
      let src: string | undefined;
      if (wantsFile) {
        if (!file) return setNote("Choose a photo first.");
        src = kind === "video" ? await frameOf(file) : await shrink(file);
      } else if (!text) return setNote("Write a line first.");
      const ok = act({
        type: "seshEntry",
        entry: {
          id: uuid(),
          mode,
          challengeId: prompt.id,
          personId: me.id,
          d: today,
          kind,
          ...(text ? { text } : {}),
          ...(kind === "video" ? { clip: true } : {}),
        },
        ...(src ? { photo: { src } } : {}),
      });
      if (ok) setCaption("");
    } catch {
      setNote(
        kind === "video"
          ? "That clip couldn't be opened here. Try a photo instead."
          : "That file isn't a photo this phone can open.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {mode === "custom" && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              act({
                type: "customChallenge",
                id: `${CUSTOM_PREFIX}${uuid().slice(0, 12)}`,
                title: custom,
                by: me.id,
              })
            )
              setCustom("");
          }}
        >
          <input
            className={`${field} flex-1`}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Best hat at lunch"
            aria-label="Your crew challenge"
            maxLength={90}
          />
          <button className={btn} type="submit">
            Add
          </button>
        </form>
      )}
      {prompts.length === 0 ? (
        <p className="text-sm">
          Write a challenge above to get the crew going. We turn away anything
          about speed, jumps or risk.
        </p>
      ) : (
        <>
          <label className="block text-sm font-semibold">
            Challenge
            <select
              className={field}
              value={prompt?.id}
              onChange={(e) => setPromptId(e.target.value)}
            >
              {prompts.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          {"detail" in (prompt ?? {}) &&
            (prompt as { detail?: string }).detail && (
              <p className="text-sm text-[var(--sn-frost)]">
                {(prompt as { detail?: string }).detail}
              </p>
            )}
          {info.kinds.length > 1 && (
            <div className="flex gap-2" role="group" aria-label="How to enter">
              {info.kinds.map((k) => (
                <button
                  key={k}
                  className={`${btn} ${kind === k ? btnOn : ""}`}
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                >
                  {k === "video"
                    ? "Video"
                    : k === "photo"
                      ? "Photo"
                      : "A few words"}
                </button>
              ))}
            </div>
          )}
          <input
            className={field}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={
              kind === "text"
                ? "Your story, in a line or two"
                : "Caption (optional)"
            }
            aria-label="Caption"
            maxLength={140}
          />
          {wantsFile ? (
            <label
              className={`${btn} inline-flex cursor-pointer items-center ${busy ? "opacity-60" : ""}`}
            >
              {kind === "video"
                ? "Choose or film a clip"
                : "Take or choose a photo"}
              <input
                type="file"
                accept={kind === "video" ? "video/*" : "image/*"}
                {...(kind === "video" ? {} : { capture: "environment" })}
                className="sr-only"
                data-testid="sesh-file"
                disabled={busy}
                onChange={(e) => {
                  void submit(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </label>
          ) : (
            <button
              className={btn}
              disabled={busy}
              onClick={() => void submit(null)}
            >
              Post it
            </button>
          )}
          {kind === "video" && (
            <p className="text-xs text-[var(--sn-frost)]">
              Your clip stays on this phone for now. The crew sees a frame from
              it and votes on that; clip sharing arrives with Sesh Wars storage.
            </p>
          )}
        </>
      )}
      {note && (
        <p
          role="alert"
          className="text-sm font-semibold"
          data-testid="sesh-note"
        >
          {note}
        </p>
      )}

      {results.length === 0 && prompts.length > 0 && (
        <p className="text-sm text-[var(--sn-frost)]">
          Nothing in yet today. Be first.
        </p>
      )}
      {results.map((r) => {
        const mineVoted = (id: string) =>
          ballots.some((b) => b.entryId === id && b.personId === me.id);
        return (
          <section
            key={r.group}
            className="space-y-2"
            aria-label={`${titleOf(day, r)} entries`}
            data-testid={`group-${r.group}`}
          >
            <h3 className="text-sm font-bold tracking-wider text-[var(--sn-aurora)] uppercase">
              {titleOf(day, r)}
            </h3>
            <ul className="space-y-2">
              {r.entries.map(({ entry, votes }) => {
                const photo = day.photos.find((x) => x.id === entry.photoId);
                const own = entry.personId === me.id;
                const winner = r.winners.some((w) => w.id === entry.id);
                return (
                  <li
                    key={entry.id}
                    className="space-y-2 rounded-xl border border-[var(--sn-line)] p-3"
                    data-testid={`entry-${entry.id}`}
                  >
                    {photo && (
                      // eslint-disable-next-line @next/next/no-img-element -- a data URL or a members-only route
                      <img
                        src={photo.src}
                        alt={`${nameOf(day, entry)}'s entry`}
                        className="max-h-72 w-full rounded-lg object-cover"
                      />
                    )}
                    <p className="text-sm">
                      {winner && "🏆 "}
                      <strong>{nameOf(day, entry)}</strong>
                      {entry.text ? ` — “${entry.text}”` : ""}
                      {entry.clip && (
                        <span className="text-xs text-[var(--sn-frost)]">
                          {" "}
                          · 🎬 frame from a clip
                        </span>
                      )}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold tabular-nums">
                        {votes} {votes === 1 ? "vote" : "votes"}
                      </span>
                      {!own && (
                        <button
                          className={`${btn} ${mineVoted(entry.id) ? btnOn : ""}`}
                          aria-pressed={mineVoted(entry.id)}
                          data-testid={`vote-${entry.id}`}
                          onClick={() =>
                            act({
                              type: "seshVote",
                              entryId: entry.id,
                              personId: me.id,
                              on: !mineVoted(entry.id),
                            })
                          }
                        >
                          {mineVoted(entry.id)
                            ? "Your pick ✓"
                            : "Pick this one"}
                        </button>
                      )}
                      {(own || isHost) && (
                        <button
                          className={btn}
                          onClick={() =>
                            act({ type: "seshRemove", id: entry.id })
                          }
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-[var(--sn-frost)]">
              One pick each, not your own. A winner needs two entries and a
              vote. Winner +{SESH_POINTS.dayWin}, each entry +
              {SESH_POINTS.entry}, each vote +{SESH_POINTS.voteReceived}.
            </p>
          </section>
        );
      })}
    </div>
  );
}

const nameOf = (day: TabProps["day"], e: SeshEntry) =>
  day.people.find((p) => p.id === e.personId)?.name ?? "Someone";

// ---------------------------------------------------------------- vertical

function Vertical({ day, me, act, today }: PanelProps) {
  const [n, setN] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const todays = entriesOf(day).filter(
    (e) => e.mode === "vertical" && e.d === today,
  );
  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const metres = Number(n);
          if (!Number.isInteger(metres) || metres < 0)
            return setNote("Enter whole metres, like 1800.");
          if (
            act({
              type: "seshEntry",
              entry: {
                id: uuid(),
                mode: "vertical",
                challengeId: "vertical:day",
                personId: me.id,
                d: today,
                kind: "count",
                n: metres,
              },
            })
          ) {
            setNote(null);
            setN("");
          }
        }}
      >
        <input
          className={`${field} flex-1`}
          inputMode="numeric"
          value={n}
          onChange={(e) => setN(e.target.value.replace(/\D/g, ""))}
          placeholder="Vertical so far, metres"
          aria-label="Vertical in metres"
        />
        <button className={btn} type="submit">
          Update
        </button>
      </form>
      <p className="text-xs text-[var(--sn-frost)]">
        From your resort app or watch. Nothing above {VERTICAL_CAP_M} m counts,
        and it pays {SESH_POINTS.vertical}–
        {SESH_POINTS.vertical + SESH_POINTS.verticalMax} points whatever the
        level: the crew isn&apos;t racing.
      </p>
      {note && (
        <p role="alert" className="text-sm font-semibold">
          {note}
        </p>
      )}
      <ul className="space-y-1">
        {[...todays]
          .sort((a, b) => (b.n ?? 0) - (a.n ?? 0))
          .map((e) => (
            <li
              key={e.id}
              className="flex justify-between rounded-lg bg-[var(--sn-ice)]/5 px-3 py-2 text-sm"
            >
              <span>{nameOf(day, e)}</span>
              <span className="font-bold tabular-nums">{e.n} m</span>
            </li>
          ))}
      </ul>
    </div>
  );
}

// --------------------------------------------------------------- tick lists

function Ticks({
  day,
  me,
  act,
  today,
  mode,
  list,
}: PanelProps & { list: readonly { id: string; label: string }[] }) {
  const mine = entriesOf(day).filter(
    (e) => e.personId === me.id && e.mode === mode && e.d === today,
  );
  return (
    <ul className="space-y-2">
      {list.map((t) => {
        const entry = mine.find((e) => e.challengeId === t.id);
        return (
          <li key={t.id}>
            <button
              className={`${btn} w-full justify-start text-left ${entry ? btnOn : ""}`}
              aria-pressed={!!entry}
              data-testid={`tick-${t.id}`}
              onClick={() =>
                entry
                  ? act({ type: "seshRemove", id: entry.id })
                  : act({
                      type: "seshEntry",
                      entry: {
                        id: uuid(),
                        mode,
                        challengeId: t.id,
                        personId: me.id,
                        d: today,
                        kind: "tick",
                      },
                    })
              }
            >
              {entry ? "✓ " : ""}
              {t.label}
            </button>
          </li>
        );
      })}
      <li className="text-xs text-[var(--sn-frost)]">
        {mode === "rookie"
          ? `+${SESH_POINTS.rookieStep} each, up to ${SESH_POINTS.rookieCap} a day. Your own pace: nobody is ranked on speed.`
          : `+${SESH_POINTS.tick} each, up to ${SESH_POINTS.tickCap} a day.`}
      </li>
    </ul>
  );
}

// -------------------------------------------------------------------- race

function Race({ day, me, act, today }: PanelProps) {
  const [course, setCourse] = useState("");
  const [time, setTime] = useState("");
  const [official, setOfficial] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const boards = raceBoards(day, today);
  return (
    <div className="space-y-3" data-testid="race-panel">
      <p className="text-sm font-semibold">
        Only the official time from a resort-run, timed race course. This app
        never times you, and a time from a public run is never accepted.
      </p>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const cs = parseRaceTime(time);
          if (!official)
            return setNote(
              "Tick the box: this must be the official time from the resort's course.",
            );
          if (cs === null || cs < RACE_MIN_CS || cs > RACE_MAX_CS)
            return setNote("Enter the slip's time, like 34.56 or 1:02.40.");
          const name = course.trim();
          if (
            act({
              type: "seshEntry",
              entry: {
                id: uuid(),
                mode: "race",
                challengeId: raceCourseId(name),
                personId: me.id,
                d: today,
                kind: "count",
                n: cs,
                text: name,
              },
            })
          ) {
            setNote(null);
            setTime("");
          } else setNote("That course name or time wasn't accepted.");
        }}
      >
        <input
          className={field}
          value={course}
          onChange={(e) => setCourse(e.target.value)}
          placeholder="The resort's course, as posted"
          aria-label="Race course name"
          maxLength={60}
        />
        <input
          className={field}
          value={time}
          onChange={(e) => setTime(e.target.value)}
          placeholder="Official time from the slip, e.g. 34.56"
          aria-label="Official time"
          inputMode="decimal"
        />
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={official}
            onChange={(e) => setOfficial(e.target.checked)}
            data-testid="race-official"
          />
          This is the official time from a designated, resort-run, timed course.
        </label>
        <button className={btn} type="submit">
          Enter my time
        </button>
      </form>
      {note && (
        <p
          role="alert"
          className="text-sm font-semibold"
          data-testid="sesh-note"
        >
          {note}
        </p>
      )}
      {boards.length === 0 && (
        <p className="text-sm text-[var(--sn-frost)]">
          No official times in yet today.
        </p>
      )}
      {boards.map((b) => (
        <section
          key={`${b.course}-${b.tier}`}
          className="space-y-1"
          data-testid="race-board"
        >
          <h3 className="text-sm font-bold tracking-wider uppercase">
            {b.course} · {TIER_LABEL[b.tier]} division
          </h3>
          <ol className="space-y-1">
            {b.rows.map((r) => (
              <li
                key={r.entry.id}
                className="flex justify-between rounded-lg bg-[var(--sn-ice)]/5 px-3 py-2 text-sm"
              >
                <span>
                  {r.rank}. {r.person.name}
                </span>
                <span className="font-bold tabular-nums">
                  {formatRaceTime(r.cs)}
                </span>
              </li>
            ))}
          </ol>
          {podiumNote(b.rows.length)}
        </section>
      ))}
    </div>
  );
}

const podiumNote = (n: number) => (
  <p className="text-xs text-[var(--sn-frost)]">
    {n < 2
      ? "Podium points need a second racer in the division."
      : `Podium: ${SESH_POINTS.racePodium.join(" / ")} points. Everyone who enters gets ${SESH_POINTS.entry}.`}
  </p>
);

// ------------------------------------------------------------------- bingo

function Bingo(p: PanelProps) {
  const { day, me, act, today } = p;
  const card = useMemo(() => bingoCard(day.id), [day.id]);
  const mine = entriesOf(day).filter(
    (e) => e.personId === me.id && e.mode === "bingo" && e.d === today,
  );
  const score = bingoScore(card, new Set(mine.map((e) => e.challengeId)));
  return (
    <div className="space-y-2">
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${BINGO_SIZE}, minmax(0, 1fr))` }}
        data-testid="bingo-card"
      >
        {card.map((cell, i) => {
          const entry = cell && mine.find((e) => e.challengeId === cell.id);
          return cell ? (
            <button
              key={cell.id}
              className={`${btn} !min-h-16 !px-1 text-[11px] leading-tight ${entry ? btnOn : ""}`}
              aria-pressed={!!entry}
              data-testid={`bingo-${i}`}
              onClick={() =>
                entry
                  ? act({ type: "seshRemove", id: entry.id })
                  : act({
                      type: "seshEntry",
                      entry: {
                        id: uuid(),
                        mode: "bingo",
                        challengeId: cell.id,
                        personId: me.id,
                        d: today,
                        kind: "tick",
                      },
                    })
              }
            >
              {cell.label}
            </button>
          ) : (
            <div
              key="free"
              className={`${btn} ${btnOn} flex !min-h-16 items-center justify-center !px-1 text-[11px]`}
              aria-label="Free square"
            >
              FREE
            </div>
          );
        })}
      </div>
      <p className="text-sm font-semibold" data-testid="bingo-score">
        {score.squares} squares · {score.lines}{" "}
        {score.lines === 1 ? "line" : "lines"}
        {score.full ? " · full card!" : ""}
      </p>
      <p className="text-xs text-[var(--sn-frost)]">
        Same card for the whole crew today. +{SESH_POINTS.bingoSquare} a square,
        +{SESH_POINTS.bingoLine} a line, +{SESH_POINTS.bingoFull} for the card.
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ trivia

function Trivia({ day, me, act, today }: PanelProps) {
  const questions = useMemo(() => triviaFor(day.id, today), [day.id, today]);
  const mine = entriesOf(day).filter(
    (e) => e.personId === me.id && e.mode === "trivia" && e.d === today,
  );
  return (
    <ol className="space-y-4">
      {questions.map((q, qi) => {
        const answered = mine.find((e) => e.challengeId === q.id);
        return (
          <li key={q.id} className="space-y-2" data-testid={`trivia-${qi}`}>
            <p className="font-semibold">
              {qi + 1}. {q.q}
            </p>
            <div className="grid gap-2">
              {q.options.map((o, oi) => {
                const picked = answered?.pick === oi;
                const right = answered && q.answer === oi;
                return (
                  <button
                    key={o}
                    className={`${btn} justify-start text-left ${picked || right ? btnOn : ""}`}
                    disabled={!!answered}
                    onClick={() =>
                      act({
                        type: "seshEntry",
                        entry: {
                          id: uuid(),
                          mode: "trivia",
                          challengeId: q.id,
                          personId: me.id,
                          d: today,
                          kind: "pick",
                          pick: oi,
                        },
                      })
                    }
                  >
                    {right ? "✓ " : picked ? "✗ " : ""}
                    {o}
                  </button>
                );
              })}
            </div>
            {answered && (
              <p className="text-sm text-[var(--sn-frost)]">{q.fact}</p>
            )}
          </li>
        );
      })}
      <li className="list-none text-xs text-[var(--sn-frost)]">
        +{SESH_POINTS.triviaRight} for a right answer, +{SESH_POINTS.triviaTry}{" "}
        for trying. Phone away when the bar is up.
      </li>
    </ol>
  );
}

// kept for tests that import the prompt list
export const _PROMPTS = PROMPTS;
export const _groupOf = groupOf;
