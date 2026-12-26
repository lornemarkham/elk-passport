"use client";

import { useState } from "react";
import {
  addVolunteer,
  coverage,
  mgmtOf,
  removeVolunteer,
  ROLE_LABEL,
  seatAsJudge,
  setNeeds,
  setVolunteerStatus,
} from "@/domain/railjam/manage";
import type { Need, VolunteerRole } from "@/domain/railjam/types";
import { Btn, Card, Chip, Field, inputCls } from "../kit";
import { newId } from "../store";
import type { TabProps } from "./common";

const ROLES = Object.keys(ROLE_LABEL) as VolunteerRole[];

export function Volunteers({ event, run }: TabProps) {
  const [f, setF] = useState({
    name: "",
    contact: "",
    role: "judge" as VolunteerRole,
    shift: "",
    status: "invited" as "invited" | "confirmed",
  });
  const [needs, setN] = useState<Need[] | null>(null);
  if (!event.mgmt)
    return (
      <Card title="Volunteers">
        <p className="text-sm">Turn on event management in Setup.</p>
      </Card>
    );
  const m = mgmtOf(event);
  const cov = coverage(event);
  const editing = needs ?? [...m.needs];
  const countOf = (r: VolunteerRole) =>
    editing.find((n) => n.role === r)?.count ?? 0;
  const shifts = [...m.volunteers]
    .filter((v) => v.status !== "declined")
    .sort((a, b) => a.shift.localeCompare(b.shift));
  return (
    <div className="space-y-5">
      <Card title="Who's covering what" testId="vol-coverage">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase">
              <th>Role</th>
              <th>Needed</th>
              <th>Confirmed</th>
              <th>Asked</th>
            </tr>
          </thead>
          <tbody>
            {cov.map((c) => (
              <tr key={c.role} className="border-t border-[#e7ecf3]">
                <td className="py-1.5 font-semibold">{ROLE_LABEL[c.role]}</td>
                <td>{c.needed}</td>
                <td>
                  {c.short > 0 ? (
                    <Chip tone="warn">
                      {c.confirmed}: {c.short} short
                    </Chip>
                  ) : (
                    <Chip tone="ok">{c.confirmed}</Chip>
                  )}
                </td>
                <td>{c.invited}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-bold">
            Change how many you need
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ROLES.map((r) => (
              <Field key={r} label={ROLE_LABEL[r]}>
                <input
                  type="number"
                  min={0}
                  max={30}
                  className={inputCls}
                  value={countOf(r)}
                  onChange={(e) =>
                    setN([
                      ...editing.filter((n) => n.role !== r),
                      { role: r, count: Number(e.target.value) },
                    ])
                  }
                />
              </Field>
            ))}
          </div>
          <div className="mt-3">
            <Btn
              small
              onClick={() => {
                if (run((e, n) => setNeeds(e, editing, n), "Needs saved."))
                  setN(null);
              }}
            >
              Save needs
            </Btn>
          </div>
        </details>
      </Card>

      <Card title="Add a volunteer or judge">
        <div className="grid gap-3 sm:grid-cols-5">
          <Field label="Name">
            <input
              data-testid="vol-add-name"
              className={inputCls}
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
          </Field>
          <Field label="Email or phone">
            <input
              className={inputCls}
              value={f.contact}
              onChange={(e) => setF({ ...f, contact: e.target.value })}
            />
          </Field>
          <Field label="Role">
            <select
              className={inputCls}
              value={f.role}
              onChange={(e) =>
                setF({ ...f, role: e.target.value as VolunteerRole })
              }
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Shift" hint="e.g. 12:00 to 15:00">
            <input
              className={inputCls}
              value={f.shift}
              onChange={(e) => setF({ ...f, shift: e.target.value })}
            />
          </Field>
          <Field label="Status">
            <select
              className={inputCls}
              value={f.status}
              onChange={(e) =>
                setF({
                  ...f,
                  status: e.target.value as "invited" | "confirmed",
                })
              }
            >
              <option value="invited">Asked</option>
              <option value="confirmed">Confirmed</option>
            </select>
          </Field>
        </div>
        <div className="mt-3">
          <Btn
            testId="vol-add"
            onClick={() => {
              if (
                run(
                  (e, n) => addVolunteer(e, f, newId(), n),
                  `${f.name} added.`,
                )
              )
                setF({ ...f, name: "", contact: "" });
            }}
          >
            Add
          </Btn>
        </div>
      </Card>

      <Card title="The team">
        {m.volunteers.length === 0 ? (
          <p className="text-sm">Nobody yet.</p>
        ) : (
          ROLES.filter((r) => m.volunteers.some((v) => v.role === r)).map(
            (r) => (
              <div key={r} className="mb-3">
                <h3 className="text-sm font-extrabold">{ROLE_LABEL[r]}</h3>
                <ul className="divide-y divide-[#e7ecf3]">
                  {m.volunteers
                    .filter((v) => v.role === r)
                    .map((v) => (
                      <li
                        key={v.id}
                        className="flex flex-wrap items-center gap-2 py-2 text-sm"
                      >
                        <span className="min-w-0 flex-1">
                          <strong>{v.name}</strong> · {v.shift}
                          {v.contact ? ` · ${v.contact}` : ""}
                        </span>
                        <Chip
                          tone={
                            v.status === "confirmed"
                              ? "ok"
                              : v.status === "declined"
                                ? "plain"
                                : "warn"
                          }
                        >
                          {v.status === "invited" ? "asked" : v.status}
                        </Chip>
                        {v.status !== "confirmed" ? (
                          <Btn
                            small
                            onClick={() =>
                              run(
                                (e, n) =>
                                  setVolunteerStatus(e, v.id, "confirmed", n),
                                `${v.name} confirmed.`,
                              )
                            }
                          >
                            Confirm
                          </Btn>
                        ) : null}
                        {v.status === "invited" ? (
                          <Btn
                            small
                            kind="ghost"
                            onClick={() =>
                              run((e, n) =>
                                setVolunteerStatus(e, v.id, "declined", n),
                              )
                            }
                          >
                            Declined
                          </Btn>
                        ) : null}
                        {(v.role === "judge" || v.role === "head-judge") &&
                        v.status === "confirmed" &&
                        !v.judgeId ? (
                          <Btn
                            small
                            kind="dark"
                            onClick={() =>
                              run(
                                (e, n) => seatAsJudge(e, v.id, newId(), n),
                                `${v.name} is on the judging panel.`,
                              )
                            }
                          >
                            Put on the judging panel
                          </Btn>
                        ) : null}
                        {v.judgeId ? <Chip tone="accent">on panel</Chip> : null}
                        <Btn
                          small
                          kind="ghost"
                          onClick={() =>
                            run((e, n) => removeVolunteer(e, v.id, n))
                          }
                        >
                          Remove
                        </Btn>
                      </li>
                    ))}
                </ul>
              </div>
            ),
          )
        )}
      </Card>

      {shifts.length ? (
        <Card title="Shifts">
          <ul className="space-y-1 text-sm">
            {shifts.map((v) => (
              <li key={v.id}>
                <span className="font-mono">{v.shift}</span> · {v.name} ·{" "}
                {ROLE_LABEL[v.role]}
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
