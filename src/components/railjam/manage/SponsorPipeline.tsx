"use client";

import {
  money,
  mgmtOf,
  sponsorPipeline,
  updateSponsor,
} from "@/domain/railjam/manage";
import type { Sponsor } from "@/domain/railjam/types";
import { Card, Chip, Field, inputCls } from "../kit";
import type { TabProps } from "./common";

const STAGES = ["prospect", "pitched", "confirmed", "declined"] as const;

export function SponsorPipeline({ event, run }: TabProps) {
  const cur = mgmtOf(event).fee.currency;
  const p = sponsorPipeline(event);
  const stageOf = (s: Sponsor) =>
    s.stage ?? (s.confirmed ? "confirmed" : "prospect");
  return (
    <Card title="Sponsor pipeline" testId="sponsor-pipeline">
      <div className="mb-3 flex flex-wrap gap-2">
        <Chip tone="ok">Confirmed {money(p.confirmedCents, cur)}</Chip>
        <Chip tone="warn">Still to land {money(p.pendingCents, cur)}</Chip>
        {p.undelivered.length ? (
          <Chip tone="warn">{p.undelivered.length} owed deliverables</Chip>
        ) : null}
      </div>
      <p className="mb-3 text-xs text-[#14202e]/80">
        Confirmed means the sponsor agreed to be named. Placeholder sponsors in
        the demonstration are never confirmed.
      </p>
      {event.sponsors.length === 0 ? (
        <p className="text-sm">No sponsors yet. Add one below.</p>
      ) : null}
      <ul className="divide-y divide-[#e7ecf3]">
        {event.sponsors.map((s) => (
          <li key={s.id} className="space-y-2 py-3 text-sm">
            <p className="font-bold">
              {s.name} <Chip>{s.tier}</Chip>
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Stage">
                <select
                  className={inputCls}
                  value={stageOf(s)}
                  onChange={(e) =>
                    run(
                      (ev, n) =>
                        updateSponsor(
                          ev,
                          s.id,
                          { stage: e.target.value as (typeof STAGES)[number] },
                          n,
                        ),
                      `${s.name}: ${e.target.value}.`,
                    )
                  }
                >
                  {STAGES.map((x) => (
                    <option key={x} value={x}>
                      {x}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Value ($)">
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  defaultValue={(s.valueCents ?? 0) / 100}
                  onBlur={(e) =>
                    run((ev, n) =>
                      updateSponsor(
                        ev,
                        s.id,
                        {
                          valueCents: Math.round(Number(e.target.value) * 100),
                        },
                        n,
                      ),
                    )
                  }
                />
              </Field>
              <Field label="Contact">
                <input
                  className={inputCls}
                  defaultValue={s.contact ?? ""}
                  onBlur={(e) =>
                    run((ev, n) =>
                      updateSponsor(ev, s.id, { contact: e.target.value }, n),
                    )
                  }
                />
              </Field>
              <Field label="What you promised them">
                <input
                  className={inputCls}
                  defaultValue={s.deliverables ?? ""}
                  onBlur={(e) =>
                    run((ev, n) =>
                      updateSponsor(
                        ev,
                        s.id,
                        { deliverables: e.target.value },
                        n,
                      ),
                    )
                  }
                />
              </Field>
            </div>
            {stageOf(s) === "confirmed" && s.deliverables ? (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!s.delivered}
                  onChange={(e) =>
                    run((ev, n) =>
                      updateSponsor(
                        ev,
                        s.id,
                        { delivered: e.target.checked },
                        n,
                      ),
                    )
                  }
                />
                Delivered
              </label>
            ) : null}
          </li>
        ))}
      </ul>
      {p.undelivered.length ? (
        <div className="mt-3 rounded-lg bg-[#fff1c7] p-3 text-sm">
          <strong>Still owed:</strong>
          <ul className="list-disc pl-5">
            {p.undelivered.map((s) => (
              <li key={s.id}>
                {s.name}: {s.deliverables}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
