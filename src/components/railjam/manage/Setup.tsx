"use client";

import { useState } from "react";
import {
  ageBandWords,
  approveListing,
  approveWaiver,
  firstAidContact,
  isManaged,
  listingIssues,
  manage,
  mgmtOf,
  setCapacity,
  setDivisions,
  setFee,
  setPolicies,
  setRegistrationWindow,
  setSafety,
  setWaiverText,
  unlist,
} from "@/domain/railjam/manage";
import type { Currency, Division } from "@/domain/railjam/types";
import { Btn, Card, Chip, Field, inputCls } from "../kit";
import { todayISO, type TabProps } from "./common";

const num = (s: string): number | null => {
  const t = s.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};
const optNum = (s: string): number | undefined => {
  const n = num(s);
  return n === null || Number.isNaN(n) ? undefined : n;
};

export function SetupTab({ event, run }: TabProps) {
  if (!isManaged(event))
    return (
      <Card title="Event management">
        <p className="mb-3 text-sm">
          This event was made before event management existed. Turn it on to add
          capacity, fees, waivers and a public listing. Nothing changes for
          riders already registered.
        </p>
        <Btn
          testId="setup-manage-on"
          onClick={() =>
            run((e, n) => manage(e, "Organizer", n), "Event management is on.")
          }
        >
          Turn on event management
        </Btn>
      </Card>
    );
  return (
    <div className="space-y-5">
      <ListingCard event={event} run={run} />
      <SafetyCard event={event} run={run} />
      <WindowCard key={`w${event.date}`} event={event} run={run} />
      <CapacityCard event={event} run={run} />
      <DivisionsCard event={event} run={run} />
      <PolicyCard event={event} run={run} />
      <FeeCard event={event} run={run} />
      <WaiverCard event={event} run={run} />
    </div>
  );
}

type P = Pick<TabProps, "event" | "run">;

function ListingCard({ event, run }: P) {
  const m = mgmtOf(event);
  const [by, setBy] = useState("");
  const [ref, setRef] = useState("");
  const issues = listingIssues(event, todayISO());
  return (
    <Card
      title="Publish"
      aside={
        m.listing ? (
          <Chip tone="ok">Listed</Chip>
        ) : (
          <Chip tone="warn">Not listed</Chip>
        )
      }
    >
      <p className="mb-3 text-sm" data-testid="setup-public-status">
        {event.demo
          ? "This is the demonstration. It is shown with a clear label and is never listed as a real event."
          : m.listing
            ? `The public can see this event and register. Approved by ${m.listing.approvedBy}; resort permission: ${m.listing.permissionRef}.`
            : "The public can't see this event or register for it. Nothing is listed until you approve it."}
      </p>
      {!event.demo ? (
        <>
          <ul className="mb-3 space-y-1 text-sm">
            {issues.length === 0 ? (
              <li>✓ Everything needed is in place.</li>
            ) : (
              issues.map((i) => <li key={i}>☐ {i}</li>)
            )}
          </ul>
          {!m.listing ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Your name">
                <input
                  data-testid="setup-listing-by"
                  className={inputCls}
                  value={by}
                  onChange={(e) => setBy(e.target.value)}
                />
              </Field>
              <Field
                label="Resort permission"
                hint="Who gave it and a reference (email, permit number)"
              >
                <input
                  data-testid="setup-listing-ref"
                  className={inputCls}
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                />
              </Field>
              <div>
                <Btn
                  testId="setup-listing-approve"
                  onClick={() =>
                    run(
                      (e, n) =>
                        approveListing(
                          e,
                          { by, permissionRef: ref },
                          n,
                          todayISO(),
                        ),
                      "Approved. The event is public and registration is open.",
                    )
                  }
                >
                  Approve and list publicly
                </Btn>
              </div>
            </div>
          ) : (
            <Btn
              kind="ghost"
              testId="setup-listing-unlist"
              onClick={() =>
                run(
                  (e, n) => unlist(e, m.listing!.approvedBy, n),
                  "Taken off the public list.",
                )
              }
            >
              Take off the public list
            </Btn>
          )}
        </>
      ) : null}
    </Card>
  );
}

