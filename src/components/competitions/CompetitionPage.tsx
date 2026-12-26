"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { sandboxOf } from "@/domain/competitions/demo";
import {
  formatMoney,
  isFull,
  isPaid,
  isAnnounced,
  paymentWords,
  placesTaken,
  publicName,
  publishIssues,
  registerIssues,
  registrationWindow,
  mediaAllowed,
  type RegistrationDraft,
} from "@/domain/competitions/rules";
import { boards } from "@/domain/competitions/scoring";
import {
  awards,
  highlights,
  icsFor,
  shareText,
} from "@/domain/competitions/season";
import { MAX_VOTES_PER_VOTER } from "@/domain/competitions/engine";
import type {
  AgeBand,
  Competition,
  Division,
  Sport,
} from "@/domain/competitions/types";
import { mountainById } from "@/domain/snow/mountains";
import { frameOf, shrink } from "@/components/snow/media";
import {
  Btn,
  Card,
  Field,
  Say,
  StatusBadge,
  dateWords,
  inputCls,
  titleCase,
} from "./kit";
import { COMPETITIONS_PATH } from "./CompetitionsHub";
import { useCompetitions } from "./store";

const TABS = [
  ["overview", "The event"],
  ["register", "Register"],
  ["board", "Leaderboard"],
  ["gallery", "Gallery & vote"],
  ["results", "Awards"],
] as const;
type Tab = (typeof TABS)[number][0];

