import { expect, test } from "@playwright/test";

/**
 * **M1266: Silver Star from Christmas, places apart from events.** Needs the
 * village stand-in as `silverstar-village.spec.ts` does.
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");

test("Christmas around Silver Star opens the village guide, and the guide leads back", async ({
  page,
}) => {
  await page.goto("/christmas?at=silverstar");
  const band = page.getByTestId("silverstar-band");
  await expect(band).toBeVisible();
  // Christmas's own pieces are all still there.
  await expect(page.getByTestId("movies-band")).toBeVisible();
  await page.getByTestId("silverstar-band-link").click();
  await expect(page).toHaveURL(/\/snow\/silverstar\/explore\?from=christmas/);
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  await page
    .getByRole("link", { name: /Christmas around Silver Star/ })
    .click();
  await expect(page).toHaveURL(/\/christmas\?at=silverstar/);
});

test("every Christmas page carries a Silver Star door, a quiet one outside the village", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon");
  await expect(page.getByTestId("silverstar-band")).toHaveCount(0);
  await expect(page.getByTestId("silverstar-line")).toBeVisible();
  await expect(page.getByTestId("xmas-nav-silverstar")).toHaveAttribute(
    "href",
    /\/snow\/silverstar\/explore/,
  );
});

test("the guide keeps places that are there apart from events on a date", async ({
  page,
}) => {
  await page.goto("/snow/silverstar/explore");
  await expect(page.locator("[data-ready=true]")).toBeVisible();
  const cards = page.getByTestId("stop-card");
  // The places/events split lives under "More filters".
  const more = page.locator("details", {
    has: page.getByTestId("nature-venue"),
  });
  if (!(await more.evaluate((e) => (e as HTMLDetailsElement).open)))
    await more.locator("summary").click();
  await page.getByTestId("nature-venue").click();
  await expect(cards.first()).toBeVisible();
  const badges = await page.getByTestId("nature-badge").allTextContents();
  expect(badges.length).toBeGreaterThan(10);
  expect(new Set(badges)).toEqual(new Set(["Place"]));
  // Restaurants and pubs, the accented cafés, and the lifts are all here.
  for (const name of ["Long Johns Pub", "Bugaboos Bakery Café"])
    await expect(
      page.getByRole("heading", { name, exact: true }).first(),
    ).toBeVisible();
  await page.getByTestId("nature-event").click();
  await expect(cards.first()).toBeVisible();
  expect(
    new Set(await page.getByTestId("nature-badge").allTextContents()),
  ).toEqual(new Set(["Event"]));
  await expect(page.getByTestId("range-tonight")).toContainText(/\(\d+\)/);
});
