import { expect, test, type Page } from "@playwright/test";

/**
 * **A couple's Saturday at SilverStar** (M1970): the whole customer journey,
 * on a phone and on a desktop. Stay Friday or drive up; an early coffee; their
 * passes; which lifts are open; the morning's skiing; a late lunch; friends at
 * Long John's; a Christmas tree — and the choices saved and sent on.
 *
 * Same stand-in as `silverstar-front.spec.ts` (`E2E_VILLAGE=1`,
 * `SILVERSTAR_TODAY=2026-12-01`, so Saturday is 2026-12-05).
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");

const fits = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
  ).toBe(false);

for (const [label, viewport] of [
  ["phone", { width: 390, height: 844 }],
  ["desktop", { width: 1440, height: 900 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport });

    test(`a couple plans their Saturday (${label})`, async ({ page }) => {
      await page.goto("/snow/silverstar");
      await expect(page.getByTestId("your-day")).toBeVisible({
        timeout: 30_000,
      });
      // Identity first.
      await expect(page.getByTestId("mountain-character")).toContainText(
        "painted",
      );

      // Choosing the date is one tap.
      await page.getByTestId("date-saturday").click();
      await expect(page).toHaveURL(/date=2026-12-05/);
      await expect(
        page.getByRole("heading", { name: "Sat, Dec 5", level: 2 }),
      ).toBeVisible();

      // Skiing the morning: the resort's published hours, with the caveat.
      const mountain = page.getByTestId("day-mountain");
      await expect(page.getByTestId("day-lift-hours")).toContainText(
        "9 a.m. to 4 p.m.",
      );
      await expect(mountain).toContainText("Tentative");

      // Early coffee, a late lunch, Long John's — each a real Atlas place.
      await expect(
        page.getByTestId("slot-coffee").locator("li"),
      ).not.toHaveCount(0);
      await expect(
        page.getByTestId("slot-lunch").locator("li"),
      ).not.toHaveCount(0);
      await expect(page.getByTestId("slot-meet")).toContainText("Long John");
      // Hours are never invented.
      await expect(page.getByTestId("day-slots")).not.toContainText(
        /\d\s?(am|pm)/i,
      );

      // Dated things on the day.
      await expect(page.getByTestId("day-events")).toContainText("Light Up");

      // Stay Friday, or drive up: booking links, no price, no vacancy.
      const stay = page.getByTestId("stay");
      await expect(stay.locator('[data-testid="stay-card"]')).not.toHaveCount(
        0,
      );
      await expect(stay).toContainText("The Bulldog Hotel");
      await expect(stay.getByTestId("book-link")).toHaveAttribute(
        "href",
        "https://thebulldog.com/",
      );
      await expect(stay.getByTestId("book-link")).not.toContainText(
        /\$|per night/i,
      );
      await expect(stay).toContainText("shows neither");
      await expect(page.getByTestId("road")).toContainText("DriveBC");

      // Passes.
      await expect(
        page
          .getByTestId("passes")
          .getByRole("link", { name: /Ikon Pass at SilverStar/ }),
      ).toHaveAttribute("href", /ikonpass\.com/);

      // Which lifts and runs: area by area, and honest about names.
      await expect(page.getByTestId("lift-areas")).toContainText("Comet");
      await expect(page.getByTestId("lifts-runs")).toContainText(/open/i);

      // A Christmas tree: no invented spot, the official permit page.
      const tree = page.getByTestId("tree");
      await expect(tree).toContainText("doesn't hold");
      await expect(tree.getByRole("link", { name: /permits/ })).toHaveAttribute(
        "href",
        /gov\.bc\.ca/,
      );

      // Beyond the boundary.
      await expect(page.getByTestId("beyond")).toContainText("Vernon");

      // Browsing is still there with nothing chosen.
      await expect(page.getByTestId("row-on")).toBeVisible();
      await expect(page.getByTestId("row-eat")).toBeVisible();

      await fits(page);
    });

    test(`their picks become one day, kept and sent (${label})`, async ({
      page,
    }) => {
      await page.goto("/snow/silverstar?date=2026-12-05");
      await expect(page.getByTestId("slot-coffee")).toBeVisible({
        timeout: 30_000,
      });
      const coffee = page.getByTestId("slot-coffee").locator("li").first();
      const lunch = page.getByTestId("slot-lunch").locator("li").first();
      const coffeeName = (await coffee.locator("a").first().innerText()).trim();
      const lunchName = (await lunch.locator("a").first().innerText()).trim();
      await coffee.getByRole("button", { name: /My day/ }).click();
      await lunch.getByRole("button", { name: /My day/ }).click();
      // Their phone's own share sheet / copied link carries the page and date.
      await expect(page.getByTestId("open-my-day")).toBeVisible();
      await page.getByTestId("open-my-day").click();
      await expect(page).toHaveURL(/explore/);
      const body = page.locator("body");
      await expect(body).toContainText(coffeeName, { timeout: 30_000 });
      await expect(body).toContainText(lunchName);
    });

    test(`a date that is not allowed shows today, not an error (${label})`, async ({
      page,
    }) => {
      for (const d of ["nonsense", "2020-01-01", "2031-01-01"]) {
        const r = await page.goto(`/snow/silverstar?date=${d}`);
        expect(r?.status()).toBe(200);
        await expect(page.getByTestId("your-day")).toBeVisible({
          timeout: 30_000,
        });
        await expect(page.getByTestId("your-day")).toContainText("Today");
      }
    });
  });
}
