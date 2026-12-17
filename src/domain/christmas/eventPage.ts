import type { Experience } from "@/domain/experience/types";

/**
 * **A Christmas find opens on a Christmas page.** `/passport/[id]` is the
 * neutral traveller page for every kind and wears Passport's own shell; a card
 * inside Christmas goes to its own page, under Christmas's bar and colours, so
 * a family does not leave the experience to read about a market.
 */
export const eventHref = (id: string): string => `/christmas/event/${id}`;

const PRICE_LABEL = /\b(price|prices|admission|tickets?|cost|fee|fares?)\b/i;
const PLACE_LABEL =
  /^(location|venue|where|address|place|website|web|url|link|more info|information|contact)$/i;

/**
 * **What to expect** — the labelled facts a publisher stated that are not
 * already said elsewhere on the page (price and place have their own lines).
 * Atlas's words, verbatim; none is composed.
 */
export function expectLines(
  e: Experience,
): readonly { label: string; value: string }[] {
  const seen = new Set<string>();
  return (e.knowledge?.practical ?? [])
    .filter(
      (p) =>
        p.label.trim() &&
        p.value.trim() &&
        !PRICE_LABEL.test(p.label) &&
        !PLACE_LABEL.test(p.label.trim()),
    )
    .filter((p) => {
      const key = `${p.label}|${p.value}`.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8)
    .map((p) => ({ label: p.label.trim(), value: p.value.trim() }));
}

/** A stated clock: "6:45pm", "9 a.m.", "18:00", "open 24 hours". */
const CLOCK = /\d\s*(?::\d{2})?\s*[ap]\.?m\b|\b\d{1,2}:\d{2}\b|\bopen 24\b/i;
const HOURS_LABEL = /^(hours|opening hours|times?|show ?times?)$/i;
const NOT_LISTED = / · Times? not listed$/;

/**
 * **The headline says the hours the facts state** (QA-73d5caed67b2c649: "Fri,
 * Dec 4 – Thu, Dec 31 · Times not listed" over a facts list reading "Hours:
 * Doors open at 6:45pm, Curtain Call 9:00pm"). When the date line found no
 * clock of its own but the publisher's labelled hours name one, the line
 * quotes those hours instead of saying none were listed. Verbatim; nothing is
 * composed, and a line that already has a time is left alone.
 */
export function headlineWithStatedHours(
  line: string | undefined,
  facts: readonly { label: string; value: string }[],
): string | undefined {
  if (!line || !NOT_LISTED.test(line)) return line;
  const hours = facts.find(
    (f) => HOURS_LABEL.test(f.label) && CLOCK.test(f.value),
  );
  return hours ? line.replace(NOT_LISTED, ` · ${hours.value}`) : line;
}
