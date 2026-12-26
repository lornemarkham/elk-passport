"use client";

import { useState } from "react";
import { editRider } from "@/domain/railjam/operations";
import type { RailEvent, Rider, Sport } from "@/domain/railjam/types";
import { Btn, Field, inputCls } from "../kit";
import type { TabProps } from "./common";

/**
 * The organizer corrects a rider's details at the desk (M2283): a misspelt
 * name, the wrong division, ski not snowboard. The bib stays; the change is
 * written to the audit by `editRider`.
 */
export function EditRider({
  event,
  rider,
  run,
  done,
}: {
  event: RailEvent;
  rider: Rider;
  run: TabProps["run"];
  done: () => void;
}) {
  const [f, setF] = useState({
    name: rider.name,
    sport: rider.sport,
    hometown: rider.hometown ?? "",
    divisionId: rider.divisionId,
  });
  return (
    <div
      data-testid="org-edit-rider"
      className="mt-2 grid gap-2 rounded-lg bg-[#f4f7fb] p-3 sm:grid-cols-2"
    >
      <Field label="Name">
        <input
          data-testid="edit-name"
          className={inputCls}
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
      </Field>
      <Field label="Division">
        <select
          data-testid="edit-division"
          className={inputCls}
          value={f.divisionId}
          onChange={(e) => setF({ ...f, divisionId: e.target.value })}
        >
          {event.divisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Rides">
        <select
          className={inputCls}
          value={f.sport}
          onChange={(e) => setF({ ...f, sport: e.target.value as Sport })}
        >
          <option value="ski">Ski</option>
          <option value="snowboard">Snowboard</option>
        </select>
      </Field>
      <Field label="Hometown">
        <input
          className={inputCls}
          value={f.hometown}
          onChange={(e) => setF({ ...f, hometown: e.target.value })}
        />
      </Field>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Btn
          testId="edit-save"
          onClick={() => {
            if (
              run(
                (e, n) => editRider(e, rider.id, f, n),
                `#${rider.bib} updated.`,
              )
            )
              done();
          }}
        >
          Save changes
        </Btn>
        <Btn kind="ghost" onClick={done}>
          Cancel
        </Btn>
      </div>
    </div>
  );
}
