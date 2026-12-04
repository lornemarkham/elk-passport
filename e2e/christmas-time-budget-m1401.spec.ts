import { devices, expect, test, type Page } from "@playwright/test";

/**
 * **A time budget bounds "worth the drive"** (customer QA M1401,
 * QA-c24a19ad5c94ad1e and kin). Someone on a phone, already out, with two
 * hours and a car, within 20 km of Vernon, was offered light-ups 55–90 km
 * away. With hours stated, the drive shelf reaches only a quarter of that
 * time each way (two hours: 30 km); without them, its usual reach.
 */
const WITH_ATLAS = process.env.E2E_ATLAS === "1";
const { defaultBrowserType: _unused, ...phone } = devices["iPhone 13"];
void _unused;
test.use({ ...phone, timezoneId: "America/Vancouver" });

/** Open a discovery and wait for the shelves drawn after hydration. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByTestId("finder")).toBeVisible();
  await page.waitForLoadState("networkidle");
  // The far shelves are drawn a frame after the page is in the hand.
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 100))),
  );
}

/** The straight-line km each card on the drive shelf states. */
const driveKms = (page: Page) =>
  page
    .getByTestId("shelf-drive")
    .locator('[data-testid="find-feature"], [data-testid="find-card"]')
    .evaluateAll((els) =>
      els
        .map((e) => (e.textContent ?? "").match(/≈\s*(\d+(?:\.\d+)?)\s*km/))
        .filter((m): m is RegExpMatchArray => m !== null)
        .map((m) => Number(m[1])),
    );

test("two hours to spare: nothing on worth the drive is beyond 30 km", async ({
  page,
}) => {
  test.skip(!WITH_ATLAS, "needs an Atlas stand-in");
  const ask = "/christmas?at=vernon&km=20&when=tonight&ages=&budget=any";
  // Without a time budget the shelf keeps its usual reach (on the committed
  // corpus: a market about 45 km out).
  await open(page, ask);
  const usual = await driveKms(page);
  test.info().annotations.push({
    type: "without hours",
    description: usual.join(", ") || "none",
  });
  await open(page, `${ask}&hours=2`);
  for (const km of await driveKms(page)) expect(km).toBeLessThanOrEqual(30);
  // One hour leaves nothing beyond the 20 km they chose.
  await open(page, `${ask}&hours=1`);
  await expect(page.getByTestId("shelf-drive")).toHaveCount(0);
});