export function CompetitionPage({ id }: { id: string }) {
  const store = useCompetitions();
  const params = useSearchParams();
  const initial = (params.get("tab") as Tab | null) ?? "overview";
  const [tab, setTab] = useState<Tab>(
    TABS.some((t) => t[0] === initial) ? initial : "overview",
  );
  const c = store.all.find((x) => x.id === id);

  if (!store.hydrated)
    return <div className="mx-auto max-w-4xl px-4 py-10">Loading…</div>;
  if (!c)
    return (
      <div
        className="mx-auto max-w-3xl space-y-4 px-4 py-10"
        data-testid="not-found"
      >
        <Card>
          <h1 className="text-2xl font-black">
            We can&apos;t find that competition on this device.
          </h1>
          <p className="mt-2">
            Organizers&apos; drafts live on the device that made them until
            shared event pages are switched on. If you were sent a link, ask the
            organizer for the event page.
          </p>
          <p className="mt-3">
            <Link className="font-bold underline" href={COMPETITIONS_PATH}>
              See the calendar
            </Link>
          </p>
        </Card>
      </div>
    );

  const isMine = store.mine.some((x) => x.id === c.id);
  const mountain = mountainById(c.mountainId)?.name ?? c.mountainId;
  return (
    <div
      className="mx-auto max-w-4xl space-y-5 px-4 py-8"
      data-testid="competition-page"
    >
      <header className="space-y-2">
        <p className="text-xs font-black tracking-[0.22em] text-[#a8322d] uppercase">
          <Link href={COMPETITIONS_PATH} className="underline">
            Local competitions
          </Link>{" "}
          · {mountain}
        </p>
        <h1
          className="font-[family-name:var(--font-sesh-display)] text-3xl uppercase sm:text-5xl"
          data-testid="competition-title"
        >
          {c.title || "Untitled competition"}
        </h1>
        <StatusBadge c={c} />
        <p className="font-bold">
          {dateWords(c.date)}
          {c.startTime ? ` · ${c.startTime}` : ""}
        </p>
        {isMine ? (
          <Link
            href={`${COMPETITIONS_PATH}/organize/${c.id}`}
            className="inline-block text-sm font-bold underline"
            data-testid="manage-link"
          >
            Manage this competition (organizer)
          </Link>
        ) : null}
      </header>

      <nav aria-label="Competition sections" className="flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            data-testid={`tab-${k}`}
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
            className={`min-h-11 rounded-full border-2 border-[#2b2a27] px-4 text-sm font-extrabold uppercase ${
              tab === k
                ? "bg-[#2b2a27] text-[#efe6cf]"
                : "bg-[#efe6cf] text-[#1d1c1a]"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {tab === "overview" && <Overview c={c} />}
      {tab === "register" && <Register c={c} />}
      {tab === "board" && <Leaderboard c={c} />}
      {tab === "gallery" && <Gallery c={c} />}
      {tab === "results" && <Results c={c} />}
    </div>
  );
}

// ------------------------------------------------------------------ overview

function Overview({ c }: { c: Competition }) {
  const store = useCompetitions();
  const router = useRouter();
  const where = mountainById(c.mountainId)?.name ?? c.mountainId;
  const taken = placesTaken(c, store.data.regs);
  const announced = isAnnounced(c) || c.status === "open";
  const issues = announced ? [] : publishIssues(c, store.today);
  const sponsors = c.sponsors.filter((s) => s.confirmed);

  const sandbox = () => {
    const sb = sandboxOf(
      c.id,
      `sandbox-${store.newId()}`,
      new Date().toISOString(),
    );
    if (!sb) return;
    const r = store.dispatch({
      t: "adopt",
      competition: sb.competition,
      data: sb.data,
    });
    if (r.ok)
      router.push(`${COMPETITIONS_PATH}/${sb.competition.id}?tab=board`);
  };
  const download = () => {
    const blob = new Blob([icsFor(c, where)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${c.id}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-4">
      {!announced ? (
        <Card testId="proposal-banner" className="border-[#a8322d]">
          <h2 className="text-lg font-black uppercase">
            A proposal, not an announcement
          </h2>
          <p className="mt-1 text-sm">
            {c.demo
              ? "No resort, organizer or sponsor has agreed to this. It shows what an event on Passport looks like, with fictional riders."
              : "This is a draft. Nobody can see it or register until its organizer approves it."}{" "}
            Before a real event could be announced, an organizer would still
            need:
          </p>
          <ul
            className="mt-2 list-disc space-y-1 pl-5 text-sm"
            data-testid="needs"
          >
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          {c.demo ? (
            <div className="mt-4 flex flex-wrap gap-3">
              <Btn onClick={sandbox} testId="try-sandbox">
                Try it all in a sandbox
              </Btn>
              <Link
                href={`${COMPETITIONS_PATH}/organize?from=${c.id}`}
                className="inline-flex min-h-11 items-center rounded-full border-2 border-[#2b2a27] px-5 text-sm font-extrabold uppercase"
              >
                Organize one like it
              </Link>
            </div>
          ) : null}
          {c.demo ? (
            <p className="mt-2 text-xs opacity-80">
              The sandbox is a live copy with fictional riders: judge it, time
              it, vote, confirm the results and hand out the awards. It stays on
              this device.
            </p>
          ) : null}
        </Card>
      ) : null}

      <Card className="space-y-3">
        <p>{c.blurb}</p>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Fact k="Where" v={`${where} · ${c.venue}`} />
          <Fact
            k="Organized by"
            v={`${c.organizer.name || "—"} (${titleCase(c.organizer.kind)})`}
          />
          <Fact
            k="Format"
            v={`${titleCase(c.format)} · ${titleCase(c.discipline)}`}
          />
          <Fact k="Decided by" v={howDecided(c)} />
          <Fact k="Ski & snowboard" v={c.sports.map(titleCase).join(" & ")} />
          <Fact k="Divisions" v={c.divisions.map(titleCase).join(", ")} />
          <Fact k="Entry" v={formatMoney(c.fee)} />
          <Fact
            k="Registration"
            v={`${dateWords(c.registrationOpens)} to ${dateWords(c.registrationCloses)}`}
          />
          <Fact
            k="Places"
            v={
              c.capacity
                ? `${taken} of ${c.capacity} taken`
                : `${taken} registered`
            }
          />
          <Fact
            k="Under 18"
            v={
              c.allowMinors
                ? "Welcome, with a parent or guardian's consent"
                : "18 and over only"
            }
          />
        </dl>
        {isPaid(c) ? (
          <p className="text-sm" data-testid="payment-words">
            {paymentWords(c)}
          </p>
        ) : null}
        {isPaid(c) && c.fee.refundPolicy ? (
          <p className="text-sm">Refunds: {c.fee.refundPolicy}</p>
        ) : null}
      </Card>

      <Card className="space-y-2" testId="safety">
        <h2 className="text-lg font-black uppercase">Safety & permission</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Helmets are required for every rider, every run.</li>
          <li>
            First aid: {c.safety.firstAid || "to be named by the organizer"}.
          </li>
          <li>
            Course or feature inspected before riders use it:{" "}
            {c.safety.courseInspection ? "yes" : "not yet confirmed"}.
          </li>
          <li>
            Resort permission:{" "}
            {c.permission.status === "granted"
              ? `granted by ${c.permission.by} (on record)`
              : c.permission.status === "requested"
                ? "requested, not yet granted"
                : "not yet asked"}
            .
          </li>
          {c.method === "timed" ? (
            <li>
              Times come only from{" "}
              {c.timing?.timekeeper || "a named timekeeper"} on{" "}
              {c.timing?.course || "a resort-run race course"}. Passport has no
              stopwatch and times nobody on a public run.
            </li>
          ) : null}
        </ul>
        <details className="text-sm">
          <summary className="cursor-pointer font-bold">
            Read the waiver riders accept
          </summary>
          <p className="mt-2 whitespace-pre-wrap">
            {c.waiver || "Not written yet."}
          </p>
        </details>
      </Card>

      {sponsors.length || c.prizes.length ? (
        <Card className="space-y-2" testId="sponsors-prizes">
          <h2 className="text-lg font-black uppercase">Sponsors & prizes</h2>
          {sponsors.length ? (
            <p className="text-sm">
              Thanks to {sponsors.map((s) => s.name).join(", ")}.
            </p>
          ) : null}
          <ul className="list-disc pl-5 text-sm">
            {c.prizes.map((p) => (
              <li key={p.id}>
                {p.title}
                {p.value ? ` (${p.value})` : ""} · {prizeFor(p.for)}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Btn kind="ghost" onClick={download} testId="ics">
          Add to calendar (.ics)
        </Btn>
        <Link
          className="inline-flex min-h-11 items-center rounded-full border-2 border-[#2b2a27] px-5 text-sm font-extrabold uppercase"
          href={`${COMPETITIONS_PATH}/season/${c.mountainId}`}
        >
          Season standings
        </Link>
        <Link
          className="inline-flex min-h-11 items-center rounded-full border-2 border-[#2b2a27] px-5 text-sm font-extrabold uppercase"
          href={mountainPath(c.mountainId)}
        >
          {where} page
        </Link>
      </div>
    </div>
  );
}

const Fact = ({ k, v }: { k: string; v: string }) => (
  <div>
    <dt className="text-[11px] font-extrabold tracking-wider uppercase opacity-70">
      {k}
    </dt>
    <dd className="font-semibold">{v}</dd>
  </div>
);

function howDecided(c: Competition): string {
  if (c.method === "timed") return "Official times, best run counts";
  if (c.method === "judged")
    return `A panel of ${c.judges.length || "named"} judges`;
  if (c.method === "community") return "The crowd's vote";
  return `Judges (${c.judgedPct}%) and the crowd's vote (${100 - c.judgedPct}%)`;
}
const prizeFor = (f: string) =>
  f === "community"
    ? "crowd favourite"
    : f === "participation"
      ? "everyone who rides"
      : f.replace("place-", "place ");

export function mountainPath(id: string): string {
  return id === "silverstar"
    ? "/snow/silverstar"
    : id === "big-white"
      ? "/snow/big-white"
      : id === "winter-park"
        ? "/snow/winter-park"
        : `/snow/mountains`;
}

// ------------------------------------------------------------------ register

function Register({ c }: { c: Competition }) {
  const store = useCompetitions();
  const mine = store.data.regs.filter(
    (r) =>
      r.competitionId === c.id &&
      r.voter === store.voter &&
      r.status !== "withdrawn",
  );
  const w = registrationWindow(c, store.today);
  const [d, setD] = useState<RegistrationDraft>({
    name: "",
    ageBand: "adult",
    sport: c.sports[0] ?? "ski",
    division: c.divisions[0] ?? "beginner",
    waiverAccepted: false,
    mediaConsent: false,
    guardianConsent: false,
  });
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOk] = useState<string | null>(null);
  const set = <K extends keyof RegistrationDraft>(
    k: K,
    v: RegistrationDraft[K],
  ) => setD((x) => ({ ...x, [k]: v }));
  const issues = registerIssues(c, d, store.data.regs, store.today);
  const full = isFull(c, store.data.regs);

  const submit = () => {
    setOk(null);
    const r = store.dispatch({ t: "register", competitionId: c.id, draft: d });
    if (!r.ok) return setErr(r.error);
    setErr(null);
    setOk(
      full
        ? "You're on the waitlist. You'll move up if someone withdraws."
        : isPaid(c)
          ? "You're in. Your place is held as payment due."
          : "You're in. See you on the hill.",
    );
    setD((x) => ({ ...x, name: "", waiverAccepted: false, contact: "" }));
  };

  return (
    <div className="space-y-4">
      {mine.length ? (
        <Card className="space-y-2" testId="my-registrations">
          <h2 className="text-lg font-black uppercase">Your registrations</h2>
          <ul className="space-y-2 text-sm">
            {mine.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3">
                <strong>
                  #{r.bib} {publicName(r)}
                </strong>
                <span>
                  {titleCase(r.sport)} · {titleCase(r.division)}
                  {r.teamName ? ` · ${r.teamName}` : ""}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold uppercase">
                  {r.status === "waitlist"
                    ? "Waitlisted"
                    : r.status === "checked-in"
                      ? "Checked in"
                      : "Registered"}
                  {isPaid(c) ? ` · payment ${r.payment}` : ""}
                </span>
                <Btn
                  kind="ghost"
                  onClick={() => store.dispatch({ t: "withdraw", regId: r.id })}
                >
                  Withdraw
                </Btn>
              </li>
            ))}
          </ul>
          {isPaid(c) ? <p className="text-xs">{paymentWords(c)}</p> : null}
        </Card>
      ) : null}

      {w !== "open" ? (
        <Card testId="register-closed">
          <h2 className="text-lg font-black uppercase">
            {w === "not-yet"
              ? "Registration isn't open"
              : "Registration is closed"}
          </h2>
          <p className="mt-1 text-sm">
            {c.status === "proposed" || c.status === "draft"
              ? "This event hasn't been announced, so it takes no registrations."
              : c.status === "approved"
                ? "The organizer has approved the event but hasn't opened registration yet."
                : `Registration runs ${dateWords(c.registrationOpens)} to ${dateWords(c.registrationCloses)}.`}
          </p>
        </Card>
      ) : (
        <Card className="space-y-4" testId="register-form">
          <h2 className="text-lg font-black uppercase">
            Register {full ? "(waitlist)" : ""}
          </h2>
          <p className="text-sm">
            {isPaid(c) ? paymentWords(c) : "Free to enter."}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Your name or nickname"
              hint="Shown on the leaderboard. Under 18s show a first name only."
            >
              <input
                className={inputCls}
                value={d.name}
                onChange={(e) => set("name", e.target.value)}
                data-testid="reg-name"
                autoComplete="off"
              />
            </Field>
            <Field label="Age">
              <select
                className={inputCls}
                value={d.ageBand}
                onChange={(e) => set("ageBand", e.target.value as AgeBand)}
                data-testid="reg-age"
              >
                <option value="adult">18 or older</option>
                {c.allowMinors ? <option value="teen">13 to 17</option> : null}
                {c.allowMinors ? <option value="child">Under 13</option> : null}
              </select>
            </Field>
            <Field label="Ski or snowboard">
              <select
                className={inputCls}
                value={d.sport}
                onChange={(e) => set("sport", e.target.value as Sport)}
                data-testid="reg-sport"
              >
                {c.sports.map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Division"
              hint="Pick the one you'd be fair in. Organizers can move you."
            >
              <select
                className={inputCls}
                value={d.division}
                onChange={(e) => set("division", e.target.value as Division)}
                data-testid="reg-division"
              >
                {c.divisions.map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </select>
            </Field>
            {c.format === "team" ? (
              <Field
                label="Team name"
                hint={
                  c.team
                    ? `${c.team.min} to ${c.team.max} riders; the best ${c.team.counting} count`
                    : undefined
                }
              >
                <input
                  className={inputCls}
                  value={d.teamName ?? ""}
                  onChange={(e) => set("teamName", e.target.value)}
                  data-testid="reg-team"
                />
              </Field>
            ) : null}
            <Field
              label="Email or phone (optional)"
              hint="Only the organizer sees this, for the day-of. Never on a leaderboard."
            >
              <input
                className={inputCls}
                value={d.contact ?? ""}
                onChange={(e) => set("contact", e.target.value)}
                autoComplete="off"
              />
            </Field>
          </div>
          {d.ageBand !== "adult" ? (
            <div className="space-y-2 rounded-lg bg-white p-3">
              <Field label="Parent or guardian's name">
                <input
                  className={inputCls}
                  value={d.guardianName ?? ""}
                  onChange={(e) => set("guardianName", e.target.value)}
                  data-testid="reg-guardian"
                />
              </Field>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 size-5"
                  checked={!!d.guardianConsent}
                  onChange={(e) => set("guardianConsent", e.target.checked)}
                  data-testid="reg-guardian-consent"
                />
                I am this rider&apos;s parent or guardian and I consent to them
                taking part and accept the waiver for them.
              </label>
            </div>
          ) : null}
          <details className="text-sm">
            <summary className="cursor-pointer font-bold">The waiver</summary>
            <p className="mt-2 whitespace-pre-wrap">{c.waiver}</p>
          </details>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-5"
              checked={d.waiverAccepted}
              onChange={(e) => set("waiverAccepted", e.target.checked)}
              data-testid="reg-waiver"
            />
            I have read and accept the waiver, and I will wear a helmet.
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-5"
              checked={d.mediaConsent && d.ageBand !== "child"}
              disabled={d.ageBand === "child"}
              onChange={(e) => set("mediaConsent", e.target.checked)}
              data-testid="reg-media"
            />
            You may show my photos and clips in the gallery and highlights.
            {d.ageBand === "child"
              ? " (Not available under 13.)"
              : " (Optional. You can ride without it.)"}
          </label>
          <Say error={err} ok={okMsg} />
          <div className="flex flex-wrap items-center gap-3">
            <Btn
              onClick={submit}
              disabled={issues.length > 0}
              testId="reg-submit"
            >
              {full ? "Join the waitlist" : "Register"}
            </Btn>
            {issues.length ? (
              <span className="text-sm" data-testid="reg-why">
                {issues[0]}
              </span>
            ) : null}
          </div>
        </Card>
      )}
    </div>
  );
}

// --------------------------------------------------------------- leaderboard

function Leaderboard({ c }: { c: Competition }) {
  const { data } = useCompetitions();
  const bs = boards(c, data);
  const [pick, setPick] = useState("");
  const shown = pick ? bs.filter((b) => b.id === pick) : bs;
  return (
    <div className="space-y-4" data-testid="leaderboard">
      <Card className="space-y-1">
        <p className="text-sm font-bold">
          {c.resultsOfficial
            ? "Official results, confirmed by the organizer."
            : c.status === "live" || c.status === "complete"
              ? "Live and provisional until the organizer confirms."
              : "Nobody has ridden yet. The board fills in on the day."}
        </p>
        <p className="text-xs">
          Ranked within each sport and division, so a beginner never races an
          expert.{" "}
          {c.method === "timed"
            ? "Best run counts. Times are official, from the timekeeper."
            : howDecided(c) + "."}
        </p>
      </Card>
      {bs.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={!pick}
            onClick={() => setPick("")}
            className="min-h-11 rounded-full border-2 border-[#2b2a27] bg-[#efe6cf] px-4 text-xs font-extrabold uppercase aria-pressed:bg-[#2b2a27] aria-pressed:text-[#efe6cf]"
          >
            All
          </button>
          {bs.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={pick === b.id}
              onClick={() => setPick(b.id)}
              className="min-h-11 rounded-full border-2 border-[#2b2a27] bg-[#efe6cf] px-4 text-xs font-extrabold uppercase aria-pressed:bg-[#2b2a27] aria-pressed:text-[#efe6cf]"
            >
              {b.label}
            </button>
          ))}
        </div>
      ) : null}
      {shown.length === 0 ? (
        <Card>
          <p className="text-sm">No riders in the field yet.</p>
        </Card>
      ) : (
        shown.map((b) => (
          <Card key={b.id} testId={`board-${b.id}`} className="space-y-2">
            <h2 className="text-lg font-black uppercase">{b.label}</h2>
            <ol className="divide-y divide-[#2b2a27]/20">
              {b.rows.map((r) => (
                <li
                  key={r.key}
                  className="flex items-center gap-3 py-2 text-sm"
                >
                  <span className="w-8 text-lg font-black">
                    {r.rank ?? "–"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong>{r.name}</strong>
                    {r.team && !b.team ? (
                      <span className="opacity-70"> · {r.team}</span>
                    ) : null}
                    <span className="block text-xs opacity-70">{r.detail}</span>
                  </span>
                  <span className="font-black tabular-nums">
                    {r.display}
                    {b.unit === "points" && r.value !== null ? " pts" : ""}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        ))
      )}
    </div>
  );
}

// ------------------------------------------------------------------- gallery

function Gallery({ c }: { c: Competition }) {
  const store = useCompetitions();
  const { data } = store;
  const mine = data.regs.filter(
    (r) =>
      r.competitionId === c.id &&
      r.voter === store.voter &&
      (r.status === "registered" || r.status === "checked-in"),
  );
  const [regId, setRegId] = useState(mine[0]?.id ?? "");
  const [caption, setCaption] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [okMsg, setOk] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const entries = data.entries.filter(
    (e) => e.competitionId === c.id && e.status === "approved",
  );
  const pending = data.entries.filter(
    (e) =>
      e.competitionId === c.id &&
      e.status === "pending" &&
      mine.some((m) => m.id === e.regId),
  );
  const myVotes = data.votes.filter(
    (v) => v.competitionId === c.id && v.voter === store.voter,
  );
  const canVote =
    (c.status === "live" || c.status === "open") && !c.resultsOfficial;
  const rider = mine.find((m) => m.id === (regId || mine[0]?.id));

  const onFile = async (f: File | undefined) => {
    if (!f || !rider) return;
    setBusy(true);
    setOk(null);
    try {
      const isVideo = f.type.startsWith("video/");
      const image = isVideo ? await frameOf(f) : await shrink(f);
      const r = store.dispatch({
        t: "entry",
        regId: rider.id,
        kind: isVideo ? "video" : "photo",
        image,
        caption,
      });
      if (!r.ok) setErr(r.error);
      else {
        setErr(null);
        setCaption("");
        setOk(
          isVideo
            ? "Sent for approval. The clip stays on your phone; the crowd sees its still frame."
            : "Sent for approval. The organizer checks every submission before it's up.",
        );
      }
    } catch {
      setErr("That file didn't open as a photo or a clip.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="gallery">
      {mine.length ? (
        <Card className="space-y-3" testId="submit-media">
          <h2 className="text-lg font-black uppercase">
            Submit a photo or clip
          </h2>
          {rider && !mediaAllowed(rider) ? (
            <p className="text-sm">
              {rider.ageBand === "child"
                ? "Photos and clips from riders under 13 aren't shown publicly."
                : "You didn't agree to your pictures being shown, so submissions are off for this rider."}
            </p>
          ) : (
            <>
              {mine.length > 1 ? (
                <Field label="Submitting as">
                  <select
                    className={inputCls}
                    value={regId || mine[0]!.id}
                    onChange={(e) => setRegId(e.target.value)}
                  >
                    {mine.map((m) => (
                      <option key={m.id} value={m.id}>
                        {publicName(m)}
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              <Field
                label="Caption (optional)"
                hint="Say what you're proud of. No contact details, no dares."
              >
                <input
                  className={inputCls}
                  value={caption}
                  maxLength={140}
                  onChange={(e) => setCaption(e.target.value)}
                  data-testid="entry-caption"
                />
              </Field>
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 border-[#2b2a27] bg-[#c8641e] px-5 text-sm font-extrabold text-white uppercase">
                {busy ? "Working…" : "Choose a photo or clip"}
                <input
                  type="file"
                  accept="image/*,video/*"
                  className="sr-only"
                  data-testid="entry-file"
                  onChange={(e) => {
                    void onFile(e.target.files?.[0]);
                    e.currentTarget.value = "";
                  }}
                />
              </label>
              <Say error={err} ok={okMsg} />
            </>
          )}
          {pending.length ? (
            <p className="text-sm">
              {pending.length} waiting for the organizer to approve.
            </p>
          ) : null}
        </Card>
      ) : (
        <Card>
          <p className="text-sm">
            Register to submit your own photos and clips. Anyone can vote.
          </p>
        </Card>
      )}

      <p className="text-sm font-bold" data-testid="votes-left">
        {canVote
          ? `You have ${MAX_VOTES_PER_VOTER - myVotes.length} of ${MAX_VOTES_PER_VOTER} votes left.`
          : "Voting is closed."}
      </p>
      {entries.length === 0 ? (
        <Card>
          <p className="text-sm">Nothing approved yet.</p>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {entries.map((e) => {
            const r = data.regs.find((x) => x.id === e.regId);
            const n = new Set(
              data.votes.filter((v) => v.entryId === e.id).map((v) => v.voter),
            ).size;
            const voted = myVotes.some((v) => v.entryId === e.id);
            return (
              <li key={e.id}>
                <Card className="space-y-2 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={e.image}
                    alt={`${e.kind === "video" ? "Still from a clip" : "Photo"} by ${r ? publicName(r) : "a rider"}${e.caption ? `: ${e.caption}` : ""}`}
                    className="aspect-[16/10] w-full rounded-lg object-cover"
                  />
                  <p className="text-sm">
                    <strong>{r ? publicName(r) : "Rider"}</strong>
                    {e.caption ? ` · ${e.caption}` : ""}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-sm font-black"
                      data-testid={`votes-${e.id}`}
                    >
                      {n} vote{n === 1 ? "" : "s"}
                    </span>
                    <Btn
                      kind={voted ? "ghost" : "primary"}
                      disabled={!canVote}
                      testId={`vote-${e.id}`}
                      onClick={() => {
                        const res = store.dispatch(
                          voted
                            ? { t: "unvote", entryId: e.id }
                            : { t: "vote", entryId: e.id },
                        );
                        setErr(res.ok ? null : res.error);
                      }}
                    >
                      {voted ? "Take vote back" : "Vote"}
                    </Btn>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {!okMsg && err ? <Say error={err} /> : null}
    </div>
  );
}

// ------------------------------------------------------------------- results

function Results({ c }: { c: Competition }) {
  const { data } = useCompetitions();
  const [copied, setCopied] = useState(false);
  const aw = awards(c, data);
  const hl = highlights(c, data);
  const share = async () => {
    const text = shareText(c, data);
    try {
      if (navigator.share) await navigator.share({ title: c.title, text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      /* a cancelled share is not an error */
    }
  };
  if (!c.resultsOfficial)
    return (
      <Card testId="awards-wait">
        <h2 className="text-lg font-black uppercase">
          Awards come after the organizer confirms
        </h2>
        <p className="mt-1 text-sm">
          Until then the leaderboard is provisional, and no award is given. This
          protects a result from being announced before a score is checked.
        </p>
      </Card>
    );
  return (
    <div className="space-y-4" data-testid="awards">
      <Card className="space-y-3">
        <h2 className="text-lg font-black uppercase">Awards</h2>
        <ul className="space-y-2">
          {aw.map((a) => (
            <li
              key={a.id}
              className="rounded-lg bg-white p-3 text-sm"
              data-testid="award"
            >
              <strong>{a.title}</strong>: {a.winner}
              <span className="block text-xs opacity-70">{a.detail}</span>
              {a.prize ? (
                <span className="block text-xs">
                  Prize: {a.prize.title}
                  {a.sponsor ? ` · thanks to ${a.sponsor}` : ""}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <Btn onClick={() => void share()} testId="share">
          {copied ? "Copied" : "Share the results"}
        </Btn>
      </Card>
      {hl.length ? (
        <Card className="space-y-3" testId="highlights">
          <h2 className="text-lg font-black uppercase">Highlights</h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {hl.map((h) => (
              <li key={h.entry.id} className="space-y-1 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={h.entry.image}
                  alt={`Highlight by ${h.rider}`}
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <strong>{h.rider}</strong> · {h.votes} vote
                {h.votes === 1 ? "" : "s"}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
