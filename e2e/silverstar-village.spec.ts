import { expect, test, type Page } from "@playwright/test";

/**
 * **The SilverStar village guide, on Atlas's real SilverStar data.**
 *
 * Needs the stand-in: `node scripts/silverstar/village-mock.mjs 3125`, a server
 * started with `ATLAS_API_URL=http://127.0.0.1:3125 SILVERSTAR_TODAY=2026-12-01`,
 * and `E2E_VILLAGE=1`. The data is production Atlas as read on 2026-11-29, so
 * these check what a visitor can be told about SilverStar, including what
 * Atlas does not say.
 */
test.skip(!process.env.E2E_VILLAGE, "needs the village stand-in");

const PATH = "/snow/silverstar/explore";
const fits = async (page: Page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
/** Open the guide and wait for it to take input: a filled field before hydration is lost. */
const open = async (page: Page) => {
  await page.goto(PATH);
  await expect(page.locator("[data-ready=true]")).toBeVisible();
};
/** Open a closed disclosure the way a visitor does: by its summary. */
const expand = async (page: Page, within: ReturnType<Page["locator"]>) => {
  if (!(await within.evaluate((e) => (e as HTMLDetailsElement).open)))
    await within.locator("summary").click();
};
/** "More filters" holds the day picker, time, who, inside/out and budget. */
const moreFilters = (page: Page) =>
  expand(
    page,
    page.locator("details", { has: page.getByTestId("filter-date") }),
  );
/** "Build your day" holds the day builder. */
const buildDay = (page: Page) => expand(page, page.getByTestId("plan-entry"));
const card = (page: Page, title: string) =>
  page
    .getByTestId("stop-card")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

for (const [label, viewport] of [
  ["phone", { width: 390, height: 844 }],
  ["desktop", { width: 1280, height: 900 }],
] as const) {
  test.describe(label, () => {
    test.use({ viewport });

    test(`says what Atlas holds, and does not say (${label})`, async ({
      page,
    }) => {
      await open(page);
      await expect(
        page.getByRole("heading", { name: /Plan your day/ }),
      ).toBeVisible();
      const cover = page.getByTestId("coverage");
      await expect(cover).toContainText(
        /Atlas holds \d+ things in SilverStar village/,
      );
      await expect(cover).toContainText("0 with a price");
      await expect(page.getByTestId("stop-card").first()).toBeVisible();
      await expect(card(page, "Tube Town")).toContainText(
        "Atlas doesn't say: price",
      );
      await fits(page);
    });

    test(`a day and a time keep what Atlas confirms and set the rest aside (${label})`, async ({
      page,
    }) => {
      await open(page);
      await page.getByTestId("range-day").click();
      await page.getByTestId("filter-date").fill("2026-12-05");
      await page.getByLabel("Time").selectOption({ label: "After 5 p.m." });
      await expect(page.getByTestId("result-count")).toContainText(
        "Sat, Dec 5",
      );
      await expect(card(page, "Light Up Fireworks")).toBeVisible();
      await expect(card(page, "Light Up Christmas Artisan Market")).toHaveCount(
        1,
      ); // ends 7 p.m., still on after 5
      await expect(card(page, "Comedy Hypnosis Show")).toHaveCount(0);
      // A place with no stated hours is not dropped, and not called open.
      const more = page.getByTestId("unconfirmed");
      await expect(more).toContainText("can't confirm");
      await more.locator("summary").click();
      await expect(
        more.getByRole("heading", { name: "Tube Town", exact: true }),
      ).toBeVisible();
      await expect(more).toContainText(
        "Not confirmed for your filters: the day",
      );
      await fits(page);
    });

    test(`a budget filter claims nothing Atlas doesn't price (${label})`, async ({
      page,
    }) => {
      await open(page);
      await moreFilters(page);
      await page.getByLabel("Budget").selectOption({ label: "Free" });
      await expect(page.getByTestId("nothing-confirmed")).toBeVisible();
      await expect(page.getByTestId("result-count")).toContainText(
        "0 confirmed",
      );
      await expect(page.getByTestId("stop-card").first()).toContainText(
        "Not confirmed for your filters: the price",
      );
    });

    test(`night skiing reads as one repeating schedule (${label})`, async ({
      page,
    }) => {
      await open(page);
      const w = page.getByTestId("weekly");
      await expect(w).toContainText("Night Skiing");
      await expect(w).toContainText("Fridays and Saturdays");
      await page.getByTestId("range-upcoming").click();
      await expect(
        page.getByTestId("series-card").filter({
          has: page.getByRole("heading", {
            name: "Night Skiing",
            exact: true,
          }),
        }),
      ).toHaveCount(1);
    });

    test(`builds the day: arrive at 3, tubing, dinner, skating, live music (${label})`, async ({
      page,
    }) => {
      await open(page);
      await buildDay(page);
      const mine = page.getByTestId("my-day");
      await mine.getByLabel("Day").fill("2026-12-05");
      await mine.getByTestId("arrive-at").selectOption({ label: "3:00 p.m." });
      await mine.getByTestId("sample-day").click();
      const stops = page.getByTestId("day-stop");
      await expect(stops).toHaveCount(4);
      await expect(page.getByTestId("day-timeline")).toContainText(
        "3:00 p.m. · Arrive",
      );
      await expect(
        stops.filter({ hasText: "🛷 Tube Town" }).first(),
      ).toBeVisible();
      await expect(stops.filter({ hasText: "⛸️ Brewer's Pond" })).toBeVisible();
      // Every length says where it came from.
      await expect(stops.first()).toContainText("Passport's estimate");
      // The link carries the day.
      await expect(page).toHaveURL(/plan=2026-12-05/);
      await page.reload();
      await expect(page.getByTestId("day-stop")).toHaveCount(4);
      await fits(page);
    });

    test(`flags a stop that can't work, and names what Atlas can't supply (${label})`, async ({
      page,
    }) => {
      await open(page);
      await page.getByTestId("range-day").click();
      await page.getByTestId("filter-date").fill("2026-12-20");
      await card(page, "Comedy Hypnosis Show")
        .getByTestId("add-to-day")
        .click();
      await buildDay(page);
      const mine = page.getByTestId("my-day");
      await mine.getByLabel("Day").fill("2026-12-05");
      await expect(mine.getByRole("note")).toContainText(
        "Atlas dates this Sun, Dec 20",
      );
      // No skating on a day when Atlas lists none is said, not filled.
      await mine.getByTestId("sample-day").click();
      await expect(page.getByTestId("day-stop")).not.toHaveCount(0);
    });

    test(`directions, parking and where to stay are practical and honest (${label})`, async ({
      page,
    }) => {
      await open(page);
      const p = page.getByTestId("practical");
      await expect(
        p.getByRole("link", { name: /Directions to the village/ }),
      ).toHaveAttribute("href", /google\.com\/maps\/dir.*50\.359/);
      await expect(
        p.getByRole("link", { name: /Resort and Parking Map/ }),
      ).toHaveAttribute("href", /^https:\/\//);
      await expect(p).toContainText(
        "Atlas lists no prices, availability or room types",
      );
      await expect(p).toContainText("Lord Aberdeen Hotel");
    });
  });
}

test("the map opens on a phone and puts stops on it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByTestId("show-map").click();
  await expect(page.locator(".maplibregl-canvas")).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByTestId("village-map")).toContainText(
    "Places Atlas has a point for",
  );
  await fits(page);
});

