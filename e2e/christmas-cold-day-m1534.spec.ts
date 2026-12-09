import { expect, test } from "@playwright/test";

/**
 * **A cold day does not hold up Tonight** (customer QA M1534,
 * QA-87b3740486a25462 and the six findings beside it). A Vernon local on
 * desktop chose Tonight, then "Within 10 km". A single day is its own Atlas
 * corpus read, cold for the first visitor of the day; the page stayed dimmed
 * on the old answer past the robot's 15 s for each choice, the address never
 * changed, and they read every date and every distance: Songs of Christmas
 * on Thursday, The Nutcracker on Sunday, a Santa visit 26 km away. Now the
 * page answers from the undated slice within a few seconds — events cut to
 * their own dates — and says the places are still being checked.
 *
 * Needs the Atlas stand-in, by URL, to make the day read cold. The address
 * is checked on any server; the fallback itself shows only on one that has
 * not yet read today (run it first on a fresh server, or alone):
 *   E2E_ATLAS=1 E2E_ATLAS_STANDIN=http://localhost:3123
 */
const STANDIN = process.env.E2E_ATLAS_STANDIN;
test.use({
  viewport: { width: 1366, height: 900 },
  timezoneId: "America/Vancouver",
});

const setAtlas = (modes: Record<string, string>) =>
  fetch(`${STANDIN}/__mode`, { method: "POST", body: JSON.stringify(modes) });

test.afterEach(async () => {
  if (STANDIN) await setAtlas({ day: "ok" });
});

test("Tonight, then 10 km, apply while the day is cold", async ({ page }) => {
  test.skip(!STANDIN, "needs the Atlas stand-in by URL (E2E_ATLAS_STANDIN)");
  await page.goto("/christmas?at=vernon");
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 30_000 });
  await page.waitForLoadState("networkidle");
  // The stand-in's cold day takes 20 s; the robot gives up at 15.
  await setAtlas({ day: "cold" });

  await page.getByTestId("when-select").selectOption("tonight");
  await page.waitForURL(/when=tonight/, { timeout: 15_000 });
  await page.getByTestId("km-select").selectOption("10");
  await page.waitForURL(/km=10/, { timeout: 15_000 });
  await expect(page).toHaveURL(/when=tonight/);

  // On a server that already read today the day is warm and the answer is
  // the day's own; otherwise it is the undated slice, and the page says so.
  const note = page.getByTestId("day-unchecked");
  if (await note.count()) await expect(note).toContainText("open tonight");
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 100))),
  );
  // Nothing on the near list is farther than asked.
  const kms = await page
    .locator('[data-testid="shelf-near"] [data-km]')
    .evaluateAll((els) =>
      els.map((e) => Number((e as HTMLElement).dataset.km)),
    );
  for (const km of kms) expect(km).toBeLessThanOrEqual(10);
});
