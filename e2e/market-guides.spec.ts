import { expect, test } from "@playwright/test";

/**
 * **Denver and Utah guides** (M2211). Written, sourced content: no Atlas needed.
 * The promises: every stop shows the page it was read on; no price or hour is
 * printed; a guide can be shared; a returning visitor is met where they left.
 */
test.describe("market guides", () => {
  test("the Denver index lists itineraries and guides", async ({ page }) => {
    await page.goto("/markets/denver/guides");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Denver",
    );
    await expect(
      page.getByRole("heading", { level: 2, name: "Day itineraries" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Guides" }),
    ).toBeVisible();
    expect(await page.locator("main ul li a").count()).toBeGreaterThan(8);
  });

  test("a guide shows each stop's source and no price or hour", async ({
    page,
  }) => {
    await page.goto("/markets/utah/guides/park-city-day");
    await expect(
      page.getByRole("heading", { level: 1, name: /Park City day/ }),
    ).toBeVisible();
    const sources = page.getByText(/^Source:/);
    expect(await sources.count()).toBeGreaterThanOrEqual(3);
    const body = (await page.locator("main").innerText()).replace(
      /Last checked[\s\S]*$/,
      "",
    );
    expect(body).not.toMatch(/\$\s?\d|\b\d{1,2}:\d\d\s?(am|pm)?\b/i);
    await expect(page.getByText("Before you go:")).toBeVisible();
    // Canonical and text-only Open Graph, indexable.
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/markets\/utah\/guides\/park-city-day$/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute(
      "content",
      /noindex/,
    );
  });

  test("a guide can be shared with an attributed link", async ({ page }) => {
    await page.goto("/markets/denver/guides/denver-date-night");
    const text = page.getByRole("link", { name: "Text it" });
    await expect(text).toHaveAttribute("href", /sms:/);
    await expect(text).toHaveAttribute("href", /src%3Dguide-share/);
    await expect(page.getByRole("link", { name: "Email it" })).toHaveAttribute(
      "href",
      /mailto:/,
    );
  });

  test("a returning visitor is offered their market", async ({ page }) => {
    await page.goto("/markets/denver/guides");
    await page.goto("/markets");
    await expect(
      page.getByRole("link", { name: /Pick up your Denver guides/ }),
    ).toBeVisible();
    await page.goto("/markets/denver/guides");
    await expect(page.getByText("Welcome back.")).toHaveCount(0);
  });

  test("an unknown guide or market is a 404", async ({ page }) => {
    expect((await page.goto("/markets/denver/guides/nope"))!.status()).toBe(
      404,
    );
    expect((await page.goto("/markets/atlantis/guides"))!.status()).toBe(404);
  });
});
