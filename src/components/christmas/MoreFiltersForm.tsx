"use client";

import Form from "next/form";
import { carryPending, setSubmittedAsk } from "./pendingAsk";

/**
 * The More filters form. Its hidden inputs say the page's When / How far as
 * last rendered; if the customer has just chosen another and it is still
 * loading, Apply submits that choice, not the old one.
 */
export function MoreFiltersForm({
  className,
  children,
}: {
  readonly className: string;
  readonly children: React.ReactNode;
}) {
  return (
    <Form
      action="/christmas"
      scroll={false}
      className={className}
      onSubmit={(e) => {
        const restore = carryPending(e.currentTarget);
        const sent = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget))
          if (typeof v === "string") sent.append(k, v);
        setSubmittedAsk(sent.toString());
        queueMicrotask(restore);
      }}
    >
      {children}
    </Form>
  );
}
