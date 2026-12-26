"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { registerRider, schedule } from "@/domain/railjam/operations";
import {
  ageBandWords,
  ageFits,
  ageOn,
  checkInCode,
  isManaged,
  mgmtOf,
  money,
  register,
  registrationWindow,
  suggestDivision,
  waiverState,
  waitlistPosition,
  withdrawRider,
} from "@/domain/railjam/manage";
import { spotsWords } from "./Landing";
import { todayISO } from "./manage/common";
import {
  achievementsFor,
  boards,
  runScores,
  shareTextFor,
  type Achievement,
} from "@/domain/railjam/scoring";
import {
  brandOf,
  type RailEvent,
  type ScoreEntry,
} from "@/domain/railjam/types";
import {
  Btn,
  Card,
  Chip,
  dateWords,
  Field,
  fmt,
  inputCls,
  Loading,
  NotFound,
  Page,
  Poster,
  Qr,
  rjBase,
  useOrigin,
  Say,
  sportWord,
} from "./kit";
import { newId, useRailJam } from "./store";

const TONE: Record<Achievement["tone"], string> = {
  gold: "#c99700",
  silver: "#7f8b99",
  bronze: "#a8643a",
  ice: "#2f7fd1",
};

export function Register({ eventId }: { eventId: string }) {
  const { ready, eventById, update } = useRailJam();
  const router = useRouter();
  const [f, setF] = useState({
    name: "",
    sport: "snowboard" as "ski" | "snowboard",
    divisionId: "",
    hometown: "",
    bio: "",
    contact: "",
    waiver: false,
  });
  const [err, setErr] = useState<string | null>(null);
  if (!ready)
    return (
      <Page nav="register">
        <Loading />
      </Page>
    );
  const event = eventById(eventId);
  if (!event)
    return (
      <Page nav="register">
        <NotFound what="event" />
      </Page>
    );
  if (isManaged(event))
    return <ManagedRegister eventId={eventId} event={event} />;
  const closed = event.status === "complete";
  const divisionId = f.divisionId || event.divisions[0]?.id || "";
  const submit = () => {
    setErr(null);
    const id = newId();
    const r = update(eventId, (e, now) =>
      registerRider(
        e,
        {
          name: f.name,
          sport: f.sport,
          divisionId,
          hometown: f.hometown,
          bio: f.bio,
          contact: f.contact,
          waiverAccepted: f.waiver,
          demo: false,
        },
        id,
        now,
      ),
    );
    if (!r.ok) return setErr(r.error);
    router.push(`${rjBase}/${eventId}/rider/${id}?welcome=1`);
  };
  return (
    <Page event={event} nav="register">
      <h1 className="text-3xl font-black tracking-tight">Register to ride</h1>
      <p className="text-sm text-[#14202e]/75">
        {event.title} · {dateWords(event.date)}
        {event.demo ? " (demonstration date)" : ""}. It takes under a minute:
        name, ski or board, division, waiver.
      </p>
      {closed ? (
        <Card>
          <p>Registration is closed. The event is finished.</p>
        </Card>
      ) : (
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="space-y-4"
            data-testid="rj-register-form"
          >
            <Field
              label="Rider name"
              hint="Shown on the standings and your profile. 24 characters at most."
            >
              <input
                data-testid="reg-name"
                className={inputCls}
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
                autoComplete="off"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ski or snowboard">
                <select
                  data-testid="reg-sport"
                  className={inputCls}
                  value={f.sport}
                  onChange={(e) =>
                    setF({ ...f, sport: e.target.value as "ski" | "snowboard" })
                  }
                >
                  <option value="snowboard">Snowboard</option>
                  <option value="ski">Ski</option>
                </select>
              </Field>
              <Field label="Division">
                <select
                  data-testid="reg-division"
                  className={inputCls}
                  value={divisionId}
                  onChange={(e) => setF({ ...f, divisionId: e.target.value })}
                >
                  {event.divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Home town (optional)">
                <input
                  className={inputCls}
                  value={f.hometown}
                  onChange={(e) => setF({ ...f, hometown: e.target.value })}
                />
              </Field>
              <Field
                label="Contact (optional)"
                hint="Only the organizer sees this. Never shown publicly."
              >
                <input
                  className={inputCls}
                  value={f.contact}
                  onChange={(e) => setF({ ...f, contact: e.target.value })}
                />
              </Field>
            </div>
            <Field
              label="One line about you (optional)"
              hint="Shown on your rider profile."
            >
              <input
                className={inputCls}
                maxLength={160}
                value={f.bio}
                onChange={(e) => setF({ ...f, bio: e.target.value })}
              />
            </Field>
            <label className="flex items-start gap-3 rounded-xl bg-[#f4f6f9] p-3 text-sm">
              <input
                data-testid="reg-waiver"
                type="checkbox"
                className="mt-1 h-5 w-5"
                checked={f.waiver}
                onChange={(e) => setF({ ...f, waiver: e.target.checked })}
              />
              <span>
                I accept the organizer&apos;s waiver and will wear a helmet.{" "}
                {event.demo ? (
                  <em>
                    Demonstration text: a real organizer supplies their own
                    waiver, reviewed by whoever insures the event.
                  </em>
                ) : null}
              </span>
            </label>
            <Say error={err} />
            <Btn type="submit" testId="reg-submit">
              Register
            </Btn>
          </form>
        </Card>
      )}
    </Page>
  );
}

function ManagedRegister({
  eventId,
  event,
}: {
  eventId: string;
  event: RailEvent;
}) {
  const { update } = useRailJam();
  const router = useRouter();
  const m = mgmtOf(event);
  const [f, setF] = useState({
    name: "",
    sport: "snowboard" as "ski" | "snowboard",
    divisionId: "",
    birth: "",
    hometown: "",
    contact: "",
    waiver: false,
    signed: "",
    gName: "",
    gRel: "Parent",
    gContact: "",
    gSigned: "",
  });
  const [err, setErr] = useState<string | null>(null);
  const win = registrationWindow(event, todayISO());
  const age = f.birth ? ageOn(f.birth, event.date) : null;
  const minor = age !== null && age < m.minorAge;
  const fit = suggestDivision(event, age);
  const divisionId = f.divisionId || fit?.id || event.divisions[0]?.id || "";
  const div = event.divisions.find((d) => d.id === divisionId);
  const refused =
    win === "closed"
      ? "Registration is closed."
      : win === "not-yet"
        ? m.regOpens && todayISO() < m.regOpens
          ? `Registration opens ${m.regOpens}.`
          : "Registration isn't open yet: the organizer hasn't published this event."
        : !m.waiver.approvedBy
          ? "Registration opens once the organizer approves the waiver."
          : null;
  const submit = () => {
    setErr(null);
    if (!f.waiver) return setErr("Tick the box to accept the waiver.");
    if (div && age !== null && !ageFits(div, age)) {
      const s = suggestDivision(event, age);
      return setErr(
        `${div.label} is for ${ageBandWords(div)}; you'll be ${age} on the day.${s ? ` Try ${s.label}.` : ""}`,
      );
    }
    const id = newId();
    const r = update(eventId, (e, now) =>
      register(
        e,
        {
          name: f.name,
          sport: f.sport,
          divisionId,
          birthDate: f.birth || undefined,
          hometown: f.hometown,
          contact: f.contact,
          signedName: f.signed,
          guardian: minor
            ? {
                name: f.gName,
                relationship: f.gRel,
                contact: f.gContact,
                signedName: f.gSigned,
              }
            : undefined,
        },
        id,
        now,
        { today: todayISO() },
      ),
    );
    if (!r.ok) return setErr(r.error);
    router.push(`${rjBase}/${eventId}/rider/${id}?welcome=1`);
  };
  return (
    <Page event={event} nav="register">
      <h1 className="text-3xl font-black tracking-tight">Register to ride</h1>
      <p className="text-sm text-[#14202e]/75">
        {event.title} · {dateWords(event.date)}
        {event.demo ? " (demonstration date)" : ""}.
      </p>
      {refused ? (
        <Card testId="reg-refused">
          <p>{refused}</p>
        </Card>
      ) : (
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="space-y-4"
            data-testid="rj-register-form"
          >
            <Field label="Rider name" hint="Shown on the standings.">
              <input
                data-testid="reg-name"
                className={inputCls}
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
                autoComplete="off"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="Birth date"
                hint="Decides your division and the waiver. Only the organizer sees it."
              >
                <input
                  data-testid="reg-birth"
                  type="date"
                  className={inputCls}
                  value={f.birth}
                  onChange={(e) => setF({ ...f, birth: e.target.value })}
                />
              </Field>
              <Field label="Ski or snowboard">
                <select
                  data-testid="reg-sport"
                  className={inputCls}
                  value={f.sport}
                  onChange={(e) =>
                    setF({ ...f, sport: e.target.value as "ski" | "snowboard" })
                  }
                >
                  <option value="snowboard">Snowboard</option>
                  <option value="ski">Ski</option>
                </select>
              </Field>
              <Field label="Division">
                <select
                  data-testid="reg-division"
                  className={inputCls}
                  value={divisionId}
                  onChange={(e) => setF({ ...f, divisionId: e.target.value })}
                >
                  {event.divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label} ({ageBandWords(d)}): {spotsWords(event, d.id)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Home town (optional)">
                <input
                  className={inputCls}
                  value={f.hometown}
                  onChange={(e) => setF({ ...f, hometown: e.target.value })}
                />
              </Field>
              <Field
                label={minor ? "Your contact (optional)" : "Email or phone"}
                hint="Only the organizer sees this."
              >
                <input
                  data-testid="reg-contact"
                  className={inputCls}
                  value={f.contact}
                  onChange={(e) => setF({ ...f, contact: e.target.value })}
                />
              </Field>
            </div>
            {minor ? (
              <fieldset
                data-testid="reg-guardian"
                className="space-y-3 rounded-xl border-2 border-[var(--rj-accent)] p-3"
              >
                <legend className="px-1 text-sm font-black">
                  Parent or guardian (riders under {m.minorAge})
                </legend>
                <p className="text-xs text-[#14202e]/80">
                  The guardian&apos;s contact is where reminders go.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Guardian name">
                    <input
                      data-testid="reg-guardian-name"
                      className={inputCls}
                      value={f.gName}
                      onChange={(e) => setF({ ...f, gName: e.target.value })}
                    />
                  </Field>
                  <Field label="Relationship">
                    <input
                      className={inputCls}
                      value={f.gRel}
                      onChange={(e) => setF({ ...f, gRel: e.target.value })}
                    />
                  </Field>
                  <Field label="Guardian email or phone">
                    <input
                      data-testid="reg-guardian-contact"
                      className={inputCls}
                      value={f.gContact}
                      onChange={(e) => setF({ ...f, gContact: e.target.value })}
                    />
                  </Field>
                  <Field label="Guardian types their full name to consent">
                    <input
                      data-testid="reg-guardian-signed"
                      className={inputCls}
                      value={f.gSigned}
                      onChange={(e) => setF({ ...f, gSigned: e.target.value })}
                    />
                  </Field>
                </div>
              </fieldset>
            ) : null}
            <div>
              <p className="text-sm font-black">
                Waiver (version {m.waiver.version})
              </p>
              <div
                data-testid="reg-waiver-text"
                className="mt-1 max-h-40 overflow-y-auto rounded-xl bg-[#f4f6f9] p-3 text-sm whitespace-pre-wrap"
              >
                {m.waiver.text}
              </div>
              <label className="mt-2 flex items-start gap-3 text-sm">
                <input
                  data-testid="reg-waiver"
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={f.waiver}
                  onChange={(e) => setF({ ...f, waiver: e.target.checked })}
                />
                <span>I have read and accept the waiver.</span>
              </label>
              <div className="mt-2">
                <Field label="Type your full name to sign">
                  <input
                    data-testid="reg-signed"
                    className={inputCls}
                    value={f.signed}
                    onChange={(e) => setF({ ...f, signed: e.target.value })}
                  />
                </Field>
              </div>
            </div>
            <p className="text-sm" data-testid="reg-fee">
              {m.fee.cents > 0 ? (
                <>
                  <strong>Entry {money(m.fee.cents, m.fee.currency)}.</strong>{" "}
                  Pay the organizer: {m.fee.howToPay || "they'll tell you how"}.
                  Passport collects no money. {m.fee.refundPolicy}
                </>
              ) : (
                <strong>Free entry.</strong>
              )}
            </p>
            <Say error={err} />
            <Btn type="submit" testId="reg-submit">
              Register
            </Btn>
          </form>
        </Card>
      )}
    </Page>
  );
}

function ShareCard({
  event,
  name,
  a,
  url,
  text,
}: {
  event: RailEvent;
  name: string;
  a?: Achievement;
  url: string;
  text: string;
}) {
  const brand = brandOf(event.resortId);
  const [say, setSay] = useState<string | null>(null);
  const svg = (() => {
    const esc = (s: string) =>
      s.replace(
        /[&<>"]/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
      );
    return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080"><rect width="1080" height="1080" fill="${brand.deep}"/><rect y="760" width="1080" height="320" fill="${brand.accent}"/><path d="M0 700 L420 560 L1080 740 L1080 1080 L0 1080Z" fill="rgba(255,255,255,.1)"/><text x="72" y="140" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="44" fill="#fff" opacity=".85">${esc(brand.mountain.toUpperCase())} ${esc(brand.tagline.toUpperCase())}</text><text x="72" y="206" font-family="Arial,Helvetica,sans-serif" font-size="34" fill="#fff" opacity=".7">${esc(event.title)}</text><text x="72" y="520" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-size="${name.length > 14 ? 96 : 120}" fill="#fff">${esc(name)}</text><text x="72" y="620" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="64" fill="#fff">${esc(a ? a.title : "Dropped in")}</text><text x="72" y="690" font-family="Arial,Helvetica,sans-serif" font-size="40" fill="#fff" opacity=".8">${esc(a ? a.detail : event.title)}</text><text x="72" y="960" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="34" fill="#fff">${event.demo ? "DEMONSTRATION · FICTIONAL RIDER" : esc(dateWords(event.date))}</text><text x="72" y="1010" font-family="Arial,Helvetica,sans-serif" font-size="28" fill="#fff" opacity=".85">${esc(url.replace(/^https?:\/\//, ""))}</text></svg>`;
  })();
  const png = async () => {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    c.getContext("2d")!.drawImage(img, 0, 0);
    const blob: Blob | null = await new Promise((r) =>
      c.toBlob(r, "image/png"),
    );
    if (!blob) return setSay("Couldn't make the image.");
    const file = new File(
      [blob],
      `${name.replace(/\W+/g, "-").toLowerCase()}-rail-jam.png`,
      { type: "image/png" },
    );
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text });
        return setSay("Shared.");
      } catch {
        /* cancelled: fall through to download */
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(a.href);
    setSay("Image saved to your downloads.");
  };
  const link = async () => {
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(text);
        setSay("Copied. Paste it anywhere.");
      }
    } catch {
      setSay("Couldn't share from here. Copy the link from the address bar.");
    }
  };
  return (
    <Card title="Share it" testId="rj-share">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        data-testid="rj-share-card"
        alt={`Share card: ${name}, ${a?.title ?? "dropped in"}`}
        className="w-full max-w-sm rounded-2xl border border-[#d5dde8]"
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Btn testId="rj-share-image" onClick={() => void png()}>
          Save or share the image
        </Btn>
        <Btn kind="ghost" testId="rj-share-link" onClick={() => void link()}>
          Share the link
        </Btn>
      </div>
      <Say ok={say} />
    </Card>
  );
}

