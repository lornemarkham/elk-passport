import { expect, test } from "@playwright/test";

/**
 * **Christmas, green in production** (M1225). Clock-independent: the
 * featured event's own page exists whatever the date, and Surprise answers
 * whatever Atlas holds.
 */

test("an event's own page can be shared", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/christmas/event/bethlehem-star-2026");
  const share = page.getByTestId("event-share");
  await expect(share).toBeVisible();
  await page.evaluate(() => {
    // The desktop path: no share sheet, the link copied.
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  await share.click();
  await expect(page.getByRole("status")).toHaveText(/Link copied/);
});

test("signed out, Surprise asks no board of anybody", async ({ page }) => {
  const boards: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/boards"))
      boards.push(r.url());
  });
  await page.goto("/christmas/surprise?at=vernon");
  await expect(page.locator("h1")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(boards).toEqual([]);
});
