import { devices, expect, test, type Page } from "@playwright/test";

/**
 * **A card says the hours its place states** (customer QA M1448,
 * QA-267edbaef93fec9c and QA-09d4b210ae3e75f6). A Vernon local asking for
 * tonight within 10 km saw Artsolutely's market as "Times not listed" and
 * Kal Tire Place as "Seasonal — dates and hours not listed", while Atlas
 * held both publishers' own hours. The cards now print today's.
 *
 * Runs against an Atlas stand-in serving the two production records of
 * 2026-12-08, unchanged:
 *
 *   node scripts/critic/atlas-mock.mjs e2e/fixtures/christmas-events/m1448-tonight-hours.json 3146 &
 *   ATLAS_API_URL=http://127.0.0.1:3146 … next start -p 3131
 *   E2E_CHRISTMAS_HOURS=1 E2E_PORT=3131 npx playwright test e2e/christmas-tonight-hours-m1448.spec.ts
 *
 * Which hours are "today's" depends on the day it runs, so the spec reads
 * the Pacific weekday and expects that day's stated hours. The market's
 * season ends on December 24; after it, only the arena is checked.
 */
test.skip(
  process.env.E2E_CHRISTMAS_HOURS !== "1",
  "needs the M1448 Atlas stand-in (see the header)",
);

const { defaultBrowserType: _unused, ...phone } = devices["iPhone 13"];
void _unused;
test.use({ ...phone, timezoneId: "America/Vancouver" });

/** Today in Vancouver (BC keeps UTC-7 all year from 2026). */
const today = new Date(Date.now() - 7 * 3_600_000).toISOString().slice(0, 10);
const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday

const MARKET = "Artsolutely 21st Annual Holiday Artisan Market & Fundraiser";
const marketHours =
  today === "2026-12-24"
    ? "9 am – 1 pm"
    : weekday === 0
      ? "11 am – 4 pm"
      : weekday === 6
        ? "9 am – 5 pm"
        : "9 am – 7 pm";
const arenaHours = weekday >= 1 && weekday <= 4 ? "8 am – 8 pm" : "8 am – 4 pm";

const card = (page: Page, title: string) =>
  page
    .locator('[data-testid="find-card"], [data-testid="find-feature"]')
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .first();

async function open(page: Page) {
  await page.goto("/christmas?at=vernon&km=10");
  await expect(page.getByTestId("finder")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test("the market's card prints today's stated hours, not 'Times not listed'", async ({
  page,
}) => {
  test.skip(
    today < "2026-11-28" || today > "2026-12-24",
    "outside the market's stated season",
  );
  await open(page);
  const market = card(page, MARKET);
  await expect(market).toContainText(
    `Open today ${marketHours}, by its own hours`,
  );
  await expect(market).not.toContainText(/not listed/i);
});

test("the arena's card prints today's stated hours, not 'dates and hours not listed'", async ({
  page,
}) => {
  await open(page);
  const arena = card(page, "Kal Tire Place");
  await expect(arena).toContainText(
    `Open today ${arenaHours}, by its own hours`,
  );
  await expect(arena).not.toContainText(/not listed/i);
});
