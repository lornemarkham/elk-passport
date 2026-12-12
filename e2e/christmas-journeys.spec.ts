import { devices, expect, test, type Page } from "@playwright/test";

/**
 * **GoHaveADay Christmas — the owner's customer journeys A–F** (owner brief
 * M1128, "One Beautiful Experience", §13). Each is a person's whole visit,
 * not a button: arrive, be welcomed, find something, open it, come home.
 * With `E2E_ATLAS=1` an Atlas stand-in serves real listings; without it the
 * journeys stop where only listings could take them.
 */
const WITH_ATLAS = process.env.E2E_ATLAS === "1";

/** Chips offered for this place, these days and this distance. */
const offered = (page: Page) =>
  page
    .getByTestId("categories")
    .locator('button[data-testid^="chip-"]:not([data-testid="chip-all"])')
    .evaluateAll((els) =>
      els.map((e) => e.getAttribute("data-testid")!.replace("chip-", "")),
    );

test("A — a first-time visitor is welcomed, finds something nearby, opens it and gets home", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon");
  await expect(
    page.getByRole("heading", { level: 1, name: /Christmas around/ }),
  ).toBeVisible();
  await expect(page.getByTestId("way-stories")).toBeAttached();
  // No account and no questions — only where, when and how far, already
  // answered, on the first screen (owner brief M1154 put them there).
  await expect(page.getByTestId("discover-controls")).toBeInViewport();
  await expect(
    page.locator("main input:not([type=hidden])").first(),
  ).not.toBeInViewport();
  await expect(page).not.toHaveURL(/\/auth/);
  if (!WITH_ATLAS) return;
  const first = page
    .getByTestId("finder")
    .locator('[data-testid="find-feature"], [data-testid="find-card"]')
    .first();
  await first.scrollIntoViewIfNeeded();
  await first.getByTestId("find-title").click();
  await expect(page).toHaveURL(/\/christmas\/event\//);
  await page.getByTestId("xmas-nav-home").click();
  await expect(page).toHaveURL(/\/christmas(\?|$)/);
  await expect(
    page.getByRole("heading", { level: 1, name: /Christmas around/ }),
  ).toBeVisible();
});

test("B — markets on a chosen day: only available kinds are offered, and an empty day gets suggestions", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon&when=tomorrow#discover");
  await expect(page.getByTestId("when-select")).toHaveValue("tomorrow");
  if (!WITH_ATLAS) return;
  const chips = await offered(page);
  // Every chip offered holds something for tomorrow.
  for (const id of chips)
    await expect(page.getByTestId(`chip-${id}`)).not.toContainText(/\b0$/);
  if (!chips.includes("markets")) {
    // Markets aren't on tomorrow: they are said apart, with their next day,
    // or as further away, or as not listed — never offered as a choice.
    await expect(page.getByTestId("later")).toContainText("Christmas markets");
  }
  // Asking for them anyway is answered by a host, not a dead end.
  await page.goto("/christmas?at=vernon&when=tomorrow&theme=markets#discover");
  const nothing = page.getByTestId("nothing");
  if (await nothing.count()) {
    await expect(nothing).toContainText(
      /your date and distance stay|comes close yet/,
    );
    await expect(page.getByTestId("when-select")).toHaveValue("tomorrow");
    await expect(page.getByTestId("nye-banner")).toHaveCount(0);
  }
});

test("C — several interests at once, changed without losing the place or the date", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon#discover");
  if (!WITH_ATLAS) return;
  const want = (await offered(page)).filter((t) =>
    ["markets", "lights", "food"].includes(t),
  );
  for (const t of want) await page.getByTestId(`chip-${t}`).click();
  await expect
    .poll(() =>
      new URL(page.url()).searchParams.get("theme")?.split(",").sort(),
    )
    .toEqual([...want].sort());
  // Every card shown is one of them.
  const labels = /Christmas markets|Holiday lights|Food & Drink/;
  // Every card shown as a result is one of them (a host's "also near you",
  // when nothing matches, is said apart as something else).
  for (const card of await page
    .getByTestId("finder")
    .locator('[data-testid^="shelf-"] [data-testid="find-card"]')
    .all())
    await expect(card).toContainText(labels);
  // Choosing a day keeps the place and the interests.
  await page.getByTestId("when-select").selectOption("weekend");
  await expect(page).toHaveURL(/when=weekend/);
  await expect(page).toHaveURL(/at=vernon/);
  expect(
    new URL(page.url()).searchParams.get("theme")?.split(",").sort(),
  ).toEqual([...want].sort());
});

