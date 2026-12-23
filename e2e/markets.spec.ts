import { expect, test } from "@playwright/test";

/**
 * **Denver and Utah: what is on, and nothing pretended** (M2209). The two
 * Denver tests need Atlas to hold Denver events and no US places. The saved
 * corpus holds none, so they run against the stand-in's own markets fixture
 * (fictional events dated from the day it starts), and skip without it:
 *
 *   node e2e/support/atlas-standin.mjs <corpus> 3126 --markets
 *   ATLAS_API_URL=http://localhost:3126 npx next start -p 3120
 *   E2E_PORT=3120 E2E_ATLAS=1 E2E_MARKETS=1 npx playwright test e2e/markets.spec.ts
 */
const MARKETS = process.env.E2E_MARKETS === "1";
const NEEDS = "needs the stand-in's Denver fixture (--markets, E2E_MARKETS=1)";

test.describe("markets", () => {
  test("Denver says what is on and what it cannot do yet", async ({ page }) => {
    test.skip(!MARKETS, NEEDS);
    await page.goto("/markets/denver");
    await expect(
      page.getByRole("heading", { level: 1, name: /What.s on in Denver/ }),
    ).toBeVisible();
    for (const name of ["Today", "This weekend", "In the next 30 days"])
      await expect(
        page.getByRole("heading", { level: 2, name, exact: true }),
      ).toBeVisible();
    const gaps = page.getByLabel("What Go Have a Day does here yet");
    await expect(gaps).toContainText("Date night");
    await expect(gaps).toContainText("not yet");
    await expect(gaps).toContainText("Atlas holds 0 records");
    // No clock Atlas cannot vouch for: the date line of every card.
    const dates = await page.locator("main li a p.uppercase").allTextContents();
    expect(dates.length).toBeGreaterThan(10);
    for (const line of dates) expect(line).not.toMatch(/\d:\d\d|[ap]\.?m\b/i);
  });

  test("a market Atlas does not hold is a 404", async ({ page }) => {
    expect((await page.goto("/markets/atlantis"))!.status()).toBe(404);
  });

  test("a visitor near Denver is offered one line; one in BC is not", async ({
    browser,
  }) => {
    test.skip(!MARKETS, NEEDS);
    const near = await browser.newContext({
      extraHTTPHeaders: {
        "x-vercel-ip-latitude": "39.74",
        "x-vercel-ip-longitude": "-104.99",
      },
    });
    const here = await near.newPage();
    await here.goto("/discovery");
    await expect(here.getByTestId("market-door")).toContainText("Denver");
    await near.close();

    const bc = await browser.newContext({
      extraHTTPHeaders: {
        "x-vercel-ip-latitude": "50.27",
        "x-vercel-ip-longitude": "-119.27",
      },
    });
    const there = await bc.newPage();
    await there.goto("/discovery");
    await expect(there.getByTestId("seasonal-showcase")).toBeVisible();
    await expect(there.getByTestId("market-door")).toHaveCount(0);
    await bc.close();
  });
});
