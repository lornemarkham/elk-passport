import { expect, test } from "@playwright/test";

/**
 * **The seasonal showcase on the homepage, and ordinary search beside it**
 * (M1187). Against the Atlas stand-in (`scripts/critic/atlas-mock.mjs`).
 */
test.describe("seasonal showcase", () => {
  test("is a compact set of real links above ordinary Discovery", async ({
    page,
  }) => {
    await page.goto("/discovery");
    const showcase = page.getByTestId("seasonal-showcase");
    await expect(showcase).toBeVisible();
    await expect(showcase.getByRole("link")).toHaveCount(4);
    for (const [id, href] of [
      ["christmas", "/christmas"],
      ["snow", "/snow"],
      ["sesh-wars", "/snow/sesh-wars"],
      ["winter-adventures", "/discovery?ask=winter"],
    ] as const)
      await expect(page.getByTestId(`season-door-${id}`)).toHaveAttribute(
        "href",
        href,
      );
    // Compact: no banner, and the ordinary question is still on the page.
    expect((await showcase.boundingBox())!.height).toBeLessThan(56);
    await expect(page.getByTestId("ask-input")).toBeVisible();
  });

  test("Winter adventures opens Discovery already answering winter", async ({
    page,
  }) => {
    await page.goto("/discovery");
    await page.getByTestId("season-door-winter-adventures").click();
    await expect(page.getByTestId("ask-answer")).toBeVisible();
    await expect(page.getByTestId("ask-answer")).toContainText(
      /winter adventures/i,
    );
  });

  test.describe("on a phone", () => {
    test.use({
      viewport: { width: 412, height: 915 },
      hasTouch: true,
      isMobile: true,
    });
    test("never scrolls the page sideways", async ({ page }) => {
      await page.goto("/discovery");
      await expect(page.getByTestId("seasonal-showcase")).toBeVisible();
      const scrolls = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(scrolls).toBe(false);
      await page.getByTestId("season-door-christmas").click();
      await expect(page).toHaveURL(/\/christmas/);
    });
  });
});

test.describe("ordinary search needs no experience", () => {
  for (const [said, heading] of [
    ["pubs", /bars & pubs/i],
    ["cafes", /coffee/i],
    ["pizza", /restaurants/i],
    ["things to do", /ideas/i],
  ] as const)
    test(`"${said}" is answered from Atlas`, async ({ page }) => {
      await page.goto(`/discovery?ask=${encodeURIComponent(said)}`);
      await expect(page.getByTestId("ask-answer")).toContainText(heading);
    });
});