function Clips({ event, riderId }: { event: RailEvent; riderId: string }) {
  const mine = event.highlights.filter((h) => h.riderId === riderId);
  const [local, setLocal] = useState<{ url: string; name: string }[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  return (
    <Card title="Video highlights" testId="rj-rider-highlights">
      {mine.length + local.length === 0 ? (
        <p className="text-sm text-[#14202e]/80">
          No highlights yet. The organizer adds clips here as they come in, or
          you can play one from your phone below.
        </p>
      ) : null}
      <ul className="grid gap-3 sm:grid-cols-2">
        {mine.map((h) => (
          <li key={h.id}>
            <Poster hue={h.hue} title={h.title} />
            <p className="mt-1 text-sm font-bold">{h.title}</p>
            <p className="text-xs">
              {h.url ? (
                <a
                  href={h.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold underline"
                >
                  Watch the clip
                </a>
              ) : (
                <Chip tone="warn">
                  Placeholder frame · no video in the demo
                </Chip>
              )}
            </p>
          </li>
        ))}
        {local.map((c) => (
          <li key={c.url}>
            <video
              src={c.url}
              controls
              playsInline
              className="w-full rounded-xl bg-black"
            />
            <p className="mt-1 text-sm font-bold">{c.name}</p>
            <p className="text-xs text-[#14202e]/80">
              Plays from your phone only. The organizer links it publicly.
            </p>
          </li>
        ))}
      </ul>
      <input
        ref={ref}
        type="file"
        accept="video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f)
            setLocal((l) => [
              ...l,
              { url: URL.createObjectURL(f), name: f.name },
            ]);
        }}
      />
      <div className="mt-3">
        <Btn kind="ghost" small onClick={() => ref.current?.click()}>
          Play a clip from my phone
        </Btn>
      </div>
    </Card>
  );
}

