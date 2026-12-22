// Re-dates the 17 M1042 placed Vernon events around a chosen day, so every
// Coming up row has cards to show (M1178): four tomorrow, four on the last
// day of the weekend row (`presetDates("weekend")`: Sunday) and three across
// the next fortnight.
//
// The page reads the real clock. On a Monday to Friday, This weekend is
// Saturday and Sunday ahead and every row draws. On a Saturday or Sunday the
// weekend overlaps Today and Tomorrow, which take its events first
// (up to `COMING_ROW` each), so This weekend draws nothing: that is the
// product, not the fixture. To see every row on any day, date the fixture to
// a weekday and start the server with its clock on that day (M1178 used a
// Node preload that shifts `Date`; any clock shift works).
//
//   node e2e/fixtures/christmas-events/dated-window.mjs [YYYY-MM-DD] > window.json
//   node scripts/critic/atlas-mock.mjs window.json <port>
//   E2E_ATLAS=1 E2E_ATLAS_WINDOW=1 E2E_PORT=<next port> npx playwright test e2e/christmas-layout-m1175.spec.ts
import { readFileSync } from "node:fs";

const here = new URL(".", import.meta.url);
const fixture = JSON.parse(readFileSync(new URL("m1042-placed.json", here)));
const events = Array.isArray(fixture) ? fixture : fixture.candidates;

const today =
  process.argv[2] ??
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver" }).format(
    new Date(),
  );
const add = (day, n) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
const toSunday = (7 - weekday) % 7;

// Day offsets, one per event, in fixture order. The page shows a name once
// and draws Frostival and the SilverStar Light Up as featured showcases, so
// those, the repeated "Festive Saturday Science" and the paint night (which
// the page did not draw in M1178's run) spend today; four distinct events fill each of
// Tomorrow and This weekend, and three the next two weeks.
const T = 0,
  TOMORROW = 1,
  WEEKEND = toSunday,
  SOON = [7, 9, 11];
const offsets = [
  T, //  0 Frostival (featured)
  TOMORROW, //  1 Downtown Vernon Christmas Saturdays
  TOMORROW, //  2 Artsolutely Holiday Artisan Market
  TOMORROW, //  3 Stars on Ice
  T, //  4 Festive Saturday Science
  T, //  5 Festive Saturday Science
  T, //  6 Festive Saturday Science
  T, //  7 SilverStar Annual Light Up (featured)
  TOMORROW, //  8 Gingerbread House Making Nights (Dec 19)
  WEEKEND, //  9 Gingerbread House Making Nights (Dec 26)
  WEEKEND, // 10 Comedy Hypnosis Show
  WEEKEND, // 11 12 Days of Holidays
  T, // 12 Vaz Art Paint & Sip
  WEEKEND, // 13 Santa Ski Day
  ...SOON, // 14–16 Carol Service, Rail Jam, New Year's Eve
];
if (events.length !== offsets.length)
  throw new Error(`expected ${offsets.length} events, found ${events.length}`);

const out = events.map((e, i) => {
  const day = add(today, offsets[i]);
  // 3 pm to 7 pm Pacific (PST), the fixture's own evening shape.
  return {
    ...e,
    startTime: `${day}T23:00:00.000Z`,
    endTime: `${add(day, 1)}T03:00:00.000Z`,
    timePrecision: "minute",
  };
});

process.stdout.write(JSON.stringify(out, null, 1) + "\n");
