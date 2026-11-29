import { expect, test } from "@playwright/test";

/**
 * **Christmas desktop review — final polish** (M1179). Clock-independent:
 * the featured events' own pages exist whatever the date, and the dining
 * page answers whatever Atlas holds (with no Atlas, it says so).
 */

test("a featured event's page offers Save, Directions and the official website", async ({
  page,
}) => {
  await page.goto("/christmas/event/bethlehem-star-2026");
  const actions = page.getByTestId("featured-actions");
  await expect(actions).toBeVisible();
  await expect(actions.getByTestId("featured-official")).toHaveText(
    /Official website/,
  );
  await expect(actions.getByTestId("featured-directions")).toBeVisible();
  const save = actions.getByTestId("featured-save");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "false");
});

test("featured cards on the page carry Save, View event and Good to know stays shut", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon");
  const cards = page.locator(
    '[data-testid="bethlehem-star"], [data-testid="featured-soon-card"], [data-testid="featured-also-tonight"], [data-testid="featured-headline"]',
  );
  const n = await cards.count();
  test.skip(n === 0, "no featured event is on at this date");
  for (const card of await cards.all()) {
    await expect(card.getByTestId("featured-save")).toBeVisible();
    await expect(card.getByTestId("featured-view")).toHaveAttribute(
      "href",
      /^\/christmas\/event\/.+/,
    );
    await expect(card.getByTestId("featured-directions")).toBeVisible();
    for (const d of await card.locator("details").all())
      await expect(d).not.toHaveAttribute("open", "");
  }
});

test("View all restaurants is a page, with the card's own actions", async ({
  page,
}) => {
  const r = await page.goto("/christmas/dining?at=vernon&day=2026-12-05");
  expect(r?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Restaurants near Vernon",
  );
  for (const card of await page.getByTestId("dining-card").all()) {
    await expect(card.getByTestId("save-dining")).toBeVisible();
    await expect(card.getByTestId("dining-details")).toBeVisible();
  }
});
