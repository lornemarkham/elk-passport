import { expect, test, type Page } from "@playwright/test";

/**
 * **SilverStar's front page: from discovery to action in a tap** (M1891),
 * on the shared mountain template since M1965 (Operation First Chair), with
 * Big White as the second configuration.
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

/**
 * One panel shows at a time (M1975): open the category a test is about. Every
 * panel is in the page; the address names the one on show.
 */
const open = async (page: Page, view = "plan") => {
  await page.goto(`/snow/silverstar?view=${view}`);
  await expect(page.getByTestId("nav-plan")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("[data-panel~=" + view + "]").first()).toBeVisible({
    timeout: 30_000,
  });
};

/** The moment's kicker over "SilverStar today" (the clock, never the lifts). */
const HEAD: Record<string, RegExp> = {
  "first-chair": /First chair/,
  "on-the-hill": /Everything in between/,
  "last-call": /Last call/,
  tonight: /After dark/,
};

for (const [label, viewport] of [
  ["phone", { width: 390, height: 844 }],
  ["desktop", { width: 1440, height: 900 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport });

    // M1976: on live data most venues have no picture of their own, so the
    // village panels open on the mountain itself — credited, dated, in frame.
    test(`the village panels open on a credited photograph of the mountain (${label})`, async ({
      page,
    }) => {
      for (const view of ["coffee", "lunch", "apres"]) {
        await open(page, view);
        const band = page
          .locator(`[data-panel~=${view}]`)
          .getByTestId("panel-photo");
        await expect(band).toBeVisible();
        await expect
          .poll(() =>
            band
              .locator("img")
              .evaluate((i: HTMLImageElement) => i.naturalWidth),
          )
          .toBeGreaterThan(0);
        await expect(band.getByRole("link")).toContainText(/Photo: .+ · CC BY/);
        await fits(page);
      }
      // Data and decisions lead their own panels: no photograph stands in for
      // today's snow, or pushes the stay-or-drive choice down the page.
      for (const view of ["lifts", "snow", "stay"])
        await expect(
          page.locator(`[data-panel~=${view}]`).getByTestId("panel-photo"),
        ).toHaveCount(0);
    });

    test(`the mountain first, the moment next, and nothing off the edge (${label})`, async ({
      page,
    }) => {
      await open(page, "snow");
      await expect(
        page.getByRole("heading", { level: 1, name: /SilverStar/ }),
      ).toBeVisible();
      await expect(page.getByTestId("photo-credit").first()).toContainText(
        "CC BY",
      );
      const moment = await page.locator("main").getAttribute("data-moment");
      expect(Object.keys(HEAD)).toContain(moment);
      await expect(page.getByTestId("moment")).toHaveText(HEAD[moment!]!);
      await expect(
        page.getByRole("heading", { name: "SilverStar today" }),
      ).toBeVisible();
      // One navigation, the same on every mountain.
      const nav = page.getByTestId("mountain-nav");
      for (const item of [
        "My day",
        "Conditions",
        "Lifts & runs",
        "Coffee",
        "Lunch",
        "Après & music",
        "Events",
        "Lessons & fun",
        "Stay",
        "Nearby",
        "Map",
        "Crew",
      ])
        await expect(nav.getByRole("link", { name: item })).toBeAttached();
      // Every row is the village guide's own Atlas stops, each series once.
      await nav.getByTestId("nav-events").click();
      const on = page.getByTestId("row-on");
      await expect(on).toBeVisible();
      await on.getByTestId("chip-upcoming").click();
      const titles = await on
        .getByTestId("poster-card")
        .locator("h3")
        .allInnerTexts();
      expect(titles.length).toBeGreaterThan(0);
      expect(new Set(titles).size).toBe(titles.length);
      await nav.getByTestId("nav-do").click();
      await expect(page.getByTestId("row-do")).toBeVisible();
      await nav.getByTestId("nav-crew").click();
      await expect(page.getByTestId("day-ideas")).toBeVisible();
      await expect(page.getByTestId("feed-source")).toContainText("Atlas");
      await fits(page);
    });

    test(`a restaurant goes into the day and the guide opens on it (${label})`, async ({
      page,
    }) => {
      await open(page, "lunch");
      const eat = page.getByTestId("row-eat");
      const card = eat.getByTestId("poster-card").first();
      const name = (await card.locator("h3").innerText()).trim();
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
      await open(page, "crew");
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
      await expect(page.getByTestId("door-sesh-other")).toHaveAttribute(
        "href",
        "/snow/sesh-wars",
      );
      await page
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
      await open(page, "lunch");
      const door = page.getByTestId("door-snow-day");
      const card = page
        .getByTestId("row-eat")
        .getByTestId("poster-card")
        .first();
      const name = (await card.locator("h3").innerText()).trim();
      await card.getByTestId("front-add-to-day").click();
      // The door picks it up at once, without a reload.
      await page.getByTestId("nav-crew").click();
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
      await open(page, "crew");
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
      await open(page, "nearby");
      const gem = page.getByTestId("row-gems").getByTestId("poster-details");
      await expect(gem.first()).toHaveAttribute("href", /^\/passport\//);
      // A sentence about a panel opens it; anything else is Discovery's, held
      // to the mountain.
      const ask = page.getByLabel(/Tell Go Have a Day what you want/);
      await ask.fill("coffee before first chair");
      await page.getByTestId("ask-go").click();
      await expect(page.getByTestId("row-coffee")).toBeVisible();
      await ask.fill("something weird and wonderful");
      await page.getByTestId("ask-go").click();
      await expect(page).toHaveURL(/\/discovery\?.*at=silverstar/);
      await expect(page).toHaveURL(/ask=something\+weird/);
    });
  });
}

