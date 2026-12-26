"use client";

import { useState } from "react";
import { checkIn } from "@/domain/railjam/operations";
import {
  ageBandWords,
  checkInCode,
  checkInGated,
  isManaged,
  isMinor,
  mgmtOf,
  money,
  nextOnWaitlist,
  promote,
  readiness,
  recordPayment,
  refund,
  refundSuggestion,
  register,
  signWaiver,
  waitlistPosition,
  waiveFee,
  waiverState,
  withdrawRider,
} from "@/domain/railjam/manage";
import type { RailEvent, Rider } from "@/domain/railjam/types";
import { Btn, Card, Chip, Field, inputCls, Say, sportWord } from "../kit";
import { newId } from "../store";
import { EditRider } from "./EditRider";
import { todayISO, type TabProps } from "./common";

function download(name: string, text: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

type Filter = "all" | "attention" | "waitlist" | "notin";
type Panel = { id: string; kind: "pay" | "refund" | "waiver" | "waive" };

const toCents = (s: string) => Math.round((Number(s) || 0) * 100);

export function PeopleTab({ event, run }: TabProps) {
  const managed = isManaged(event);
  const m = mgmtOf(event);
  const cur = m.fee.currency;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [held, setHeld] = useState<Record<string, string[]>>({});
  const [note, setNote] = useState<string | null>(null);
  const [amt, setAmt] = useState("");
  const [why, setWhy] = useState("");
  const [sig, setSig] = useState({
    name: "",
    gName: "",
    gRel: "",
    gContact: "",
    gSigned: "",
  });
  const [add, setAdd] = useState({
    name: "",
    sport: "snowboard" as "ski" | "snowboard",
    divisionId: event.divisions[0]?.id ?? "",
    birthDate: "",
    contact: "",
    waiverSigned: true,
    signedName: "",
    gName: "",
    gContact: "",
    gSigned: "",
  });

  const today = todayISO();
  const attention = (r: Rider) =>
    r.status !== "withdrawn" &&
    r.status !== "waitlisted" &&
    readiness(event, r).length > 0;
  const rs = event.riders
    .filter((r) => r.name.toLowerCase().includes(q.toLowerCase()))
    .filter((r) =>
      filter === "all"
        ? true
        : filter === "attention"
          ? attention(r)
          : filter === "waitlist"
            ? r.status === "waitlisted"
            : r.status === "registered",
    );
  const here = event.riders.filter((r) => r.status === "checked-in").length;
  const tot = event.riders.filter(
    (r) => r.status !== "withdrawn" && r.status !== "waitlisted",
  ).length;

  const tryCheckIn = (r: Rider, override = false) => {
    const open = readiness(event, r);
    if (open.length && !override) {
      setHeld({ ...held, [r.id]: open });
      return;
    }
    setHeld({ ...held, [r.id]: [] });
    run(
      (e, n) => checkInGated(e, r.id, n, override),
      `${r.name} is checked in.`,
    );
  };

  const checkInAll = () => {
    const regd = event.riders.filter((r) => r.status === "registered");
    const blocked: string[] = [];
    // M2283: anyone held back gets their own "Let through anyway" on their row
    const hold: Record<string, string[]> = { ...held };
    let n = 0;
    for (const r of regd) {
      const open = readiness(event, r);
      if (open.length) {
        blocked.push(`${r.name} (${open.join(", ").toLowerCase()})`);
        hold[r.id] = open;
        continue;
      }
      if (run((e, now) => checkInGated(e, r.id, now))) n++;
    }
    setHeld(hold);
    setNote(
      `${n} checked in.${blocked.length ? ` ${blocked.length} held back: ${blocked.join("; ")}.` : ""}`,
    );
  };

  const openPanel = (r: Rider, kind: Panel["kind"]) => {
    if (panel?.id === r.id && panel.kind === kind) return setPanel(null);
    const p = r.payment;
    setAmt(
      kind === "pay"
        ? String(((p?.dueCents ?? 0) - (p?.paidCents ?? 0)) / 100)
        : kind === "refund"
          ? String(refundSuggestion(event, r, today) / 100)
          : "",
    );
    setWhy("");
    setSig({
      name: r.name,
      gName: "",
      gRel: "Parent",
      gContact: "",
      gSigned: "",
    });
    setPanel({ id: r.id, kind });
  };

  const addAge =
    add.birthDate && /^\d{4}-\d{2}-\d{2}$/.test(add.birthDate)
      ? Number(event.date.slice(0, 4)) -
        Number(add.birthDate.slice(0, 4)) -
        (event.date.slice(5) < add.birthDate.slice(5) ? 1 : 0)
      : null;
  const addMinor = addAge !== null && addAge < m.minorAge;

  const doAdd = () => {
    const signed = add.waiverSigned
      ? add.signedName.trim() || add.name.trim()
      : "";
    const ok = run(
      (e, n) =>
        register(
          e,
          {
            name: add.name,
            sport: add.sport,
            divisionId: add.divisionId,
            birthDate: add.birthDate || undefined,
            contact: add.contact || undefined,
            signedName: signed || undefined,
            guardian:
              addMinor && signed
                ? {
                    name: add.gName,
                    relationship: "Parent or guardian",
                    contact: add.gContact || add.contact,
                    signedName: add.gSigned,
                  }
                : undefined,
          },
          newId(),
          n,
          { desk: true, today },
        ),
      `${add.name} added.`,
    );
    if (ok)
      setAdd({
        ...add,
        name: "",
        birthDate: "",
        contact: "",
        signedName: "",
        gName: "",
        gContact: "",
        gSigned: "",
      });
  };

  const chip = (r: Rider) => {
    if (!managed || r.status === "withdrawn") return null;
    const w = waiverState(event, r);
    const p = r.payment?.state ?? "none";
    return (
      <span className="flex flex-wrap gap-1">
        {isMinor(event, r) ? <Chip>under {m.minorAge}</Chip> : null}
        <Chip tone={w === "done" ? "ok" : "warn"}>
          {w === "done"
            ? "Waiver ✓"
            : w === "missing"
              ? "Waiver missing"
              : w === "needs-guardian"
                ? "Needs guardian"
                : w === "outdated"
                  ? "Waiver outdated"
                  : "Waiver n/a"}
        </Chip>
        {m.fee.cents > 0 || p !== "none" ? (
          <Chip tone={p === "paid" || p === "waived" ? "ok" : "warn"}>
            {p === "none" ? "Free" : p}
          </Chip>
        ) : null}
        {r.status === "waitlisted" ? (
          <Chip>Waitlist #{waitlistPosition(event, r.id)}</Chip>
        ) : null}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <Card
        title="Check-in"
        aside={
          <Chip tone="ok">
            {here} of {tot} here
          </Chip>
        }
        testId="org-riders"
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            aria-label="Find a rider"
            placeholder="Find a rider by name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className={inputCls}
          />
          <select
            aria-label="Show"
            className={inputCls}
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
          >
            <option value="all">Everyone</option>
            <option value="attention">Needs attention</option>
            <option value="waitlist">Waitlist</option>
            <option value="notin">Not checked in</option>
          </select>
        </div>
        {managed && event.divisions.some((d) => nextOnWaitlist(event, d.id)) ? (
          <div className="mb-3 flex flex-wrap gap-2">
            {event.divisions.map((d) => {
              const nx = nextOnWaitlist(event, d.id);
              return nx ? (
                <Btn
                  key={d.id}
                  small
                  testId={`offer-next-${d.id}`}
                  onClick={() =>
                    run(
                      (e, n) => promote(e, nx.id, n),
                      `${nx.name} has a place in ${d.label}.`,
                    )
                  }
                >
                  Offer next on waitlist in {d.label}: {nx.name}
                </Btn>
              ) : null;
            })}
          </div>
        ) : null}
        <ul className="divide-y divide-[#e7ecf3]">
          {rs.map((r) => {
            const div = event.divisions.find((d) => d.id === r.divisionId);
            const pay = r.payment;
            const paidNet = pay ? pay.paidCents - pay.refundedCents : 0;
            return (
              <li key={r.id} data-testid="org-rider" className="py-2">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="grid h-9 w-9 place-items-center rounded-full text-sm font-black text-white"
                    style={{ background: "var(--rj-accent)" }}
                  >
                    {r.bib}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">
                      {r.name}{" "}
                      {r.status === "withdrawn" ? (
                        <Chip tone="warn">withdrawn</Chip>
                      ) : null}
                    </p>
                    <p className="text-xs text-[#14202e]/80">
                      {sportWord(r.sport)} · {div?.label}
                      {r.age !== undefined ? ` · age ${r.age}` : ""}
                      {div &&
                      (div.minAge !== undefined || div.maxAge !== undefined)
                        ? ` (${ageBandWords(div)})`
                        : ""}
                      {managed && r.status !== "withdrawn"
                        ? ` · code ${checkInCode(event, r)}`
                        : ""}
                    </p>
                    {chip(r)}
                  </div>
                  {r.status === "checked-in" ? (
                    <>
                      <Chip tone="ok">Checked in</Chip>
                      <Btn
                        small
                        kind="ghost"
                        onClick={() => run((e, n) => checkIn(e, r.id, n, true))}
                      >
                        Undo
                      </Btn>
                    </>
                  ) : r.status === "registered" ? (
                    <Btn
                      small
                      testId={`checkin-${r.id}`}
                      onClick={() => tryCheckIn(r)}
                    >
                      Check in
                    </Btn>
                  ) : r.status === "waitlisted" ? (
                    <Btn
                      small
                      testId={`offer-${r.id}`}
                      onClick={() =>
                        run(
                          (e, n) => promote(e, r.id, n),
                          `${r.name} has a place.`,
                        )
                      }
                    >
                      Offer place
                    </Btn>
                  ) : null}
                </div>
                {held[r.id]?.length ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[#fff1c7] px-3 py-2 text-sm text-[#6b4b00]">
                    <span>
                      {r.name}: {held[r.id]!.join("; ")}.
                    </span>
                    <Btn small kind="ghost" onClick={() => tryCheckIn(r, true)}>
                      Let through anyway
                    </Btn>
                  </div>
                ) : null}
                {managed && r.status !== "withdrawn" ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.status !== "waitlisted" && m.fee.cents > 0 ? (
                      <>
                        <Btn
                          small
                          kind="ghost"
                          onClick={() => openPanel(r, "pay")}
                        >
                          Record payment
                        </Btn>
                        <Btn
                          small
                          kind="ghost"
                          onClick={() => openPanel(r, "waive")}
                        >
                          Waive fee
                        </Btn>
                      </>
                    ) : null}
                    {paidNet > 0 ? (
                      <Btn
                        small
                        kind="ghost"
                        onClick={() => openPanel(r, "refund")}
                      >
                        Refund
                      </Btn>
                    ) : null}
                    {waiverState(event, r) !== "done" &&
                    r.status !== "waitlisted" ? (
                      <Btn
                        small
                        kind="ghost"
                        onClick={() => openPanel(r, "waiver")}
                      >
                        Waiver signed at desk
                      </Btn>
                    ) : null}
                    <Btn
                      small
                      kind="ghost"
                      testId={`edit-${r.id}`}
                      onClick={() => setEditing(editing === r.id ? null : r.id)}
                    >
                      Edit
                    </Btn>
                    {/* M2283: a checked-in rider can still pull out before
                        their heat starts; the operation refuses after. */}
                    <Btn
                      small
                      kind="ghost"
                      testId={`withdraw-${r.id}`}
                      onClick={() => {
                        if (paidNet > 0)
                          setNote(
                            `${r.name} paid ${money(paidNet, cur)}. The policy suggests refunding ${money(refundSuggestion(event, r, today), cur)}: use Refund when you've decided.`,
                          );
                        run(
                          (e, n) => withdrawRider(e, r.id, n),
                          `${r.name} withdrawn.`,
                        );
                      }}
                    >
                      Withdraw
                    </Btn>
                  </div>
                ) : r.status === "registered" || r.status === "checked-in" ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Btn
                      small
                      kind="ghost"
                      testId={`edit-${r.id}`}
                      onClick={() => setEditing(editing === r.id ? null : r.id)}
                    >
                      Edit
                    </Btn>
                    <Btn
                      small
                      kind="ghost"
                      testId={`withdraw-${r.id}`}
                      onClick={() =>
                        run(
                          (e, n) => withdrawRider(e, r.id, n),
                          `${r.name} withdrawn.`,
                        )
                      }
                    >
                      Withdraw
                    </Btn>
                  </div>
                ) : null}
                {editing === r.id ? (
                  <EditRider
                    event={event}
                    rider={r}
                    run={run}
                    done={() => setEditing(null)}
                  />
                ) : null}
                {panel?.id === r.id ? (
                  <div className="mt-2 grid gap-2 rounded-lg bg-[#f4f7fb] p-3 sm:grid-cols-3">
                    {panel.kind === "pay" || panel.kind === "refund" ? (
                      <>
                        <Field
                          label={`Amount (${cur})`}
                          hint={
                            panel.kind === "refund"
                              ? `Policy suggests ${money(refundSuggestion(event, r, today), cur)}; ${money(paidNet, cur)} paid`
                              : undefined
                          }
                        >
                          <input
                            inputMode="decimal"
                            className={inputCls}
                            value={amt}
                            onChange={(e) => setAmt(e.target.value)}
                          />
                        </Field>
                        <Field
                          label={panel.kind === "pay" ? "How they paid" : "Why"}
                        >
                          <input
                            className={inputCls}
                            value={why}
                            onChange={(e) => setWhy(e.target.value)}
                          />
                        </Field>
                        <div className="flex items-end">
                          <Btn
                            onClick={() => {
                              const ok =
                                panel.kind === "pay"
                                  ? run(
                                      (e, n) =>
                                        recordPayment(
                                          e,
                                          r.id,
                                          { cents: toCents(amt), note: why },
                                          n,
                                        ),
                                      "Payment recorded.",
                                    )
                                  : run(
                                      (e, n) =>
                                        refund(e, r.id, toCents(amt), why, n),
                                      "Refund recorded.",
                                    );
                              if (ok) setPanel(null);
                            }}
                          >
                            {panel.kind === "pay"
                              ? "Record payment"
                              : "Record refund"}
                          </Btn>
                        </div>
                      </>
                    ) : null}
                    {panel.kind === "waive" ? (
                      <>
                        <Field label="Why is the fee waived?">
                          <input
                            className={inputCls}
                            value={why}
                            onChange={(e) => setWhy(e.target.value)}
                          />
                        </Field>
                        <div className="flex items-end">
                          <Btn
                            onClick={() => {
                              if (
                                run(
                                  (e, n) => waiveFee(e, r.id, why, n),
                                  "Fee waived.",
                                )
                              )
                                setPanel(null);
                            }}
                          >
                            Waive fee
                          </Btn>
                        </div>
                      </>
                    ) : null}
                    {panel.kind === "waiver" ? (
                      <>
                        <Field label="Signed name">
                          <input
                            className={inputCls}
                            value={sig.name}
                            onChange={(e) =>
                              setSig({ ...sig, name: e.target.value })
                            }
                          />
                        </Field>
                        {isMinor(event, r) ? (
                          <>
                            <Field label="Guardian name">
                              <input
                                className={inputCls}
                                value={sig.gName}
                                onChange={(e) =>
                                  setSig({ ...sig, gName: e.target.value })
                                }
                              />
                            </Field>
                            <Field label="Guardian contact">
                              <input
                                className={inputCls}
                                value={sig.gContact}
                                onChange={(e) =>
                                  setSig({ ...sig, gContact: e.target.value })
                                }
                              />
                            </Field>
                            <Field label="Guardian signed name">
                              <input
                                className={inputCls}
                                value={sig.gSigned}
                                onChange={(e) =>
                                  setSig({ ...sig, gSigned: e.target.value })
                                }
                              />
                            </Field>
                          </>
                        ) : null}
                        <div className="flex items-end">
                          <Btn
                            onClick={() => {
                              if (
                                run(
                                  (e, n) =>
                                    signWaiver(
                                      e,
                                      r.id,
                                      {
                                        signedName: sig.name,
                                        guardian: isMinor(e, r)
                                          ? {
                                              name: sig.gName,
                                              relationship:
                                                sig.gRel ||
                                                "Parent or guardian",
                                              contact: sig.gContact,
                                              signedName: sig.gSigned,
                                            }
                                          : undefined,
                                      },
                                      n,
                                      true,
                                    ),
                                  "Waiver recorded.",
                                )
                              )
                                setPanel(null);
                            }}
                          >
                            Record signature
                          </Btn>
                        </div>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        {note ? (
          <div className="mt-3">
            <Say ok={note} />
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Btn small kind="ghost" testId="org-checkin-all" onClick={checkInAll}>
            Check in everyone registered
          </Btn>
          <Btn
            small
            kind="ghost"
            onClick={() =>
              download(
                `${event.id}-riders.csv`,
                [
                  "bib,name,sport,division,status,contact,age,waiver,payment,guardian_contact",
                  ...event.riders.map((r) =>
                    [
                      r.bib,
                      r.name,
                      r.sport,
                      r.divisionId,
                      r.status,
                      r.contact ?? "",
                      r.age ?? "",
                      waiverState(event, r),
                      r.payment?.state ?? "none",
                      r.guardian?.contact ?? "",
                    ]
                      .map(csvCell)
                      .join(","),
                  ),
                ].join("\n"),
              )
            }
          >
            Download roster (CSV, includes contacts)
          </Btn>
        </div>
        <p className="mt-2 text-xs text-[#14202e]/80">
          The roster holds contacts and guardian details: keep it to organizers
          only.
        </p>
      </Card>
      <Card title="Add a rider at the desk">
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Name">
            <input
              data-testid="org-add-name"
              className={inputCls}
              value={add.name}
              onChange={(e) => setAdd({ ...add, name: e.target.value })}
            />
          </Field>
          <Field label="Ski or board">
            <select
              className={inputCls}
              value={add.sport}
              onChange={(e) =>
                setAdd({ ...add, sport: e.target.value as "ski" | "snowboard" })
              }
            >
              <option value="snowboard">Snowboard</option>
              <option value="ski">Ski</option>
            </select>
          </Field>
          <Field label="Division">
            <select
              className={inputCls}
              value={add.divisionId}
              onChange={(e) => setAdd({ ...add, divisionId: e.target.value })}
            >
              {event.divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Birth date" hint="Optional at the desk">
            <input
              type="date"
              className={inputCls}
              value={add.birthDate}
              onChange={(e) => setAdd({ ...add, birthDate: e.target.value })}
            />
          </Field>
          <Field label="Contact">
            <input
              className={inputCls}
              value={add.contact}
              onChange={(e) => setAdd({ ...add, contact: e.target.value })}
            />
          </Field>
          <label className="flex min-h-11 items-center gap-2 self-end text-sm">
            <input
              type="checkbox"
              checked={add.waiverSigned}
              onChange={(e) =>
                setAdd({ ...add, waiverSigned: e.target.checked })
              }
            />
            Waiver signed at the desk
          </label>
          {add.waiverSigned ? (
            <Field label="Signed name" hint="Blank = their name">
              <input
                className={inputCls}
                value={add.signedName}
                onChange={(e) => setAdd({ ...add, signedName: e.target.value })}
              />
            </Field>
          ) : null}
          {add.waiverSigned && addMinor ? (
            <>
              <Field label="Guardian name">
                <input
                  className={inputCls}
                  value={add.gName}
                  onChange={(e) => setAdd({ ...add, gName: e.target.value })}
                />
              </Field>
              <Field label="Guardian contact">
                <input
                  className={inputCls}
                  value={add.gContact}
                  onChange={(e) => setAdd({ ...add, gContact: e.target.value })}
                />
              </Field>
              <Field label="Guardian signed name">
                <input
                  className={inputCls}
                  value={add.gSigned}
                  onChange={(e) => setAdd({ ...add, gSigned: e.target.value })}
                />
              </Field>
            </>
          ) : null}
          <div className="flex items-end">
            <Btn testId="org-add-rider" onClick={doAdd}>
              Add and register
            </Btn>
          </div>
        </div>
        <p className="mt-2 text-xs text-[#14202e]/80">
          The desk can set the registration window and age band aside. Without a
          waiver signature the rider shows as needing attention and can&apos;t
          check in until it&apos;s done. A full division puts them on the
          waitlist.
        </p>
      </Card>
    </div>
  );
}

export type { RailEvent };