function SafetyCard({ event, run }: P) {
  const m = mgmtOf(event);
  const [aid, setAid] = useState(m.safety?.firstAid ?? "");
  const contact = firstAidContact(event);
  const save = (p: Parameters<typeof setSafety>[1], said: string) =>
    run((e, n) => setSafety(e, p, m.organizer, n), said);
  return (
    <Card title="Safety" testId="setup-safety">
      <p className="mb-3 text-sm">
        The same floor every Sesh Wars event stands on before it is listed. You
        confirm each one; Passport only records that you did.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="First-aid or ski-patrol contact"
          hint={
            contact && !m.safety?.firstAid
              ? `From your volunteers: ${contact}`
              : "Or add a confirmed first-aid volunteer"
          }
        >
          <div className="flex gap-2">
            <input
              data-testid="setup-safety-firstaid"
              className={inputCls}
              value={aid}
              onChange={(e) => setAid(e.target.value)}
            />
            <Btn
              small
              kind="ghost"
              onClick={() => save({ firstAid: aid }, "Saved.")}
            >
              Save
            </Btn>
          </div>
        </Field>
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="setup-safety-inspection"
            checked={!!m.safety?.courseInspection}
            onChange={(e) =>
              save({ courseInspection: e.target.checked }, "Saved.")
            }
          />
          <span>
            <b>The feature is inspected</b> before riders use it, on the day.
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="setup-safety-insurance"
            checked={!!m.safety?.insuranceConfirmed}
            onChange={(e) =>
              save({ insuranceConfirmed: e.target.checked }, "Saved.")
            }
          />
          <span>
            <b>Insurance or the resort&apos;s sanction</b> covers the event.
          </span>
        </label>
      </div>
    </Card>
  );
}

function WindowCard({ event, run }: P) {
  const m = mgmtOf(event);
  const [o, setO] = useState(m.regOpens ?? "");
  const [c, setC] = useState(m.regCloses ?? "");
  return (
    <Card title="Registration window">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Opens">
          <input
            type="date"
            className={inputCls}
            value={o}
            onChange={(e) => setO(e.target.value)}
          />
        </Field>
        <Field label="Closes" hint={`By the event day, ${event.date}`}>
          <input
            type="date"
            className={inputCls}
            value={c}
            onChange={(e) => setC(e.target.value)}
          />
        </Field>
        <div className="flex items-end">
          <Btn
            testId="setup-window-save"
            onClick={() =>
              run(
                (e, n) =>
                  setRegistrationWindow(e, o || undefined, c || undefined, n),
                "Registration window saved.",
              )
            }
          >
            Save window
          </Btn>
        </div>
      </div>
    </Card>
  );
}