/**
 * **Big White: the same template, a different configuration** (M1965). The
 * stand-in holds no Big White records, so the village sections say so; what
 * this proves is that nothing SilverStar leaks onto another mountain.
 */
test("Big White opens on the same template, with nothing of SilverStar's", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/snow/big-white?view=crew");
  await expect(
    page.getByRole("heading", { level: 1, name: /Big White/ }),
  ).toBeVisible();
  await expect(page.locator("[data-mountain=big-white]")).toBeVisible();
  await expect(page.getByTestId("mountain-nav")).toBeVisible();
  await expect(page.getByTestId("crew-doors")).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page
      .getByTestId("door-snow-day")
      .getByRole("link", { name: /Start a crew day/ }),
  ).toHaveAttribute("href", "/snow/new?mountain=big-white");
  await expect(
    page.getByTestId("door-sesh").getByRole("link", { name: /Big White demo/ }),
  ).toHaveAttribute("href", "/snow/sesh-wars/demo/m/big-white");
  await expect(page.getByTestId("open-my-day")).toHaveAttribute(
    "href",
    "/snow/new?mountain=big-white",
  );
  // No village guide on Big White: no "+ My day", no guide links.
  await expect(page.getByTestId("front-add-to-day")).toHaveCount(0);
  await expect(page.locator('a[href^="/snow/silverstar"]')).toHaveCount(0);
  await expect(page.getByTestId("not-affiliated")).toContainText(
    "not Big White's own site",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
  ).toBe(false);
});

test("Snow Day is the gateway: choose a mountain, plan a day, find Sesh Wars", async ({
  page,
}) => {
  await page.goto("/snow");
  const cards = page.getByTestId("mountain-cards");
  await expect(cards.getByTestId("mountain-silverstar")).toHaveAttribute(
    "href",
    "/snow/silverstar",
  );
  await expect(cards.getByTestId("mountain-big-white")).toHaveAttribute(
    "href",
    "/snow/big-white",
  );
  await expect(page.getByTestId("plan-crew")).toHaveAttribute(
    "href",
    "/snow/new",
  );
  await expect(page.getByTestId("snow-sesh")).toHaveAttribute(
    "href",
    "/snow/sesh-wars",
  );
  await cards.getByTestId("mountain-big-white").click();
  await expect(page).toHaveURL(/\/snow\/big-white$/);
});
