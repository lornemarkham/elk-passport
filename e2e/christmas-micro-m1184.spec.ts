import { expect, test } from "@playwright/test";

/** M1184: featured events obey the filters; the weekend says its days. */

test("This weekend names its days in the When control", async ({ page }) => {
  await page.goto("/christmas?at=vernon");
  const option = page
    .getByTestId("when-select")
    .locator('option[value="weekend"]');
  await expect(option).toHaveText(/This weekend · \w{3}, \w{3} \d+/);
});

test("the Bethlehem Star leaves SilverStar results outside the radius", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon");
  await expect(page.getByTestId("bethlehem-star")).toBeVisible();
  await page.goto("/christmas?at=silverstar&km=10");
  await expect(page.getByTestId("bethlehem-star")).toHaveCount(0);
});

test("Food & Drink replaces Festive food", async ({ page }) => {
  await page.goto("/christmas?at=vernon");
  await expect(page.getByText("Festive food")).toHaveCount(0);
});

test("M1191: choosing Food & Drink in the page removes the showcase", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon&km=2&theme=food");
  await expect(page.getByTestId("bethlehem-star")).toHaveCount(0);
  await expect(page.getByTestId("featured-soon-card")).toHaveCount(0);
  await expect(page.getByTestId("active-filters")).not.toContainText(
    "always shown",
  );
  // Clearing the category brings the showcase back in place.
  await page.getByTestId("active-clear").click();
  await expect(page.getByTestId("bethlehem-star")).toBeVisible();
});

test("M1191: Christmas markets shows the Star as a normal card", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon&km=10&theme=markets");
  await expect(page.getByTestId("bethlehem-star")).toHaveCount(0);
  await expect(page.getByTestId("featured-result-card").first()).toBeVisible();
});