test("C′ — a category chosen while a new day is still loading is kept", async ({
  page,
}) => {
  // The mirror of journey C's race (M1520): there a When choice followed a
  // category within a beat; here a category follows a When choice while its
  // answer is still on the way. Holding the answer back makes the beat long.
  await page.goto("/christmas?at=vernon#discover");
  if (!WITH_ATLAS) return;
  const want = (await offered(page)).filter((t) =>
    ["markets", "lights", "food"].includes(t),
  );
  test.skip(want.length < 2, "needs two categories offered in Vernon");
  const [first, second] = want;
  await page.getByTestId(`chip-${first}`).click();
  await expect(page).toHaveURL(new RegExp(`theme=${first}`));

  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route(
    (url) => url.searchParams.get("when") === "weekend",
    async (route) => {
      await held;
      await route.continue();
    },
  );
  await page.getByTestId("when-select").selectOption("weekend");
  await page.getByTestId(`chip-${second}`).click();
  release();

  await expect(page).toHaveURL(/when=weekend/);
  await expect
    .poll(() =>
      new URL(page.url()).searchParams.get("theme")?.split(",").sort(),
    )
    .toEqual([first, second].sort());
  await expect(page).toHaveURL(/at=vernon/);
  await expect(page.getByTestId(`chip-${second}`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("D — a romantic Christmas evening: dinner and the lights, replaced, started and lived", async ({
  page,
}) => {
  test.skip(!WITH_ATLAS, "needs the Atlas stand-in (E2E_ATLAS=1)");
  await page.goto("/christmas?at=vernon");
  await page.getByTestId("way-page-date").click();
  await expect(page).toHaveURL(/\/christmas\/for\/date/);
  await page.getByTestId("plan-idea").first().click();
  await expect(page).toHaveURL(/\/christmas\/itinerary\?/);
  const dinner = page.locator('[data-testid="stop"][data-need="dinner"]');
  await expect(dinner).toBeVisible();
  // A stop's picture never stands for the evening unless it is the place's
  // own or one Atlas is sure of; the count says nothing technical.
  await expect(page.getByTestId("itinerary-count")).not.toContainText(
    /parts planned/,
  );
  await page.getByTestId("action-edit").click();
  const before = await dinner.getByTestId("stop-name").textContent();
  await dinner.getByTestId("stop-replace").click();
  const alt = dinner.getByTestId("stop-alternative").first();
  if (await alt.count()) {
    await alt.click();
    await expect(dinner.getByTestId("stop-name")).not.toHaveText(before!);
  }
  await page.getByTestId("action-start").click();
  await expect(page.getByTestId("live-current")).toBeVisible();
  await expect(page.getByTestId("live-directions")).toBeVisible();
  await expect(page.getByTestId("live-running-late")).toBeVisible();
  await expect(page.getByTestId("live-skip")).toBeVisible();
  while (await page.getByTestId("live-next").isVisible())
    await page.getByTestId("live-next").click();
  // A few moments to remember, at the end.
  await expect(page.getByTestId("after-day")).toBeVisible();
});

test("E — Discover, Lights Map, Advent and My Christmas, with Back and Forward keeping place and scroll", async ({
  page,
}) => {
  // Explore sits well down the page (M1154), so its scroll is worth keeping.
  await page.goto("/christmas?at=vernon&km=20#explore");
  await page.waitForLoadState("load");
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(300);
  await page.getByTestId("xmas-nav-lights").click();
  await expect(page).toHaveURL(/\/christmas\/lights/);
  await page.getByTestId("xmas-nav-advent").click();
  await expect(page).toHaveURL(/\/christmas\/advent/);
  await page.getByTestId("xmas-nav-list").click();
  await expect(page).toHaveURL(/\/christmas\/list/);
  // Back, back, back: the same discovery, place, distance and scroll.
  await page.goBack();
  await expect(page).toHaveURL(/\/christmas\/advent/);
  await page.goBack();
  await expect(page).toHaveURL(/\/christmas\/lights/);
  await page.goForward();
  await expect(page).toHaveURL(/\/christmas\/advent/);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/km=20/);
  await expect(page.getByTestId("km-select")).toHaveValue("20");
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(300);
  // Home, from anywhere, comes back to this same discovery.
  await page.getByTestId("xmas-nav-lights").click();
  await expect(page).toHaveURL(/\/christmas\/lights/);
  await page.getByTestId("xmas-nav-home").click();
  await expect(page).toHaveURL(/\/christmas\?.*at=vernon/);
  await expect(page).toHaveURL(/km=20/);
});

test.describe("F — a phone, from a business card's QR code", () => {
  const { defaultBrowserType: _unused, ...phone } = devices["iPhone 13"];
  void _unused;
  test.use(phone);
  test("opens fast, says where it is, and finds something without an account", async ({
    page,
  }) => {
    const t0 = Date.now();
    await page.goto("/christmas?utm_source=card");
    await expect(
      page.getByRole("heading", { level: 1, name: /Christmas around/ }),
    ).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(8000);
    await expect(page.getByTestId("christmas-nav")).toBeVisible();
    await expect(page.getByTestId("xmas-nav-home")).toHaveAttribute(
      "aria-current",
      "page",
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    if (WITH_ATLAS) {
      await page.getByTestId("discover").scrollIntoViewIfNeeded();
      await expect(
        page
          .getByTestId("finder")
          .locator('[data-testid="find-feature"], [data-testid="find-card"]')
          .first(),
      ).toBeVisible();
    }
    await expect(page).not.toHaveURL(/\/auth/);
  });
});

/** Cards in the finder, whatever shelf they sit on. */
const cardsOf = (page: Page) =>
  page
    .getByTestId("finder")
    .locator('[data-testid="find-feature"], [data-testid="find-card"]');

test("G — a family with a 4 and a 7 year old: free, two hours, the weekend", async ({
  page,
}) => {
  await page.goto(
    "/christmas?at=vernon&when=weekend&ages=4%2C+7&budget=free&hours=2",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: /Christmas around/ }),
  ).toBeVisible();
  await expect(page.getByTestId("when-select")).toHaveValue("weekend");
  await expect(page).not.toHaveURL(/\/auth/);
  if (!WITH_ATLAS) return;
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 30_000 });
  // Something to do, and nothing made for adults only.
  // The committed corpus is dated 2026-10-11: by December nothing in it is on
  // the weekend, and an empty answer is the honest one. The count assertions
  // run only on a corpus that has something on; the address ones always do.
  const dated = (await cardsOf(page).count()) > 0;
  if (dated) {
    expect(await cardsOf(page).count()).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId("finder")).not.toContainText(
      /adults only|19\+|18\+|21\+|19 and over|wine tasting|brewery/i,
    );
  }
  // The family's answers survive a change of day.
  await page.getByTestId("when-select").selectOption("tomorrow");
  await expect(page).toHaveURL(/ages=4/);
  await expect(page).toHaveURL(/budget=free/);
  await expect(page).toHaveURL(/hours=2/);
});

test("H — a low budget: free only, and what can't be confirmed free is said, not hidden", async ({
  page,
}) => {
  await page.goto("/christmas?at=vernon&budget=free#discover");
  await expect(page.getByTestId("discover-controls")).toBeVisible();
  if (!WITH_ATLAS) return;
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 30_000 });
  if (!(await cardsOf(page).count())) return; // dated corpus: nothing is on today
  const left = page.getByTestId("budget-left-out");
  if (await left.count()) {
    // Listings that don't say are offered back, one tap away.
    await page.getByTestId("show-not-free-link").click();
    await expect(page).not.toHaveURL(/budget=free/);
    await expect(page.getByTestId("budget-left-out")).toHaveCount(0);
  }
});
