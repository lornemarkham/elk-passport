import { expect, test } from "@playwright/test";

/**
 * **Winter Park on a phone**: the third mountain on the shared template. No
 * Atlas here, so the spec asserts what is Passport's own: the hero, the
 * resort-published facts with their sources, the terrain finder, the train, and
 * that the page never states a live condition it was not given.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("Winter Park opens, finds terrain and shows the train", async ({
  page,
}) => {
  await page.goto("/snow/winter-park");
  await expect(page.locator("h1")).toHaveText(/Winter Park/i);
  await expect(page.getByTestId("photo-credit").first()).toContainText(
    "CC BY-SA",
  );
  await expect(page.getByText("Not reported")).toBeVisible();
  // No horizontal scroll on a phone.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  await page.goto("/snow/winter-park?view=lifts");
  const finder = page.getByTestId("terrain-finder");
  await expect(finder.locator("li")).toHaveCount(9);
  await page.getByTestId("vibe-steep").click();
  await expect(finder.locator("li")).toHaveCount(1);
  await expect(finder).toContainText("Mary Jane");
  await page.getByTestId("vibe-park").click();
  await expect(finder).toContainText("superpipe");

  await page.goto("/snow/winter-park?view=stay");
  await expect(page.getByTestId("transit")).toContainText("Moffat Tunnel");
  await expect(page.getByTestId("road")).toContainText("COtrip");
  await expect(page.locator("main")).not.toContainText("Silver Star road");
});

test("the Snow Day gateway lists Winter Park", async ({ page }) => {
  await page.goto("/snow");
  await expect(page.getByTestId("mountain-winter-park")).toBeVisible();
});
