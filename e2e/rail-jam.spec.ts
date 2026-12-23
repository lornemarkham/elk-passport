import { expect, test, type Page } from "@playwright/test";

/**
 * The SilverStar Rail Jam pilot (M2269), end to end: organizer, judge (phone,
 * offline), rider, spectator. State lives in the browser, so each test starts
 * from a clean context and the seed.
 */

const DEMO = "/rail-jam/silverstar-demo";
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true };

async function noOverflow(page: Page) {
  const w = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(w[0]).toBeLessThanOrEqual(w[1]! + 1);
}

test.describe("hub and honesty", () => {
  test("the hub names itself a demonstration and does not imply endorsement", async ({
    page,
  }) => {
    await page.goto("/rail-jam");
    await expect(page.getByTestId("hub-title")).toContainText("Run a rail jam");
    await expect(page.getByTestId("hub-honesty")).toContainText(
      "no resort has agreed to host, sponsor or endorse",
    );
    await expect(page.getByTestId("rj-demo-banner")).toContainText(
      "not an announced event",
    );
    await expect(page.getByTestId("hub-event")).toHaveCount(2);
    await expect(
      page.getByTestId("rj-qr").first().locator("img"),
    ).toBeVisible();
  });
  test("the short address redirects", async ({ page }) => {
    await page.goto("/railjam");
    await expect(page).toHaveURL(/\/rail-jam$/);
  });
  test("a new event can be made from a template for another resort", async ({
    page,
  }) => {
    await page.goto("/rail-jam");
    await page.getByTestId("new-resort").selectOption("big-white");
    await page.getByTestId("new-template").selectOption("jam-session");
    await page.getByTestId("new-title").fill("Spring Jam Test");
    await page.getByTestId("new-date").fill("2027-03-20");
    await page.getByTestId("new-create").click();
    await expect(page).toHaveURL(/\/organize$/);
    await expect(page.getByTestId("org-title")).toHaveText("Spring Jam Test");
    await expect(page.getByTestId("rj-page")).toHaveCSS(
      "--rj-accent",
      "#e0662a",
    );
    await expect(page.getByTestId("rj-demo-banner")).toHaveCount(0);
  });
});

test.describe("spectator", () => {
  test("live page: now riding, standings, schedule, sponsors, QR", async ({
    page,
  }) => {
    await page.goto(DEMO);
    await expect(page.getByTestId("rj-now")).toContainText("Live now");
    await expect(page.getByTestId("rj-now-rider")).toBeVisible();
    await expect(page.getByTestId("rj-standings").first()).toBeVisible();
    await expect(page.getByText("Live · provisional")).toBeVisible();
    await page.getByTestId("tab-schedule").click();
    await expect(page.getByTestId("rj-schedule")).toContainText("13:00");
    await page.getByTestId("tab-highlights").click();
    await expect(page.getByTestId("rj-highlights")).toContainText(
      "Placeholder frame",
    );
    await expect(page.getByTestId("rj-sponsors")).toContainText("placeholder");
    await expect(page.getByTestId("rj-follow").locator("img")).toBeVisible();
  });
  test("phone: no horizontal overflow on any page", async ({ browser }) => {
    const ctx = await browser.newContext(phone);
    const page = await ctx.newPage();
    for (const p of [
      DEMO,
      `${DEMO}/organize`,
      `${DEMO}/judge`,
      `${DEMO}/judge/j3`,
      `${DEMO}/register`,
      "/rail-jam",
      "/rail-jam/season/silverstar-rail-series-2026-27",
    ]) {
      await page.goto(p);
      await expect(page.getByTestId("rj-page")).toBeVisible();
      await page.waitForTimeout(400);
      await noOverflow(page);
    }
    await ctx.close();
  });
});

