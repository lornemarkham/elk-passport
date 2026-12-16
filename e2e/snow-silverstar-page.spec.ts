import { expect, test } from "@playwright/test";

/**
 * **The SilverStar page reads Atlas's mountain routes.**
 *
 * Needs Atlas's `mountain/1` answers: run `scripts/critic/mountain-mock.mjs
 * <port> <mode>` (real contract samples) and point `ATLAS_API_URL` at it, with
 * `E2E_MOUNTAIN=<mode>`: `live`, `stale` or `absent` (the 404 production gives
 * until Atlas ships /mountains). Production verification is a separate step
 * against the live page; this proves the page words what Atlas says and
 * invents nothing.
 */
const MODE = process.env.E2E_MOUNTAIN;
test.skip(!MODE, "needs the mountain stand-in");

const phoneFits = async (page: import("@playwright/test").Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);

for (const [label, viewport] of [
  ["phone", { width: 390, height: 844 }],
  ["desktop", { width: 1280, height: 900 }],
] as const) {
  test(`SilverStar with no mountain route says live conditions arrive soon (${label})`, async ({
    page,
  }) => {
    test.skip(MODE !== "absent", "absent mode only");
    await page.setViewportSize(viewport);
    await page.goto("/snow/silverstar");
    await expect(page.getByTestId("silverstar-live-pending")).toContainText(
      "Live conditions from Atlas arrive soon",
    );
    await expect(page.getByTestId("silverstar-conditions")).toHaveCount(0);
    // No lift, run or snow figure appears without a reading.
    const today = page.locator("section", {
      has: page.getByRole("heading", { name: "The mountain today" }),
    });
    await expect(today).not.toContainText(/\d+ of \d+ (lifts|trails)/);
    await expect(today).not.toContainText(/\d+ cm\b/);
    await expect(
      page.getByRole("link", { name: /Lifts & trails open now/ }),
    ).toHaveAttribute("href", /skisilverstar\.com/);
    await phoneFits(page);
  });

  test(`SilverStar labels an old reading stale, never now (${label})`, async ({
    page,
  }) => {
    test.skip(MODE !== "stale", "stale mode only");
    await page.setViewportSize(viewport);
    await page.goto("/snow/silverstar");
    const c = page.getByTestId("silverstar-conditions");
    await expect(c).toHaveAttribute("data-reading", "stale");
    await expect(c).toContainText("Stale reading");
    await expect(
      page.getByText(/STALE · Atlas · mountain conditions/),
    ).toBeVisible();
    await expect(page.getByText(/As of .*\(3 h ago\)/)).toBeVisible();
    await expect(
      page.getByText(/LIVE · Atlas · mountain conditions/),
    ).toHaveCount(0);
    await phoneFits(page);
  });

  test(`SilverStar shows live conditions, venues and activities (${label})`, async ({
    page,
  }) => {
    test.skip(MODE !== "live", "live mode only");
    await page.setViewportSize(viewport);
    await page.goto("/snow/silverstar");
    await expect(
      page.getByText(/Read from the resort at .*\(8 min ago\)/),
    ).toBeVisible();
    const c = page.getByTestId("silverstar-conditions");
    await expect(c).toHaveAttribute("data-reading", "fresh");
    await expect(c).toContainText("40 cm");
    await expect(c).toContainText("0 of 10 lifts open");
    await expect(c).toContainText("0 of 133 trails open");
    await expect(page.getByTestId("silverstar-terrain")).toContainText(
      "55 blue",
    );
    // One opening day on the page: the live reading's, in words, and the
    // published season card agrees with it (M1225).
    await expect(c).toContainText("Alpine opening Fri, Dec 4 (tentative)");
    await expect(page.getByTestId("opening-day")).toHaveText(
      "Opening day Fri, Dec 4",
    );
    await expect(page.getByTestId("opening-moved")).toHaveCount(0);
    // The hero says the snow in one line, from the same reading (M1891). The
    // village's venues now come from the village guide's Atlas stops, not the
    // mountain route, so they are proven in silverstar-front.spec.ts.
    const line = page.getByTestId("snow-line");
    await expect(line).toHaveAttribute("data-reading", "fresh");
    await expect(line).toContainText("40 cm");
    await expect(line).toContainText("0/10");
    await expect(page.getByRole("link", { name: /Pow Cam/ })).toHaveAttribute(
      "href",
      /skisilverstar\.com/,
    );
    // No horizontal scroll on a phone.
    await phoneFits(page);
  });
}
