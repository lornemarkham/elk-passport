import { escapeText, fold } from "@/domain/conference/calendar";
import { ideaById } from "./catalogue";
import { keyOf, type Boards, type Item, type Slot } from "./shelves";

/**
 * **Scheduling by the standard, so no calendar is special.**
 *
 * ELK Calendar owns scheduling for a household (private, self-hosted; it has
 * no public API Passport may call). Passport does **not** build a second
 * calendar. It writes an iCalendar (RFC 5545) file of the slots a person
 * chose, which ELK Calendar, Google, Apple and Outlook all import. The
 * stronger seam is `ports.ts`.
 *
 * Times are *floating* (no zone): "Saturday 10:00" is the person's own
 * Saturday wherever they are, which is what a person means by it.
 */
export interface Entry {
  readonly uid: string;
  readonly summary: string;
  readonly description: string;
  readonly slot: Slot;
  readonly url?: string;
}

export function entriesFor(b: Boards, origin = ""): Entry[] {
  const all = Object.values(b.shelves).flat();
  const seen = new Set<string>();
  const out: Entry[] = [];
  for (const item of all) {
    const key = keyOf(item);
    const slot = b.planned[key];
    if (!slot || seen.has(key)) continue;
    seen.add(key);
    out.push(describe(item, slot, origin));
  }
  return out.sort((a, z) =>
    (a.slot.on + a.slot.at).localeCompare(z.slot.on + z.slot.at),
  );
}

function describe(item: Item, slot: Slot, origin: string): Entry {
  if (item.t === "idea") {
    const idea = ideaById(item.id);
    return {
      uid: `idea-${item.id}@gohaveaday.com`,
      summary: `Try: ${idea?.title ?? item.id}`,
      description: [
        idea?.hook,
        idea ? `Where to start: ${idea.start}` : "",
        "Planned in Go Have a Day. An idea, not a booking: check the provider before you go.",
      ]
        .filter(Boolean)
        .join("\n"),
      slot,
      ...(origin ? { url: `${origin}/new#${item.id}` } : {}),
    };
  }
  return {
    uid: `atlas-${item.id}@gohaveaday.com`,
    summary: item.title,
    description:
      "Planned in Go Have a Day. Check the place's own hours before you go.",
    slot,
    ...(origin ? { url: `${origin}/passport/${item.id}` } : {}),
  };
}

const stamp = (on: string, at: string, plusMinutes = 0): string => {
  const d = new Date(`${on}T${at}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + plusMinutes);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}00`;
};

export function toIcs(entries: readonly Entry[], now = new Date()): string {
  const dtstamp = `${stamp(now.toISOString().slice(0, 10), now.toISOString().slice(11, 16))}Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Go Have a Day//Something new//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const e of entries) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${stamp(e.slot.on, e.slot.at)}`,
      `DTEND:${stamp(e.slot.on, e.slot.at, e.slot.minutes)}`,
      `SUMMARY:${escapeText(e.summary)}`,
      `DESCRIPTION:${escapeText(e.description)}`,
      ...(e.url ? [`URL:${e.url}`] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
