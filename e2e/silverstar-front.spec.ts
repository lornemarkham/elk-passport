import { expect, test, type Page } from "@playwright/test";

/**
 * **SilverStar's front page: from discovery to action in a tap** (M1891).
 *
 * Same stand-in as `silverstar-village.spec.ts`: `node
 * scripts/silverstar/village-mock.mjs 3125`, the app with
 * `ATLAS_API_URL=http://127.0.0.1:3125 SILVERSTAR_TODAY=2026-12-01`, and
 * `E2E_VILLAGE=1`. The page's moment follows the real clock unless
 * `SILVERSTAR_NOW=HH:MM` is set on the server, so these journeys hold at any
 * hour; the moment test reads which moment the server chose.
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");

const fits = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
  ).toBe(false);

const open = async (page: Page) => {
  await page.goto("/snow/silverstar");
  await expect(page.getByTestId("crew-doors")).toBeVisible({ timeout: 30_000 });
};

const HEAD: Record<string, RegExp> = {
  "first-chair": /Wake the crew\./,
  "on-the-hill": /Go shred\./,
  "last-call": /Après o'clock\./,
  tonight: /Tonight on the mountain\./,
};

for (const [label, viewport] of [
  ["phone", { width: 390, height: 844 }],
  ["desktop", { width: 1440, height: 900 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport });

    test(`the mountain first, the moment next, and nothing off the edge (${label})`, async ({
      page,
    }) => {
      await open(page);
      await expect(
        page.getByRole("heading", { level: 1, name: /First chair/ }),
      ).toBeVisible();
      await expect(page.getByTestId("photo-credit").first()).toContainText(
        "CC BY",
      );
      const moment = await page.locator("main").getAttribute("data-moment");
      expect(Object.keys(HEAD)).toContain(moment);
      await expect(
        page.getByRole("heading", { name: HEAD[moment!] }),
      ).toBeVisible();
      // Every row is the village guide's own Atlas stops, each series once.
      await expect(page.getByTestId("row-weekend")).toBeVisible();
      const titles = await page
        .getByTestId("row-soon")
        .getByTestId("poster-card")
        .locator("a span.block.text-xl")
        .allInnerTexts();
      expect(new Set(titles).size).toBe(titles.length);
      await expect(page.getByTestId("feed-source")).toContainText("Atlas");
      await fits(page);
    });

    test(`a restaurant goes into the day and the guide opens on it (${label})`, async ({
      page,
    }) => {
      await open(page);
      const eat = page.getByTestId("row-eat");
      const card = eat.getByTestId("poster-card").first();
      const name = (
        await card.locator("a span.block.text-xl").innerText()
      ).trim();
      await card.getByTestId("front-add-to-day").click();
      await expect(card.getByTestId("in-my-day")).toBeVisible();
      await card.getByTestId("in-my-day").click();
      await expect(page).toHaveURL(/\/snow\/silverstar\/explore\?plan=/);
      await expect(page.locator("[data-ready=true]").first()).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByTestId("my-day")).toContainText(name);
    });

    test(`the crew's doors open the shared experiences (${label})`, async ({
      page,
    }) => {
      await open(page);
      const doors = page.getByTestId("crew-doors");
      // Invite the crew: Snow Day, already at SilverStar.
      // With nothing chosen yet it is the plain door (see the seeded test).
      await expect(
        doors
          .getByTestId("door-snow-day")
          .getByRole("link", { name: /Start a crew day/ }),
      ).toHaveAttribute("href", "/snow/new?mountain=silverstar");
      // Today's challenge carries its safety line and never rewards speed.
      const challenge = doors.getByTestId("door-challenge");
      await expect(challenge).toContainText("Today's challenge");
      await expect(challenge).not.toContainText(/fastest|race|speed run/i);
      await expect(doors.getByTestId("weekly-challenge")).toContainText(
        "This week",
      );
      await expect(
        doors
          .getByTestId("door-date-night")
          .getByRole("link", { name: /Plan a date night/ }),
      ).toHaveAttribute("href", "/datenight");
      await expect(
        doors
          .getByTestId("door-game")
          .getByRole("link", { name: /Find the game/ }),
      ).toHaveAttribute("href", "/hockey");
      // Sesh Wars: this database has no Sesh Wars tables, so the door opens
      // the SilverStar demo and the real one is the second link (M1898: the
      // two swap by themselves once the tables are applied).
      await expect(doors.getByTestId("door-sesh-other")).toHaveAttribute(
        "href",
        "/snow/sesh-wars",
      );
      await doors
        .getByTestId("door-sesh")
        .getByRole("link", { name: /Play the SilverStar demo/ })
        .click();
      await expect(page).toHaveURL(/\/snow\/sesh-wars\/demo\/m\/silverstar/);
    });

    test(`a chosen card goes with the crew: the snow day starts with it on the list (${label})`, async ({
      page,
    }) => {
      // Signed out, the cards ask the boards nothing on load (M1898).
      const boards: string[] = [];
      page.on("request", (r) => {
        if (new URL(r.url()).pathname.startsWith("/api/boards"))
          boards.push(r.url());
      });
      await open(page);
      const door = page.getByTestId("door-snow-day");
      const card = page
        .getByTestId("row-eat")
        .getByTestId("poster-card")
        .first();
      const name = (
        await card.locator("a span.block.text-xl").innerText()
      ).trim();
      await card.getByTestId("front-add-to-day").click();
      // The door picks it up at once, without a reload.
      await expect(door.getByTestId("crew-day-seeded")).toBeVisible();
      const start = door.getByRole("link", {
        name: /Start a crew day with your pick/,
      });
      await expect(start).toHaveAttribute(
        "href",
        /^\/snow\/new\?mountain=silverstar&with=[\w-]+$/,
      );
      expect(boards).toEqual([]);
      await start.click();
      // The start page looks the pick up in the village's own Atlas stops.
      await expect(page.getByTestId("new-day-seeds")).toContainText(name, {
        timeout: 30_000,
      });
      await page.getByLabel("Your name").fill("Ana");
      await page.getByRole("button", { name: "Create the day" }).click();
      await expect(page.getByTestId("day-title")).toHaveText("SilverStar day");
      // On the day's dashboard under its own decision (lunch or après), as
      // an option the crew can still vote on: leading, never locked in.
      const picked = page
        .locator('[data-testid="card-meals"], [data-testid="card-apres"]')
        .filter({ hasText: name });
      await expect(picked).toBeVisible();
      await expect(picked).not.toContainText("LOCKED IN");
    });

    test(`a Mountain Pulse question opens People's Pulse with the words in (${label})`, async ({
      page,
    }) => {
      await open(page);
      const q = page.getByTestId("pulse-questions").getByRole("link").first();
      const words = (await q.innerText()).trim();
      await q.click();
      await expect(page).toHaveURL(/\/labs\/pulse\/new\?q=/);
      await expect(page.getByTestId("pulse-create-title")).toBeVisible();
      await expect(page.locator('textarea[name="question"]')).toHaveValue(
        words,
      );
    });

    test(`a hidden gem opens its own page, and the sentence box asks Discovery at SilverStar (${label})`, async ({
      page,
    }) => {
      await open(page);
      const gem = page.getByTestId("row-gems").getByTestId("poster-details");
      await expect(gem.first()).toHaveAttribute("href", /^\/passport\//);
      await page
        .getByLabel(/Tell Go Have a Day what you want/)
        .fill("tubing with the kids then pizza");
      await page.getByRole("button", { name: "Find it" }).click();
      await expect(page).toHaveURL(/\/discovery\?at=silverstar&ask=tubing/);
    });
  });
}
