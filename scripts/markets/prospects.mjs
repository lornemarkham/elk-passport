#!/usr/bin/env node
/**
 * Venue prospect list for a market, from Atlas's own event listings.
 *
 *   node scripts/markets/prospects.mjs <corpus.json> <area[,area...]> [today=YYYY-MM-DD]
 *
 * `corpus.json` is a Discovery candidates body (see
 * docs/product/markets/README.md for how it is read from production with no
 * credentials). Prints, per venue, the number of upcoming events Atlas holds,
 * how many carry the event's own picture, and the next date. Nothing here is
 * contact data: a venue is a name Atlas read from a public listing, and any
 * outreach starts from the venue's own public channels.
 */
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const csv = args.includes("--csv");
const [file, areasArg, todayArg] = args.filter((a) => a !== "--csv");
if (!file || !areasArg) {
  console.error("usage: prospects.mjs <corpus.json> <area[,area]> [today]");
  process.exit(2);
}
const areas = new Set(areasArg.split(","));
const today = todayArg ?? new Date().toISOString().slice(0, 10);
const parsed = JSON.parse(readFileSync(file, "utf8"));
const rows = Array.isArray(parsed) ? parsed : parsed.candidates;
const venues = new Map();
for (const c of rows) {
  if (c.kind !== "Event" || !areas.has(c.geography?.area?.name)) continue;
  const start = (c.startTime ?? "").slice(0, 10);
  const end = (c.endTime ?? c.startTime ?? "").slice(0, 10);
  if (!start || end < today) continue;
  const name = c.location?.name?.trim();
  if (!name) continue;
  const v = venues.get(name) ?? { name, events: 0, pictured: 0, next: "9999" };
  v.events += 1;
  if (c.presentationImage) v.pictured += 1;
  if (end >= today && start < v.next) v.next = start < today ? today : start;
  venues.set(name, v);
}
const out = [...venues.values()].sort(
  (a, b) => b.events - a.events || a.name.localeCompare(b.name),
);
if (csv) {
  console.log("venue,upcoming_events,with_own_picture,next_date,tier");
  for (const v of out)
    console.log(
      `"${v.name.replace(/"/g, '""')}",${v.events},${v.pictured},${v.next},${v.events >= 10 ? "A" : v.events >= 4 ? "B" : v.events >= 2 ? "C" : "D"}`,
    );
  process.exit(0);
}
console.log(
  `| Venue | Upcoming events in Atlas | With own picture | Next date |`,
);
console.log(`| --- | ---: | ---: | --- |`);
for (const v of out)
  console.log(`| ${v.name} | ${v.events} | ${v.pictured} | ${v.next} |`);
console.error(
  `${out.length} venues, ${out.reduce((n, v) => n + v.events, 0)} events`,
);