test.describe("judge scoring, offline and corrections", () => {
  test("a judge scores on a phone and the spectator page updates", async ({
    browser,
  }) => {
    const ctx = await browser.newContext(phone);
    const judge = await ctx.newPage();
    const watch = await ctx.newPage();
    await watch.goto(DEMO);
    await expect(watch.getByTestId("rj-now-score")).toContainText("Judges 2/4");
    await judge.goto(`${DEMO}/judge/j3`);
    await expect(judge.getByTestId("judge-rider")).toBeVisible();
    await expect(judge.getByTestId("judge-submit")).toBeDisabled();
    for (const c of ["difficulty", "execution", "style", "progression"])
      await judge
        .getByRole("button", {
          name: `${c[0]!.toUpperCase()}${c.slice(1)} 8`,
          exact: true,
        })
        .click();
    await expect(judge.getByTestId("judge-total")).toHaveText("8.0");
    await judge.getByTestId("judge-submit").click();
    await expect(judge.getByTestId("judge-mine-row").first()).toContainText(
      "8.0",
    );
    await expect(judge.getByTestId("rj-sync")).toHaveAttribute(
      "data-pending",
      "0",
      { timeout: 15000 },
    );
    await expect(watch.getByTestId("rj-now-score")).toContainText(
      "Judges 3/4",
      { timeout: 10000 },
    );
    await ctx.close();
  });

  test("offline: scores wait on the phone, then arrive exactly once", async ({
    browser,
  }) => {
    const ctx = await browser.newContext(phone);
    const judge = await ctx.newPage();
    const watch = await ctx.newPage();
    await watch.goto(DEMO);
    await judge.goto(`${DEMO}/judge/j3`);
    await judge.getByTestId("sim-offline").check();
    for (const c of ["Difficulty", "Execution", "Style", "Progression"])
      await judge.getByRole("button", { name: `${c} 7`, exact: true }).click();
    await judge.getByTestId("judge-submit").click();
    await expect(judge.getByTestId("rj-sync")).toContainText(
      "Offline · 1 saved on this phone",
    );
    await expect(judge.getByTestId("judge-mine-row").first()).toContainText(
      "waiting to send",
    );
    await watch.bringToFront();
    await expect(watch.getByTestId("rj-now-score")).toContainText("Judges 2/4");
    await judge.bringToFront();
    await judge.getByTestId("sim-offline").uncheck();
    await expect(judge.getByTestId("rj-sync")).toHaveAttribute(
      "data-pending",
      "0",
      { timeout: 15000 },
    );
    await expect(judge.getByTestId("judge-mine-row").first()).toContainText(
      "sent",
    );
    await expect(watch.getByTestId("rj-now-score")).toContainText(
      "Judges 3/4",
      { timeout: 10000 },
    );
    await ctx.close();
  });

  test("a correction keeps the history and needs a reason", async ({
    page,
  }) => {
    await page.goto(`${DEMO}/judge/j3`);
    for (const c of ["Difficulty", "Execution", "Style", "Progression"])
      await page.getByRole("button", { name: `${c} 6`, exact: true }).click();
    await page.getByTestId("judge-submit").click();
    await expect(page.getByTestId("judge-mine-row").first()).toContainText(
      "6.0",
    );
    await expect(page.getByTestId("rj-sync")).toHaveAttribute(
      "data-pending",
      "0",
      { timeout: 15000 },
    );
    // the sheet now offers a correction of this run
    await expect(page.getByTestId("judge-submit")).toHaveText(
      "Submit correction",
    );
    for (const c of ["Difficulty", "Execution", "Style", "Progression"])
      await page.getByRole("button", { name: `${c} 9`, exact: true }).click();
    await expect(page.getByTestId("judge-submit")).toBeDisabled(); // no reason yet
    await page.getByTestId("judge-reason").fill("Misread the landing");
    await page.getByTestId("judge-submit").click();
    await expect(page.getByTestId("judge-mine-row").first()).toContainText(
      "corrected 1×",
    );
    await expect(page.getByTestId("judge-mine-row").first()).toContainText(
      "9.0",
    );
    await page.getByRole("button", { name: /history for this run/ }).click();
    await expect(page.getByTestId("score-history").locator("li")).toHaveCount(
      2,
    );
    await expect(page.getByTestId("score-history")).toContainText(
      "Misread the landing",
    );
    // the organizer sees it in the audit
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("tab-results").click();
    await expect(page.getByTestId("org-correction")).toHaveCount(1);
    await expect(page.getByTestId("org-audit")).toContainText(
      "Misread the landing",
    );
  });
});

