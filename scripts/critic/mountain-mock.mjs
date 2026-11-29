// A stand-in Atlas for SilverStar's mountain page: serves Atlas's real
// `mountain/1` responses (M1197's contract samples, saved under
// src/domain/snow/fixtures/silverstar) and an empty corpus. Read-only, local,
// and it says what it is on every response.
//
//   node scripts/critic/mountain-mock.mjs [port=3125] [mode=live]
//   ATLAS_API_URL=http://127.0.0.1:3125 E2E_MOUNTAIN=live npx playwright test e2e/snow-silverstar-page.spec.ts
//
// mode: `live` dates the reading 8 minutes ago, `stale` dates it 3 hours ago
// while still saying "fresh" (Passport must judge it stale on its own clock),
// `absent` answers 404 for every mountain route, as production Atlas does
// until /mountains ships. Clear .next/cache/fetch-cache between modes.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const dir = new URL(
  "../../src/domain/snow/fixtures/silverstar/",
  import.meta.url,
);
const routes = {
  "/mountains/silverstar": "overview",
  "/mountains/silverstar/webcams": "webcams",
  "/mountains/silverstar/village": "village",
  "/mountains/silverstar/activities": "activities",
  "/mountains/silverstar/services": "services",
};
const port = Number(process.argv[2] ?? 3125);
const mode = process.argv[3] ?? "live";
const ago = { live: 8, stale: 180 }[mode];

/** The overview with its reading re-dated to this mode's age. */
function overview() {
  const body = JSON.parse(readFileSync(new URL("overview.json", dir), "utf8"));
  body.live.readAt = new Date(Date.now() - ago * 60_000).toISOString();
  body.live.ageMinutes = ago;
  return JSON.stringify(body);
}

createServer((req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  res.setHeader("x-ghad-critic", "mountain-mock");
  res.setHeader("content-type", "application/json");
  if (pathname === "/discovery/candidates") {
    res.writeHead(200);
    return res.end('{"candidates":[]}');
  }
  const name = routes[pathname];
  if (!name || mode === "absent") {
    res.writeHead(404);
    return res.end('{"error":"Not found."}');
  }
  res.writeHead(200);
  res.end(
    name === "overview"
      ? overview()
      : readFileSync(new URL(`${name}.json`, dir)),
  );
}).listen(port, "127.0.0.1", () =>
  console.log(`mountain-mock (${mode}) on ${port}`),
);
