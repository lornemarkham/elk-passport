import { expect, test, type Page } from "@playwright/test";

/**
 * **A cold age does not hold up the rest of the ask** (customer QA M1429,
 * QA-dca7ad3551639201, QA-703537790166549d). A family with a 4- and a
 * 7-year-old set ages, free and two hours for the weekend. Each youngest age
 * is its own Atlas read, 23–29 s cold on production, so the address never
 * changed and they read the unbounded page: light-ups 66 and 90 km away.
 * Now the page answers the time, price and distance within a few seconds,
 * and says the age rules are still being checked. The age-less read it
 * answers from starts alongside the aged one (M1506): a cold Atlas no longer
 * costs the wait and then the read.
 *
 * Needs the Atlas stand-in, by URL, to make the age read cold:
 *   E2E_ATLAS=1 E2E_ATLAS_STANDIN=http://localhost:3123
 */
const STANDIN = process.env.E2E_ATLAS_STANDIN;
test.use({
  viewport: { width: 1366, height: 900 },
  timezoneId: "America/Vancouver",
});
test.describe.configure({ mode: "serial" });

const setAtlas = (modes: Record<string, string>) =>
  fetch(`${STANDIN}/__mode`, { method: "POST", body: JSON.stringify(modes) });

test.afterEach(async () => {
  if (STANDIN) await setAtlas({ age: "ok", candidates: "ok" });
});

/**
 * An age and day this server has not read, for each test: it keeps every
 * read it makes, with and without the age. One clock for the file, so the two
 * tests never land on the same day.
 */
const n = Date.now();
const fresh = (salt: number) => ({
  age: 2 + ((n + salt) % 9),
  day: `2026-12-${String(10 + ((Math.floor(n / 9) + salt) % 18)).padStart(2, "0")}`,
});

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

test("ages, free and two hours apply while the age verdict is cold", async ({
  page,
}) => {
  test.skip(!STANDIN, "needs the Atlas stand-in by URL (E2E_ATLAS_STANDIN)");
  const { age, day } = fresh(0);
  await setAtlas({ age: "cold" });
  const started = Date.now();
  await page.goto(
    `/christmas?at=vernon&from=${day}&to=${day}&ages=${age}%2C+${age + 3}&budget=free&hours=2`,
  );
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  // The robot gives up at 15 s; the stand-in's cold age takes 20.
  expect(Date.now() - started).toBeLessThan(15_000);
  await expect(page.getByTestId("age-unchecked")).toContainText(
    `${age}-year-old`,
  );
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 100))),
  );
  // Two hours still bound the drive: a quarter each way, 30 km.
  for (const km of await driveKms(page)) expect(km).toBeLessThanOrEqual(30);
});

test("a cold Atlas does not add the wait to the age-less answer", async ({
  page,
}) => {
  test.skip(!STANDIN, "needs the Atlas stand-in by URL (E2E_ATLAS_STANDIN)");
  const { age, day } = fresh(9);
  // Every corpus read takes the stand-in's cold 4 s; the aged one 20 s more.
  // Before M1506 the age-less read began only after the 6 s wait, so the
  // finder could not arrive under 10 s. Now it arrives at the cold read.
  await setAtlas({ age: "cold", candidates: "slow" });
  const started = Date.now();
  await page.goto(
    `/christmas?at=vernon&from=${day}&to=${day}&ages=${age}%2C+${age + 3}&budget=free&hours=2`,
  );
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 15_000 });
  expect(Date.now() - started).toBeLessThan(9_500);
  await expect(page.getByTestId("age-unchecked")).toContainText(
    `${age}-year-old`,
  );
});

test("with the age verdict back in time, nothing is said about it", async ({
  page,
}) => {
  test.skip(!STANDIN, "needs the Atlas stand-in by URL (E2E_ATLAS_STANDIN)");
  await page.goto(
    "/christmas?at=vernon&when=weekend&ages=4%2C+7&budget=free&hours=2",
  );
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("age-unchecked")).toHaveCount(0);
});
