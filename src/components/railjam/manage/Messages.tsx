"use client";

import { useState } from "react";
import {
  mailtoFor,
  markReminderSent,
  mgmtOf,
  reminderPlan,
  unmarkReminder,
  type Reminder,
} from "@/domain/railjam/manage";
import { Btn, Card, Chip, Say, useOrigin } from "../kit";
import { newId } from "../store";
import { todayISO, type TabProps } from "./common";

export function MessagesTab({ event, run }: TabProps) {
  const origin = useOrigin();
  const [say, setSay] = useState<string | null>(null);
  if (!event.mgmt)
    return (
      <Card title="Reminders">
        <p className="text-sm">Turn on event management in Setup.</p>
      </Card>
    );
  const today = todayISO();
  const plan = reminderPlan(event, today, origin);
  const organizer = mgmtOf(event).organizer;
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setSay(`${what} copied.`);
    } catch {
      setSay("Your browser wouldn't copy. Select the text and copy it.");
    }
  };
  const due = plan.filter((r) => r.due && !r.sent);
  const soon = plan.filter((r) => !r.due && !r.sent);
  const sent = plan.filter((r) => r.sent);
  const item = (r: Reminder) => {
    const addrs = r.recipients.map((x) => x.contact).join(", ");
    return (
      <li key={r.key} data-testid="rem-item" className="space-y-2 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="flex-1">{r.title}</strong>
          <Chip tone={r.sent ? "ok" : r.due ? "warn" : "plain"}>
            {r.sent ? "sent" : r.due ? "due now" : `from ${r.when}`}
          </Chip>
        </div>
        <p className="text-xs text-[#14202e]/80">
          {r.audience} · {r.recipients.length} with a contact
          {r.recipients.length === 0
            ? ". Nobody to send to right now (no contact on file, or nobody in this group)."
            : ""}
        </p>
        <details>
          <summary className="cursor-pointer font-semibold">
            {r.subject}
          </summary>
          <pre className="mt-2 rounded-lg bg-[#f2f5f9] p-3 text-xs whitespace-pre-wrap">
            {r.body}
          </pre>
        </details>
        <div className="flex flex-wrap gap-2">
          {!r.sent ? (
            <>
              <Btn
                small
                kind="ghost"
                disabled={r.recipients.length === 0}
                onClick={() => {
                  window.location.href = mailtoFor(
                    r.recipients,
                    r.subject,
                    r.body,
                  );
                }}
              >
                Open in my email
              </Btn>
              <Btn
                small
                kind="ghost"
                onClick={() => copy(`${r.subject}\n\n${r.body}`, "Message")}
              >
                Copy message
              </Btn>
              <Btn
                small
                kind="ghost"
                disabled={!addrs}
                onClick={() => copy(addrs, "Addresses")}
              >
                Copy addresses
              </Btn>
              <Btn
                small
                testId="rem-mark-sent"
                onClick={() =>
                  run(
                    (e, n) => markReminderSent(e, r, organizer, newId(), n),
                    `${r.title} marked sent.`,
                  )
                }
              >
                Mark sent
              </Btn>
            </>
          ) : (
            <Btn
              small
              kind="ghost"
              onClick={() =>
                run((e, n) => unmarkReminder(e, r.key, n), "Reopened.")
              }
            >
              Reopen
            </Btn>
          )}
        </div>
      </li>
    );
  };
  return (
    <div className="space-y-5">
      <Card title="Reminders">
        <p className="text-sm">
          Passport sends nothing by itself. Open the message in your own email,
          or copy it, then mark it sent. Messages for riders under the guardian
          age go to their guardian, and addresses go in Bcc so nobody&apos;s is
          shared.
        </p>
        <Say ok={say} />
      </Card>
      {[
        ["Due now", due],
        ["Coming up", soon],
        ["Sent", sent],
      ].map(([title, list]) => {
        const rs = list as Reminder[];
        return rs.length ? (
          <Card key={title as string} title={title as string}>
            <ul className="divide-y divide-[#e7ecf3]">{rs.map(item)}</ul>
          </Card>
        ) : null;
      })}
    </div>
  );
}
