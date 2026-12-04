import { expect, test } from "@playwright/test";

/**
 * **CourtQueue's service worker registers from `/badminton`.** Production
 * logged "The path of the provided scope ('/badminton') is not under the max
 * scope allowed ('/badminton/')" on every visit (M1259): a worker served from
 * `/badminton/sw.js` may not claim `/badminton` itself, so no push
 * registration ever existed. The script now lives at `/badminton-sw.js`,
 * whose maximum scope is the whole site. Needs no CourtQueue store: the
 * registration happens before any data is read.
 */
test("the service worker registers for /badminton without a scope error", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto("/badminton");
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          if (!("serviceWorker" in navigator)) return "unsupported";
          const regs = await navigator.serviceWorker.getRegistrations();
          return regs.map((r) => ({
            scope: new URL(r.scope).pathname,
            script: new URL(
              (r.active ?? r.installing ?? r.waiting)?.scriptURL ??
                "about:blank",
            ).pathname,
          }));
        }),
      { timeout: 15_000 },
    )
    .toEqual([{ scope: "/badminton", script: "/badminton-sw.js" }]);
  expect(errors.filter((e) => /scope/i.test(e))).toEqual([]);
});
