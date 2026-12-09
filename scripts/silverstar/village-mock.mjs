// A stand-in Atlas for the SilverStar village guide: Atlas's real `mountain/1`
// samples plus a `/discovery/candidates` body built from the saved production
// read of 2026-11-29 (src/domain/silverstar/fixtures). Read-only, local, and it
// says what it is on every response.
//
//   node scripts/silverstar/village-mock.mjs [port=3125] [mode=live|absent|empty]
//   ATLAS_API_URL=http://127.0.0.1:3125 npx next dev -p 3131
//
// `empty` answers the corpus with no candidates (Atlas answered, village bare);
// `absent` also 404s the mountain routes. No answer at all is just: don't start it.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const fixtures = new URL(
  "../../src/domain/snow/fixtures/silverstar/",
  import.meta.url,
);
const pool = JSON.parse(
  gunzipSync(
    readFileSync(
      new URL(
        "../../src/domain/silverstar/fixtures/pool-2026-11-29.json.gz",
        import.meta.url,
      ),
    ),
  ).toString("utf8"),
);
const port = Number(process.argv[2] ?? 3125);
const mode = process.argv[3] ?? "live";
const routes = {
  "/mountains/silverstar": "overview",
  "/mountains/silverstar/webcams": "webcams",
  "/mountains/silverstar/village": "village",
  "/mountains/silverstar/activities": "activities",
  "/mountains/silverstar/services": "services",
};

/** An Experience back into the wire shape Passport's mapper reads. */
const candidate = (e) => {
  const g = e.geography?.coordinates;
  return {
    id: e.id,
    kind: e.kind,
    name: e.title,
    aliases: e.aliases ?? [],
    subtype: e.subtype,
    description: e.shortDescription,
    mediaCount: 0,
    coordinates: e.location?.latitude
      ? [e.location.longitude, e.location.latitude]
      : g,
    containsCount: e.containsCount ?? 0,
    regionIds: e.regionIds ?? [],
    startTime: e.startTime,
    endTime: e.endTime,
    timePrecision: e.timePrecision,
    availability: e.availability,
    occurrence: e.occurrence,
    geography: e.geography,
    environment: e.environment,
    suitability: e.suitability,
    schedule: e.schedule,
    knowledge: e.knowledge,
    presentationImage: e.presentationImage,
    visitDuration: e.visitDuration,
    venue: e.venue,
  };
};

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  res.setHeader("x-ghad-critic", "village-mock");
  res.setHeader("content-type", "application/json");
  if (pathname === "/discovery/candidates") {
    res.writeHead(200);
    return res.end(
      JSON.stringify({
        candidates: mode === "empty" ? [] : pool.map(candidate),
      }),
    );
  }
  // Atlas's Places catalogue, empty: the subject page (`/passport/<id>`) a
  // village card links to reads it for its "Keep exploring" pictures, and
  // production has one. Nothing in the village is a catalogue Place here, so
  // the page falls through to the candidate above, as it does live (M1440).
  if (pathname === "/places") {
    res.writeHead(200);
    return res.end("[]");
  }
  const name = routes[pathname];
  if (!name || mode === "absent") {
    res.writeHead(404);
    return res.end('{"error":"Not found."}');
  }
  if (name === "overview") {
    const body = JSON.parse(
      readFileSync(new URL("overview.json", fixtures), "utf8"),
    );
    body.live.readAt = new Date(Date.now() - 8 * 60_000).toISOString();
    body.live.ageMinutes = 8;
    res.writeHead(200);
    return res.end(JSON.stringify(body));
  }
  res.writeHead(200);
  res.end(readFileSync(new URL(`${name}.json`, fixtures)));
}).listen(port, "127.0.0.1", () =>
  console.log(`village-mock (${mode}) on ${port}`),
);
