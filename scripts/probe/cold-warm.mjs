// Times a production page the way the release guardian reads it, once cold and
// then warm, so a "read operation timed out" smoke failure can be told apart:
// slow first byte, a long stall mid-stream, or a slow whole body.
//
// The guardian (elk-guardian production_qa) opens the URL with urllib, a
// 25-second socket timeout, and reads the body looking for its `contains`
// text; one retry after 5 s. A socket timeout fires when no bytes arrive for
// 25 s, so the number that matters is the longest silence (`gap`), not the
// total. This probe reports both.
//
// "Cold" is a fresh connection to a URL the edge has never seen (a unique
// query string), so Vercel must run the function; "warm" repeats one URL on
// fresh connections straight after. It cannot force a cold function instance;
// it can only make one more likely. Read-only: GET requests, nothing stored.
//
//   node scripts/probe/cold-warm.mjs [url=https://www.iamoctober.com/] [warm=3] [contains=October]
import { request } from "node:https";
import { performance } from "node:perf_hooks";

const [
  target = "https://www.iamoctober.com/",
  warmCount = "3",
  contains = "October",
] = process.argv.slice(2);
const GUARDIAN_TIMEOUT_S = 25;

function once(url) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const at = () => (performance.now() - t0) / 1000;
    let ttfb = null;
    let last = null;
    let gap = 0;
    let bytes = 0;
    const chunks = [];
    const req = request(
      url,
      { agent: false, headers: { "user-agent": "elk-guardian/1 (probe)" } },
      (res) => {
        ttfb = at();
        last = ttfb;
        res.on("data", (c) => {
          const now = at();
          gap = Math.max(gap, now - last);
          last = now;
          bytes += c.length;
          if (bytes <= 400000) chunks.push(c);
        });
        res.on("end", () => {
          const body = Buffer.concat(chunks).toString("utf8");
          resolve({
            status: res.statusCode,
            ttfb,
            gap: Math.max(gap, ttfb),
            total: at(),
            bytes,
            found: body.includes(contains),
            cache: res.headers["x-vercel-cache"] ?? "-",
            id: res.headers["x-vercel-id"] ?? "-",
          });
        });
      },
    );
    req.setTimeout(120000, () => req.destroy(new Error("no bytes for 120 s")));
    req.on("error", (e) =>
      resolve({ status: 0, error: e.message, total: at() }),
    );
    req.end();
  });
}

const s = (n) => (n == null ? "-" : `${n.toFixed(2)}s`);
function line(label, r) {
  if (r.error) return `${label}  ERROR ${r.error} after ${s(r.total)}`;
  const verdict =
    r.status === 200 && r.found && r.gap < GUARDIAN_TIMEOUT_S
      ? "would pass"
      : "WOULD FAIL";
  return [
    label,
    `HTTP ${r.status}`,
    `ttfb ${s(r.ttfb)}`,
    `gap ${s(r.gap)}`,
    `total ${s(r.total)}`,
    `${r.bytes} B`,
    `"${contains}" ${r.found ? "found" : "MISSING"}`,
    `cache ${r.cache}`,
    `id ${r.id}`,
    verdict,
  ].join("  ");
}

const cold = new URL(target);
cold.searchParams.set("probe", `${Date.now().toString(36)}`);
console.log(`${new Date().toISOString()}  ${target}`);
console.log(`guardian threshold: ${GUARDIAN_TIMEOUT_S}s of silence\n`);
const results = [await once(cold)];
console.log(line("cold  ", results[0]));
for (let i = 1; i <= Number(warmCount); i++) {
  const r = await once(target);
  results.push(r);
  console.log(line(`warm ${i}`, r));
}
process.exitCode = results.some((r) => r.error || r.gap >= GUARDIAN_TIMEOUT_S)
  ? 1
  : 0;