export function RiderProfile({
  eventId,
  riderId,
  welcome,
}: {
  eventId: string;
  riderId: string;
  welcome?: boolean;
}) {
  const { ready, eventById, logOf, update } = useRailJam();
  const origin = useOrigin();
  if (!ready)
    return (
      <Page nav="rider">
        <Loading what="rider" />
      </Page>
    );
  const event = eventById(eventId);
  const rider = event?.riders.find((r) => r.id === riderId);
  if (!event || !rider)
    return (
      <Page nav="rider">
        <NotFound what="rider" />
      </Page>
    );
  const log: ScoreEntry[] = logOf(eventId);
  const path = `${rjBase}/${eventId}/rider/${riderId}`;
  const url = `${origin}${path}`;
  const rs = runScores(event, log)
    .filter((r) => r.riderId === riderId)
    .sort((a, b) => a.run - b.run);
  const row = boards(event, log)
    .find((b) => b.divisionId === rider.divisionId)
    ?.rows.find((r) => r.rider.id === riderId);
  const ach = achievementsFor(event, log, riderId);
  const sched = schedule(event);
  const mySlots = sched.filter((s) => s.heat.riderIds.includes(riderId));
  const divLabel = event.divisions.find(
    (d) => d.id === rider.divisionId,
  )?.label;
  const managed = isManaged(event);
  const wl = rider.status === "waitlisted";
  const ws = waiverState(event, rider);
  const pay = rider.payment;
  return (
    <Page event={event} nav="rider">
      {welcome ? (
        <Say
          ok={
            wl
              ? `You're on the waitlist, ${rider.name}: position ${waitlistPosition(event, riderId)}. The organizer will message you if a place opens.`
              : `You're registered, ${rider.name}. Your bib is ${rider.bib}. Bring this page (or its QR code) to check-in.`
          }
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-4">
        <span
          className="grid h-20 w-20 place-items-center rounded-2xl text-3xl font-black text-white"
          style={{ background: "var(--rj-accent)" }}
        >
          {rider.bib}
        </span>
        <div>
          <h1
            data-testid="rider-name"
            className="text-3xl font-black tracking-tight"
          >
            {rider.name}
          </h1>
          <p className="text-sm text-[#14202e]/80">
            {sportWord(rider.sport)} · {divLabel}
            {rider.hometown ? ` · ${rider.hometown}` : ""}
          </p>
          <div className="mt-1 flex gap-2">
            {rider.demo ? <Chip tone="warn">Fictional rider</Chip> : null}
            <Chip tone={rider.status === "checked-in" ? "ok" : "plain"}>
              {rider.status === "checked-in"
                ? "Checked in"
                : rider.status === "withdrawn"
                  ? "Withdrawn"
                  : wl
                    ? `Waitlist #${waitlistPosition(event, riderId)}`
                    : "Registered"}
            </Chip>
          </div>
        </div>
      </div>
      {managed && rider.status !== "withdrawn" ? (
        <Card title="Your entry" testId="rider-entry">
          {!wl ? (
            <div
              data-testid="rider-code"
              className="mb-3 rounded-2xl p-4 text-center text-white"
              style={{ background: "var(--rj-deep)" }}
            >
              <p className="text-xs font-bold uppercase">Your check-in code</p>
              <p className="text-5xl font-black tracking-[0.2em]">
                {checkInCode(event, rider)}
              </p>
              <Link
                href={`${rjBase}/${event.id}/checkin`}
                className="mt-2 inline-flex min-h-11 items-center text-sm font-bold underline"
              >
                Check in on your phone
              </Link>
            </div>
          ) : null}
          <ul className="space-y-1 text-sm">
            <li data-testid="rider-waiver">
              {ws === "done"
                ? "Waiver signed."
                : ws === "needs-guardian"
                  ? "Waiver: a parent or guardian still needs to give consent. See the desk."
                  : ws === "outdated"
                    ? "Waiver: it changed since you signed. Please sign again at the desk."
                    : "Waiver: not signed yet. See the desk before you ride."}
            </li>
            <li data-testid="rider-pay">
              {pay && pay.state === "unpaid"
                ? `Entry fee: unpaid (${money(pay.dueCents - pay.paidCents, mgmtOf(event).fee.currency)}). Pay the organizer as described: ${mgmtOf(event).fee.howToPay || "ask the organizer"}.`
                : pay && pay.state === "paid"
                  ? "Entry fee: paid."
                  : pay && pay.state === "waived"
                    ? "Entry fee: waived."
                    : pay && pay.state !== "none"
                      ? `Entry fee: ${pay.state}.`
                      : "Free entry."}
            </li>
          </ul>
          {rider.status !== "checked-in" ? (
            <div className="mt-3">
              <Btn
                small
                kind="ghost"
                testId="rider-withdraw"
                onClick={() => {
                  if (window.confirm("Withdraw from this event?"))
                    update(eventId, (e, now) => withdrawRider(e, riderId, now));
                }}
              >
                Withdraw
              </Btn>
            </div>
          ) : null}
        </Card>
      ) : null}
      {rider.bio ? <p className="text-sm">{rider.bio}</p> : null}
      {ach.length ? (
        <ul data-testid="rj-achievements" className="flex flex-wrap gap-2">
          {ach.map((a) => (
            <li
              key={a.id}
              className="rounded-2xl border-2 bg-white px-3 py-2"
              style={{ borderColor: TONE[a.tone] }}
            >
              <p className="text-sm font-black" style={{ color: TONE[a.tone] }}>
                {a.title}
              </p>
              <p className="text-xs text-[#14202e]/80">{a.detail}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Your schedule" testId="rj-rider-schedule">
          {mySlots.length ? (
            mySlots.map(({ heat, time }) => (
              <p key={heat.id} className="text-sm">
                <strong className="tabular-nums">{time}</strong> · {heat.name} ·
                rider {heat.riderIds.indexOf(riderId) + 1} of{" "}
                {heat.riderIds.length} · {event.runs} runs{" "}
                {heat.status === "running" ? (
                  <Chip tone="live">Live</Chip>
                ) : heat.status === "done" ? (
                  <Chip tone="ok">Done</Chip>
                ) : null}
              </p>
            ))
          ) : (
            <p className="text-sm text-[#14202e]/80">
              Heats are posted after check-in. First ride is at{" "}
              {event.startTime}. Check in at the desk and your heat appears
              here.
            </p>
          )}
        </Card>
        <Card title="Results" testId="rj-rider-results">
          {row ? (
            <p className="text-sm">
              <Chip tone={row.provisional ? "warn" : "ok"}>
                {row.provisional ? "Provisional" : "Official"}
              </Chip>{" "}
              <strong className="ml-1 text-2xl tabular-nums">
                {row.tied ? "T" : ""}
                {row.rank}
              </strong>{" "}
              in {divLabel} · score <strong>{fmt(row.score)}</strong>
            </p>
          ) : (
            <p className="text-sm text-[#14202e]/80">No scored runs yet.</p>
          )}
          <ul className="mt-2 text-sm">
            {rs.map((r) => (
              <li
                key={`${r.heatId}${r.run}`}
                className="flex justify-between border-b border-[#e7ecf3] py-1"
              >
                <span>
                  {event.heats.find((h) => h.id === r.heatId)?.name} · run{" "}
                  {r.run}
                </span>
                <span className="font-bold tabular-nums">
                  {fmt(r.score)}
                  {r.complete ? "" : " …"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Clips event={event} riderId={riderId} />
      <ShareCard
        event={event}
        name={rider.name}
        a={
          ach.find((x) => ["champion", "podium", "finalist"].includes(x.id)) ??
          ach[0]
        }
        url={url}
        text={shareTextFor(event, log, riderId, url)}
      />
      <Card title="Your page">
        <div className="flex flex-wrap items-center gap-5">
          <Qr path={path} size={120} label="Your rider page" />
          <p className="max-w-xs text-sm">
            Friends and family can scan this to follow your runs.{" "}
            <Link
              href={`${rjBase}/${event.id}`}
              className="font-bold underline"
            >
              Live standings
            </Link>
          </p>
        </div>
      </Card>
    </Page>
  );
}
