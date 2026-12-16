import { expect, test } from "@playwright/test";

/**
 * **Snow's front door leads with the time of day** (M1898): the moment
 * SilverStar's front page reads (M1891), on `/snow`. The page is static, so
 * the phone's clock decides; the instants below are Okanagan wall time
 * (UTC−7 all year from November 2026, `legalTime.ts`). Needs no Atlas.
 */
const AT: readonly [string, string, RegExp, string][] = [
  [
    "2026-12-15T14:30:00Z",
    "first-chair",
    /Is it a snow day\?/,
    "/snow/silverstar",
  ],
  ["2026-12-15T19:00:00Z", "on-the-hill", /Already out there\?/, "/snow/new"],
  [
    "2026-12-15T23:00:00Z",
    "last-call",
    /Après o'clock\./,
    "/snow/silverstar#eat",
  ],
  [
    "2026-12-16T03:30:00Z",
    "tonight",
    /Plan the next one tonight\./,
    "/snow/new",
  ],
  [
    "2026-12-16T09:00:00Z",
    "tonight",
    /Plan the next one tonight\./,
    "/snow/new",
  ],
];

for (const [instant, moment, title, href] of AT)
  test(`at ${instant} Snow leads with ${moment}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(instant));
    await page.goto("/snow");
    const lead = page.getByTestId("snow-moment");
    await expect(lead).toHaveAttribute("data-moment", moment);
    await expect(lead).toContainText(title);
    await expect(lead).toHaveAttribute("href", href);
    // The gateway's own first actions are still there (M1965).
    await expect(
      page.getByRole("link", { name: /plan a snow day/i }).first(),
    ).toBeVisible();
  });
