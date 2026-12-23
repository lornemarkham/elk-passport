"use client";

import { dashboard, money, mgmtOf, planDay } from "@/domain/railjam/manage";
import type { Severity } from "@/domain/railjam/manage";
import { Card, Chip } from "../kit";
import { todayISO, type DashboardProps } from "./common";

function Stat({
  label,
  value,
  sub,
  testId,
}: {
  label: string;
  value: string;
  sub?: string;
  testId: string;
}) {
  return (
    <div
      data-testid={testId}
      className="rounded-2xl border border-[#d5dde8] bg-white p-4"
    >
      <p className="text-xs font-bold tracking-wider text-[#14202e]/60 uppercase">
        {label}
      </p>
      <p className="text-3xl font-black tracking-tight">{value}</p>
      {sub ? <p className="text-xs text-[#14202e]/70">{sub}</p> : null}
    </div>
  );
}

const SEV: Record<Severity, string> = {
  now: "Needs you now",
  soon: "Coming up",
  info: "Good to know",
};

export function DashboardTab({ event, go }: DashboardProps) {
  const d = dashboard(event, todayISO());
  const cur = mgmtOf(event).fee.currency;
  const day =
    d.daysToGo > 0
      ? `${d.daysToGo} day${d.daysToGo === 1 ? "" : "s"} to go`
      : d.daysToGo === 0
        ? "Today"
        : "Event date has passed";
  const cap = d.total.cap;
  const plan = planDay(event);
  return (
    <div className="space-y-5">
      {event.demo ? (
        <p className="rounded-lg bg-[#fff1c7] px-3 py-2 text-sm text-[#6b4b00]">
          Demonstration: every number below comes from fictional riders.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          testId="dash-registered"
          label="Registered"
          value={cap ? `${d.registered} of ${cap}` : String(d.registered)}
          sub={`${d.waitlisted} on waitlist · ${d.withdrawn} withdrew`}
        />
        <Stat
          testId="dash-waiver"
          label="Waivers done"
          value={`${d.waiver.done} of ${d.registered}`}
          sub={`${d.waiver.open} to sign · ${d.waiver.needGuardian} need a guardian`}
        />
        <Stat
          testId="dash-paid"
          label={d.money.free ? "Entry" : "Paid"}
          value={
            d.money.free
              ? "Free"
              : `${d.money.paid + d.money.waived} of ${d.registered}`
          }
          sub={
            d.money.free
              ? "No entry fee"
              : `${money(d.money.collectedCents, cur)} collected · ${money(d.money.outstandingCents, cur)} outstanding · ${money(d.money.refundedCents, cur)} refunded`
          }
        />
        <Stat
          testId="dash-checkedin"
          label="Checked in"
          value={`${d.checkedIn} of ${d.registered}`}
          sub={`${day} · ${d.spectators} spectators coming`}
        />
      </div>
      <Card title="Day plan" testId="dash-dayplan">
        <p className="text-sm font-bold">
          Day plan: {plan.qualifyingHeats + plan.finals} heats, ends about{" "}
          {plan.end}
        </p>
        <ul className="mt-1 text-sm text-[#14202e]/80">
          {plan.lines.map((l) => (
            <li key={l.label}>
              {l.label}: {l.riders} riders, {l.heats} heat
              {l.heats === 1 ? "" : "s"}
              {l.final ? " + final" : ""}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Which divisions are filling" testId="dash-divisions">
        <ul className="space-y-3">
          {d.divisions.map((x) => {
            const pct = x.cap ? Math.min(100, (100 * x.taken) / x.cap) : 0;
            return (
              <li key={x.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-bold">{x.label}</span>
                  <span className="flex items-center gap-2">
                    {x.waitlist ? <Chip>{x.waitlist} waiting</Chip> : null}
                    <Chip
                      tone={
                        x.state === "full"
                          ? "live"
                          : x.state === "filling"
                            ? "warn"
                            : "ok"
                      }
                    >
                      {x.state === "no-limit" ? "No limit" : x.state}
                    </Chip>
                    <span>
                      {x.taken}
                      {x.cap ? ` of ${x.cap}` : ""}
                    </span>
                  </span>
                </div>
                {x.cap ? (
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#e7ecf3]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        background: "var(--rj-accent)",
                      }}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
      <Card title="What needs attention" testId="dash-attention">
        {d.attention.length === 0 ? (
          <p className="text-sm">Nothing needs you right now.</p>
        ) : (
          (["now", "soon", "info"] as Severity[]).map((sev) => {
            const items = d.attention.filter((a) => a.severity === sev);
            if (!items.length) return null;
            return (
              <div key={sev} className="mb-3">
                <p className="mb-1 text-xs font-bold tracking-wider text-[#14202e]/60 uppercase">
                  {SEV[sev]}
                </p>
                <ul className="space-y-2">
                  {items.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        data-testid="dash-attention-item"
                        onClick={() => go(a.tab)}
                        className={`min-h-11 w-full rounded-xl border px-3 py-2 text-left text-sm font-semibold ${sev === "now" ? "border-[#b3261e] bg-[#fdecea]" : sev === "soon" ? "border-[#e5c76b] bg-[#fff8e1]" : "border-[#d5dde8] bg-white"}`}
                      >
                        {a.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </Card>
    </div>
  );
}
