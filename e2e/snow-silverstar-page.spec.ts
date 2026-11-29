import { expect, test } from "@playwright/test";

/**
 * **The SilverStar page reads Atlas's mountain routes.**
 *
 * Needs Atlas's `mountain/1` answers: run `scripts/critic/mountain-mock.mjs`
 * (real contract samples) and point `ATLAS_API_URL` at it, with
 * `E2E_MOUNTAIN=1`. Production verification is a separate step against the
 * live page; this proves the page words what Atlas says and invents nothing.
 */
test.skip(!process.env.E2E_MOUNTAIN, "needs the mountain stand-in");

for (const [label, viewport] of [
  ["phone", { width: 390, height: 844 }],
  ["desktop", { width: 1280, height: 900 }],
] as const) {
  test(`SilverStar shows live conditions, venues and activities (${label})`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/snow/silverstar");
    const c = page.getByTestId("silverstar-conditions");
    await expect(c).toContainText("40 cm");
    await expect(c).toContainText("0 of 10 lifts open");
    await expect(c).toContainText("0 of 133 trails open");
    await expect(page.getByTestId("silverstar-terrain")).toContainText(
      "55 blue",
    );
    await expect(
      page.getByTestId("silverstar-venues").getByRole("listitem"),
    ).not.toHaveCount(0);
    await expect(
      page.getByTestId("silverstar-activities").getByRole("listitem"),
    ).toHaveCount(15);
    await expect(
      page.getByTestId("silverstar-services").getByRole("listitem"),
    ).not.toHaveCount(0);
    await expect(page.getByRole("link", { name: /Pow Cam/ })).toHaveAttribute(
      "href",
      /skisilverstar\.com/,
    );
    // No horizontal scroll on a phone.
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
  });
}