function CapacityCard({ event, run }: P) {
  const m = mgmtOf(event);
  const [total, setTotal] = useState(
    m.capacityTotal === null ? "" : String(m.capacityTotal),
  );
  const [by, setBy] = useState<Record<string, string>>(
    Object.fromEntries(
      event.divisions.map((d) => [
        d.id,
        m.capacityByDivision[d.id] === undefined
          ? ""
          : String(m.capacityByDivision[d.id]),
      ]),
    ),
  );
  return (
    <Card title="Capacity and waitlist">
      <p className="mb-3 text-sm">
        When a limit is reached, the next person to register goes on the
        waitlist. Leave a box blank for no limit.
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Whole event">
          <input
            inputMode="numeric"
            className={inputCls}
            value={total}
            onChange={(e) => setTotal(e.target.value)}
          />
        </Field>
        {event.divisions.map((d) => (
          <Field key={d.id} label={d.label}>
            <input
              inputMode="numeric"
              className={inputCls}
              value={by[d.id] ?? ""}
              onChange={(e) => setBy({ ...by, [d.id]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <div className="mt-3">
        <Btn
          testId="setup-capacity-save"
          onClick={() => {
            const t = num(total);
            if (Number.isNaN(t))
              return run(() => ({
                ok: false,
                error: "The whole-event limit is a number.",
              }));
            const per: Record<string, number> = {};
            for (const [k, v] of Object.entries(by)) {
              const n = num(v);
              if (n === null) continue;
              per[k] = n;
            }
            return run((e, n) => setCapacity(e, t, per, n), "Capacity saved.");
          }}
        >
          Save capacity
        </Btn>
      </div>
    </Card>
  );
}

const SKILLS = ["", "beginner", "intermediate", "expert", "open"] as const;

function DivisionsCard({ event, run }: P) {
  const [ds, setDs] = useState(
    event.divisions.map((d) => ({
      id: d.id,
      label: d.label,
      min: d.minAge === undefined ? "" : String(d.minAge),
      max: d.maxAge === undefined ? "" : String(d.maxAge),
      skill: d.skill ?? "",
    })),
  );
  const patch = (i: number, p: Partial<(typeof ds)[number]>) =>
    setDs(ds.map((d, j) => (j === i ? { ...d, ...p } : d)));
  return (
    <Card title="Age and skill divisions">
      <ul className="space-y-3">
        {ds.map((d, i) => (
          <li key={d.id} className="grid gap-2 sm:grid-cols-5">
            <Field label="Name">
              <input
                className={inputCls}
                value={d.label}
                onChange={(e) => patch(i, { label: e.target.value })}
              />
            </Field>
            <Field label="Youngest">
              <input
                inputMode="numeric"
                className={inputCls}
                value={d.min}
                onChange={(e) => patch(i, { min: e.target.value })}
              />
            </Field>
            <Field label="Oldest">
              <input
                inputMode="numeric"
                className={inputCls}
                value={d.max}
                onChange={(e) => patch(i, { max: e.target.value })}
              />
            </Field>
            <Field label="Skill">
              <select
                className={inputCls}
                value={d.skill}
                onChange={(e) => patch(i, { skill: e.target.value })}
              >
                {SKILLS.map((s) => (
                  <option key={s} value={s}>
                    {s || "Not set"}
                  </option>
                ))}
              </select>
            </Field>
            <p className="self-end pb-3 text-xs text-[#14202e]/80">
              {ageBandWords({
                id: d.id,
                label: d.label,
                minAge: optNum(d.min),
                maxAge: optNum(d.max),
              })}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <Btn
          testId="setup-divisions-save"
          onClick={() =>
            run((e, n) => {
              const out: Division[] = ds.map((d) => ({
                id: d.id,
                label: d.label.trim(),
                minAge: optNum(d.min),
                maxAge: optNum(d.max),
                skill: d.skill ? (d.skill as Division["skill"]) : undefined,
              }));
              return setDivisions(e, out, n);
            }, "Divisions saved.")
          }
        >
          Save divisions
        </Btn>
      </div>
    </Card>
  );
}

function PolicyCard({ event, run }: P) {
  const m = mgmtOf(event);
  const [age, setAge] = useState(String(m.minorAge));
  return (
    <Card title="Guardians, waitlist and check-in">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Guardian consent under age"
          hint="Riders younger than this need a parent or guardian to sign."
        >
          <div className="flex gap-2">
            <input
              inputMode="numeric"
              className={inputCls}
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
            <Btn
              small
              kind="ghost"
              onClick={() =>
                run(
                  (e, n) => setPolicies(e, { minorAge: Number(age) }, n),
                  "Saved.",
                )
              }
            >
              Save
            </Btn>
          </div>
        </Field>
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="setup-autopromote"
            checked={m.autoPromote}
            onChange={(e) =>
              run(
                (ev, n) =>
                  setPolicies(ev, { autoPromote: e.target.checked }, n),
                "Saved.",
              )
            }
          />
          <span>
            <b>Offer freed places automatically.</b> Off by default: you tap
            &ldquo;Offer place&rdquo; yourself.
          </span>
        </label>
        <label className="flex min-h-11 items-start gap-2 text-sm">
          <input
            type="checkbox"
            data-testid="setup-selfcheckin"
            checked={m.selfCheckIn}
            onChange={(e) =>
              run(
                (ev, n) =>
                  setPolicies(ev, { selfCheckIn: e.target.checked }, n),
                "Saved.",
              )
            }
          />
          <span>
            <b>Riders can check themselves in</b> on the day with their code,
            once waiver and fee are in order.
          </span>
        </label>
      </div>
    </Card>
  );
}

function FeeCard({ event, run }: P) {
  const f = mgmtOf(event).fee;
  const [dollars, setDollars] = useState(f.cents ? String(f.cents / 100) : "");
  const [cur, setCur] = useState<Currency>(f.currency);
  const [how, setHow] = useState(f.howToPay);
  const [pol, setPol] = useState(f.refundPolicy);
  const [until, setUntil] = useState(f.fullRefundUntil ?? "");
  const [pct, setPct] = useState(String(f.refundPercentAfter));
  return (
    <Card title="Entry fee and refunds">
      <p className="mb-3 text-sm font-semibold">
        Passport collects no money: you collect it and record it here.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Entry fee" hint="Leave blank or 0 for free entry">
          <input
            inputMode="decimal"
            className={inputCls}
            value={dollars}
            onChange={(e) => setDollars(e.target.value)}
          />
        </Field>
        <Field label="Currency">
          <select
            className={inputCls}
            value={cur}
            onChange={(e) => setCur(e.target.value as Currency)}
          >
            <option value="CAD">CAD</option>
            <option value="USD">USD</option>
          </select>
        </Field>
        <Field label="How riders pay you">
          <input
            className={inputCls}
            value={how}
            onChange={(e) => setHow(e.target.value)}
          />
        </Field>
        <Field label="Refund policy">
          <input
            className={inputCls}
            value={pol}
            onChange={(e) => setPol(e.target.value)}
          />
        </Field>
        <Field label="Full refund until">
          <input
            type="date"
            className={inputCls}
            value={until}
            onChange={(e) => setUntil(e.target.value)}
          />
        </Field>
        <Field label="Refund after that (%)">
          <input
            inputMode="numeric"
            className={inputCls}
            value={pct}
            onChange={(e) => setPct(e.target.value)}
          />
        </Field>
      </div>
      <div className="mt-3">
        <Btn
          testId="setup-fee-save"
          onClick={() =>
            run(
              (e, n) =>
                setFee(
                  e,
                  {
                    cents: Math.round((Number(dollars) || 0) * 100),
                    currency: cur,
                    howToPay: how.trim(),
                    refundPolicy: pol.trim(),
                    fullRefundUntil: until || undefined,
                    refundPercentAfter: Number(pct) || 0,
                  },
                  n,
                ),
              "Fee saved.",
            )
          }
        >
          Save fee
        </Btn>
      </div>
    </Card>
  );
}

function WaiverCard({ event, run }: P) {
  const w = mgmtOf(event).waiver;
  const [text, setText] = useState(w.text);
  const [by, setBy] = useState("");
  return (
    <Card
      title="Waiver"
      aside={
        w.approvedBy ? (
          <Chip tone="ok">Approved by {w.approvedBy}</Chip>
        ) : (
          <Chip tone="warn">Not approved</Chip>
        )
      }
    >
      <p className="mb-2 text-xs text-[#14202e]/80">
        Version {w.version}. Riders sign the version that is approved. Changing
        the text clears the approval.
      </p>
      {w.text.startsWith("TEMPLATE WORDING") ? (
        <p className="mb-2 rounded-lg bg-[#fff1c7] px-3 py-2 text-sm text-[#6b4b00]">
          Template wording: not legal advice. Replace it with the resort&apos;s
          own waiver, reviewed by whoever insures the event.
        </p>
      ) : null}
      <textarea
        data-testid="setup-waiver-text"
        rows={7}
        className={`${inputCls} font-mono text-sm`}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Btn
          kind="ghost"
          testId="setup-waiver-save"
          onClick={() =>
            run((e, n) => setWaiverText(e, text, n), "Waiver text saved.")
          }
        >
          Save text
        </Btn>
        <Field label="Approve with your name">
          <input
            data-testid="setup-waiver-approve-by"
            className={inputCls}
            value={by}
            onChange={(e) => setBy(e.target.value)}
          />
        </Field>
        <Btn
          testId="setup-waiver-approve"
          onClick={() =>
            run((e, n) => approveWaiver(e, by, n), "Waiver approved.")
          }
        >
          Approve this waiver
        </Btn>
      </div>
      <p className="mt-2 text-xs text-[#14202e]/80">
        Save the text first if you edited it, then approve.
      </p>
    </Card>
  );
}
