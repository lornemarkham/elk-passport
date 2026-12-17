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
      // Identity first: the name is the headline, the strapline says where.
      await expect(
        page.getByRole("heading", { level: 1, name: "SilverStar" }),
      ).toBeVisible();
      await expect(page.getByTestId("mountain-welcome")).toContainText(
        "Which day?",
      );

      // Choosing the date is one tap.
      await page.getByTestId("date-saturday").click();
      await expect(page).toHaveURL(/date=2026-12-05/);
      await expect(
        page.getByRole("heading", { name: "Saturday, Dec 5", level: 2 }),
      ).toBeVisible();

      // Skiing the morning: the resort's published hours, with the caveat.
      await expect(page.getByTestId("day-lift-hours")).toContainText(
        "9 a.m. to 4 p.m.",
      );
      await expect(page.getByTestId("day-mountain")).toBeVisible();
      await expect(page.getByTestId("your-day")).toContainText("Tentative");

      // Early coffee, a late lunch, Long John's — each a real Atlas place.
      await expect(
        page.getByTestId("step-coffee").locator("li"),
      ).not.toHaveCount(0);
      await expect(
        page.getByTestId("step-lunch").locator("li"),
      ).not.toHaveCount(0);
      await expect(page.getByTestId("step-meet")).toContainText("Long John");
      // Hours are never invented.
      await expect(page.getByTestId("step-coffee")).not.toContainText(
        /\d\s?(am|pm)/i,
      );
      // A Christmas tree outing is a step of the day, with the rules.
      await expect(page.getByTestId("step-tree")).toContainText("permit");

      // Dated things on the day.
      await expect(page.getByTestId("day-events")).toContainText("Light Up");

      // Stay Friday, or drive up: set side by side, booking link, no price.
      await page.getByTestId("nav-stay").click();
      const decision = page.getByTestId("stay-decision");
      await expect(decision).toBeVisible();
      await expect(decision).toContainText("Friday night");
      await expect(decision).toContainText("Saturday morning");
      await expect(page.getByTestId("first-chair")).toContainText("9 a.m.");
      await expect(page.getByTestId("decision-book")).toHaveAttribute(
        "href",
        "https://thebulldog.com/",
      );
      await expect(decision).not.toContainText(/\$\d|per night/i);
      // Their own drive time gives the time to leave.
      await page.getByTestId("drive-input").fill("40");
      await expect(page.getByTestId("leave-time")).toHaveText(
        "Leave by 7:50 a.m.",
      );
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
      await expect(
        page
          .getByTestId("passes")
          .getByRole("link", { name: /Ikon Pass at SilverStar/ }),
      ).toHaveAttribute("href", /ikonpass\.com/);

      // Which lifts and runs: area by area, and honest about names.
      await page.getByTestId("nav-lifts").click();
      await expect(page.getByTestId("lift-areas")).toContainText("Comet");
      await expect(page.getByTestId("lifts-runs")).toContainText(/open/i);

      // A Christmas tree: no invented spot, the Province's rules and permit.
      await page.getByTestId("nav-nearby").click();
      const tree = page.getByTestId("tree");
      await expect(tree).toContainText("doesn't hold");
      await expect(tree).toContainText("free permit");
      await expect(tree.getByRole("link", { name: /permits/ })).toHaveAttribute(
        "href",
        /gov\.bc\.ca/,
      );
      await expect(page.getByTestId("beyond")).toContainText("Vernon");

      // Meeting friends, and browsing, are still there.
      await page.getByTestId("nav-apres").click();
      await expect(page.getByTestId("row-apres")).toContainText("Long John");
      await page.getByTestId("nav-events").click();
      await expect(page.getByTestId("row-on")).toBeVisible();

      // Still the Saturday they chose.
      await expect(page).toHaveURL(/date=2026-12-05/);
      await fits(page);
    });

    test(`their picks become one day, kept and sent (${label})`, async ({
      page,
    }) => {
      await page.goto("/snow/silverstar?date=2026-12-05");
      await expect(page.getByTestId("step-coffee")).toBeVisible({
        timeout: 30_000,
      });
      const coffee = page.getByTestId("step-coffee").locator("li").first();
      const lunch = page.getByTestId("step-lunch").locator("li").first();
      const coffeeName = (await coffee.locator("a").first().innerText()).trim();
      const lunchName = (await lunch.locator("a").first().innerText()).trim();
      await coffee.getByRole("button", { name: /My day/ }).click();
      await lunch.getByRole("button", { name: /My day/ }).click();
      // The day is always in reach, and can be sent on.
      await expect(page.getByTestId("dock-count")).toContainText("2 stops");
      await expect(page.getByTestId("day-dock")).toContainText(coffeeName);
      await expect(page.getByTestId("dock-send")).toBeVisible();
      await page.getByTestId("dock-open").click();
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
        await expect(page.getByTestId("date-today")).toHaveAttribute(
          "aria-current",
          "date",
        );
      }
    });
  });
}