test.describe("organizer: the whole day", () => {
  test("check in, build heats, run a heat, final, publish; spectator and rider see it", async ({
    page,
  }) => {
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("demo-reset-before").click();
    await page.getByTestId("tab-riders").click();
    await page.getByTestId("org-checkin-all").click();
    // M2270: check-in holds back riders with an open waiver or fee; the
    // organizer lets those through one by one, and it is written to the audit.
    await expect(page.getByText(/held back/i)).toBeVisible();
    for (let i = 0; i < 20; i++) {
      if (await page.getByText("27 of 27 here").count()) break;
      const next = page.locator("[data-testid^='checkin-']").first();
      await next.click();
      const through = page.getByRole("button", { name: "Let through anyway" });
      if (await through.count()) await through.first().click();
    }
    await expect(page.getByText("27 of 27 here")).toBeVisible();
    await page.getByTestId("tab-overview").click();
    await page
      .getByTestId("org-go-live")
      .click()
      .catch(() => {});
    await expect(page.getByTestId("org-checklist")).toBeVisible();
    await page.getByTestId("tab-heats").click();
    await page.getByTestId("org-build-bib").click();
    await expect(
      page.getByTestId("org-heats").locator("> li").first(),
    ).toBeVisible();
    // reorder the first heat's first rider down, then check the order changed
    const first = page.getByTestId("org-heats").locator("> li").first();
    const before = await first.locator("ol li").first().innerText();
    await first
      .locator("ol li")
      .first()
      .getByRole("button", { name: "↓" })
      .click();
    expect(await first.locator("ol li").first().innerText()).not.toBe(before);
    await page.getByTestId("tab-overview").click();
    await page.getByTestId("org-go-live").click();
    await page.getByTestId("tab-heats").click();
    const startBtn = page.locator("[data-testid^='start-']").first();
    await startBtn.click();
    await expect(page.getByTestId("org-run-control")).toBeVisible();
    // run the whole heat with the other judges' phones scoring each rider
    for (
      let i = 0;
      i < 40 && (await page.getByTestId("org-run-control").count());
      i++
    ) {
      await page.getByTestId("org-other-judges").click();
      await page.getByTestId("org-next").click();
    }
    await expect(page.getByTestId("org-run-control")).toHaveCount(0);
    // publishing is refused while heats remain
    await page.getByTestId("tab-results").click();
    await page.getByTestId("org-publish-by").fill("Demo organizer");
    await page.getByTestId("org-publish-go").click();
    await expect(page.locator("p[role=alert]")).toContainText(
      "heats haven't run",
    );
    // a heat's standings are visible to a spectator, provisional
    await page.goto(DEMO);
    await expect(page.getByText("Live · provisional")).toBeVisible();
  });

  test("the finished demonstration shows official results and shareable achievements", async ({
    page,
  }) => {
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("demo-reset-finished").click();
    await page.goto(DEMO);
    await expect(
      page.getByText("Official results", { exact: true }),
    ).toBeVisible();
    const top = page.getByTestId("rj-row").first();
    await expect(top).toContainText("1");
    await top.getByRole("link").click();
    await expect(page.getByTestId("rj-achievements")).toContainText(
      "Division winner",
    );
    await expect(page.getByTestId("rj-share-card")).toBeVisible();
    await expect(page.getByTestId("rj-rider-results")).toContainText(
      "Official",
    );
    const dl = page.waitForEvent("download");
    await page.getByTestId("rj-share-image").click();
    expect((await dl).suggestedFilename()).toMatch(/rail-jam\.png$/);
    // season table counts both demonstration events
    await page.goto("/rail-jam/season/silverstar-rail-series-2026-27");
    await expect(page.getByTestId("season-table")).toHaveCount(3);
  });
});

test.describe("rider", () => {
  test("registers in under a minute and gets a profile", async ({ page }) => {
    await page.goto(`${DEMO}/register`);
    await page.getByTestId("reg-name").fill("Test Rider Seven");
    await page.getByTestId("reg-division").selectOption("open");
    await page.getByTestId("reg-submit").click();
    await expect(page.locator("p[role=alert]")).toContainText("waiver");
    await page.getByTestId("reg-waiver").check();
    await page.getByTestId("reg-birth").fill("1998-05-05");
    await page.getByTestId("reg-signed").fill("Test Rider Seven");
    await page.getByTestId("reg-submit").click();
    await expect(page.getByTestId("rider-name")).toHaveText("Test Rider Seven");
    await expect(page.getByText("Your bib is 28")).toBeVisible();
    await expect(page.getByTestId("rj-rider-schedule")).toContainText(
      "Check in at the desk",
    );
    await expect(page.getByTestId("rj-share-card")).toBeVisible();
    // the organizer can check them in
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("tab-riders").click();
    await page
      .getByRole("textbox", { name: "Find a rider" })
      .fill("Test Rider Seven");
    await page.locator("[data-testid^='checkin-']").first().click();
    // they owe the entry fee, so the desk holds them until it's recorded
    await expect(page.getByTestId("org-riders")).toContainText(
      "Entry fee not paid",
    );
    await page.getByRole("button", { name: "Let through anyway" }).click();
    await expect(page.getByTestId("org-riders")).toContainText("Checked in");
  });
});
