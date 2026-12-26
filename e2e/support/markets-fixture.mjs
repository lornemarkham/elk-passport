// Fictional Denver events for the markets specs (`e2e/markets.spec.ts`).
//
// The committed corpus (`atlas-candidates-2026-10-11.json.gz`) holds no
// Denver, Park City or Salt Lake City record, so `/markets/denver` is a 404
// on it and the market door never opens. This adds Denver events in Atlas's
// `/discovery/candidates` shape, dated from the day the stand-in starts rather
// than a saved day, so the fixture does not age out the way the corpus does.
//
// Every name is invented and says it is a fixture. None of it is Atlas data,
// and none of it may be shown as a real listing.
//
//   node e2e/support/atlas-standin.mjs <corpus> <port> --markets

const DENVER = [-104.9903, 39.7392];

/** `YYYY-MM-DD` in Denver's own day, `offset` days from `now`. */
export function denverDay(now, offset = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Denver",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type).value;
  const day = new Date(
    `${get("year")}-${get("month")}-${get("day")}T00:00:00Z`,
  );
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}

const VENUES = [
  "Fixture Hall",
  "Fixture Market Square",
  "Fixture Riverside Stage",
  "Fixture Gallery",
];

/**
 * Offsets from today, chosen so every section of the market page has cards:
 * today, the next seven days (which always include a weekend day), and the
 * rest of the 30-day window. Two carry a stated clock time, so the spec's
 * "no clock Atlas cannot vouch for" check has something to refuse.
 */
const PLAN = [0, 0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 13, 15, 18, 21, 24, 27, 29];
const TIMED = new Set([2, 9]);

export function marketEvents(now = new Date()) {
  return PLAN.map((offset, i) => {
    const day = denverDay(now, offset);
    const timed = TIMED.has(offset);
    const venue = VENUES[i % VENUES.length];
    return {
      id: `fixture-denver-${String(i + 1).padStart(2, "0")}`,
      kind: "Event",
      name: `Fixture Denver event ${i + 1}`,
      aliases: [],
      subtype: "Festival",
      description:
        "A fictional event for the markets specs. It is not a real listing and is not from Atlas.",
      mediaCount: 0,
      containsCount: 0,
      // A stated day is midnight UTC with `day` precision, as Atlas holds it.
      // A stated time is 7 p.m. Mountain (01:00Z the next day in winter).
      startTime: timed
        ? new Date(`${day}T19:00:00-07:00`).toISOString()
        : `${day}T00:00:00.000Z`,
      timePrecision: timed ? "minute" : "day",
      regionIds: [],
      availability: { basis: "event-interval" },
      location: { name: venue, basis: "happens-at" },
      coordinates: DENVER,
      geography: {
        state: "observed",
        locality: "Denver",
        localityBasis: "observed",
        coordinates: DENVER,
        coordinatesBasis: "observed",
        area: { id: "denver", name: "Denver" },
        evidence: [],
      },
    };
  });
}