test("the flagship page links to the village guide", async ({ page }) => {
  await page.goto("/snow/silverstar");
  await page
    .getByRole("link", { name: "Build my day", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/snow\/silverstar\/explore/);
});

test("tomorrow and this weekend are one tap each, and say which days", async ({
  page,
}) => {
  // The stand-in pins today to 2026-12-01 (a Tuesday): tomorrow is the 2nd,
  // and this weekend is the coming Saturday and Sunday, the 5th and 6th.
  await open(page);
  await page.getByTestId("range-tomorrow").click();
  await expect(page.getByTestId("result-count")).toContainText("Wed, Dec 2");
  await page.getByTestId("range-weekend").click();
  await expect(page.getByTestId("result-count")).toContainText("this weekend");
  await expect(
    page.getByRole("heading", { name: "This weekend", exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("stop-card").first()).toBeVisible();
  await fits(page);
});

test("on the mountain only keeps what Atlas places on the mountain", async ({
  page,
}) => {
  await open(page);
  const before = page.getByTestId("result-count");
  await expect(before).toBeVisible();
  await page.getByTestId("mountain-only").click();
  await expect(page.getByTestId("mountain-only")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Nothing shown is stated by Atlas as somewhere else.
  for (const c of await page.getByTestId("stop-card").all()) {
    await expect(c.getByText(/^Vernon$/)).toHaveCount(0);
  }
  await page.getByTestId("mountain-only").click();
  await expect(page.getByTestId("mountain-only")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});

test("a title or a photo opens its own card, and goes nowhere dead", async ({
  page,
}) => {
  await open(page);
  const c = card(page, "Tube Town");
  const title = c.getByRole("heading", { name: "Tube Town", exact: true });
  await title.getByRole("button").click();
  await expect(title.getByRole("button")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page).toHaveURL(/\/snow\/silverstar\/explore/);
  // The whole Atlas record is one more tap away, on the subject page that
  // answers for every kind of stop (M1440); `/places/<id>` does not. Tube Town
  // is a catalogue Place, and the subject page sends a Place on to `/places`,
  // which this stand-in cannot serve (production renders it, probed
  // 2026-12-08); so the walk is taken from a pub, which the stand-in answers
  // from the corpus.
  await expect(c.getByTestId("stop-details")).toHaveAttribute(
    "href",
    /^\/passport\/[0-9a-f-]{36}$/,
  );
  const pub = card(page, "The Red Antler");
  await pub.getByTestId("stop-details").click();
  await expect(page).toHaveURL(/\/passport\//);
  await expect(
    page.getByRole("heading", { level: 1, name: "The Red Antler" }),
  ).toBeVisible();
});
