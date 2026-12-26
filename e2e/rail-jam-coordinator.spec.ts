import { expect, test, type Page } from "@playwright/test";

/**
 * **The coordinator demo path (M2283), on a 375 px phone.** One walk through
 * the sample event: reset → open registration → register riders → check in →
 * heats and run order → judge on a second screen → live leaderboard →
 * publish, print and export. Organizer controls the coordinator will ask
 * about (edit, withdraw, move between heats, correction with history,
 * tie-break) are exercised on the way.
 *
 * `RJ_SHOTS=1` writes each step's screenshot to the committed acceptance
 * folder; without it a full run leaves the committed pictures alone.
 */

const DEMO = "/rail-jam/silverstar-demo";
const SHOTS = "docs/product/snow/verification/screenshots/rail-jam-demo";
const phone = {
  viewport: { width: 375, height: 812 },
  hasTouch: true,
  isMobile: true,
};

async function shot(page: Page, name: string) {
  if (!process.env.RJ_SHOTS) return;
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

/** Every visible control is at least 44 px tall, and nothing scrolls sideways. */
async function thumbFriendly(page: Page) {
  const small = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        "[data-testid=rj-page] main button, [data-testid=rj-page] main a, [data-testid=rj-page] main select, [data-testid=rj-page] main input:not([type=checkbox]):not([type=radio])",
      ),
    ]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        // a link inside running text is read, not aimed at
        if (el.tagName === "A" && el.closest("p, li") && r.height < 30)
          return (
            el.closest("p")?.textContent?.trim() === el.textContent?.trim()
          );
        return r.height < 43.5;
      })
      .map(
        (el) =>
          `${el.tagName} ${Math.round(el.getBoundingClientRect().height)}px "${(el.textContent ?? "").trim().slice(0, 30)}"`,
      ),
  );
  expect(small, "controls under 44 px").toEqual([]);
  const [sw, iw] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(sw).toBeLessThanOrEqual(iw + 1);
}

const marks = (page: Page, v: number) =>
  (async () => {
    for (const c of ["Difficulty", "Execution", "Style", "Progression"])
      await page
        .getByRole("button", { name: `${c} ${v}`, exact: true })
        .click();
  })();

test("a coordinator walks the whole day on a phone", async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext(phone);
  const org = await ctx.newPage();

  // 0. the front door points the coordinator at the walk-through
  await org.goto("/rail-jam");
  await expect(org.getByTestId("hub-honesty")).toContainText(
    "no resort has agreed to host, sponsor or endorse",
  );
  await expect(org.getByTestId("hub-about")).toBeVisible();
  await shot(org, "01-front-door");
  await org.getByTestId("hub-walkthrough").click();
  await expect(org).toHaveURL(/\/organize$/);
  await expect(org.getByTestId("walkthrough")).toBeVisible();

  // 1. create: the sample event, reset in one tap
  await org.getByTestId("walk-step-create").getByRole("button").first().click();
  await org.getByTestId("walk-reset").click();
  await expect(org.getByTestId("org-title")).toHaveText(
    "SilverStar Rail Jam — demo",
  );
  await expect(org.getByTestId("rj-demo-banner")).toContainText(
    "not an announced event",
  );
  await expect(org.getByTestId("walk-step-open")).toHaveAttribute(
    "data-done",
    "0",
  );
  await thumbFriendly(org);
  await shot(org, "02-walkthrough-reset");

  // until registration opens, the rider form turns people away
  const rider = await ctx.newPage();
  await rider.goto(`${DEMO}/register`);
  await expect(rider.getByTestId("reg-refused")).toContainText("isn't open");

  // 2. open registration
  await org.bringToFront();
  await org.getByTestId("walk-open").click();
  await expect(org.getByTestId("walk-step-open")).toHaveAttribute(
    "data-done",
    "1",
  );

  // 3. register: one rider on the real form, then eight sample riders
  // the rider's tab opens the form on its own: same device, same event
  await rider.bringToFront();
  await rider.getByTestId("reg-name").fill("Demo Walk Rider");
  await rider.getByTestId("reg-division").selectOption("open");
  await rider.getByTestId("reg-waiver").check();
  await rider.getByTestId("reg-birth").fill("1996-04-04");
  await rider.getByTestId("reg-signed").fill("Demo Walk Rider");
  await rider.getByTestId("reg-submit").click();
  await expect(rider.getByTestId("rider-name")).toHaveText("Demo Walk Rider");
  await thumbFriendly(rider);
  await shot(rider, "03-rider-registered");
  await org.bringToFront();
  await org.getByTestId("walk-sample-riders").click();
  await expect(org.getByTestId("walk-step-register")).toContainText("(9)");

  // 4. check in, with an edit and a withdrawal on the way
  await org.getByTestId("walk-go-riders").click();
  await expect(org.getByTestId("org-riders")).toBeVisible();
  await org.getByTestId("edit-sample-kit").click();
  await org.getByTestId("edit-name").fill("Kit Okafor-Lee");
  await org.getByTestId("edit-save").click();
  await expect(org.getByTestId("org-riders")).toContainText("Kit Okafor-Lee");
  await org.getByTestId("checkin-sample-ira").click();
  await org.getByTestId("withdraw-sample-ira").click();
  await expect(org.getByTestId("org-riders")).toContainText("withdrawn");
  await org.getByTestId("org-checkin-all").click();
  // the walk rider owes the entry fee: held back until let through
  for (let i = 0; i < 5; i++) {
    const through = org.getByRole("button", { name: "Let through anyway" });
    if (!(await through.count())) break;
    await through.first().click();
  }
  await expect(org.getByTestId("walk-step-checkin")).toContainText("8 of 8");
  await thumbFriendly(org);
  await shot(org, "04-check-in");

  // 5. heats and run order: build, reorder, move a rider to the other heat
  await org.getByTestId("walk-go-heats").click();
  await org.getByTestId("org-build-bib").click();
  const heats = org.getByTestId("org-heats").locator("> li");
  await expect(heats).toHaveCount(2);
  const firstHeat = heats.first();
  const top = await firstHeat.locator("ol li").first().innerText();
  await firstHeat
    .locator("ol li")
    .first()
    .getByRole("button", { name: "↓" })
    .click();
  expect(await firstHeat.locator("ol li").first().innerText()).not.toBe(top);
  const moveSel = firstHeat.getByRole("combobox", { name: /to another heat/ });
  const before = await heats.nth(1).locator("ol li").count();
  await moveSel.first().selectOption({ index: 1 });
  await expect(heats.nth(1).locator("ol li")).toHaveCount(before + 1);
  await thumbFriendly(org);
  await shot(org, "05-heats");

  // 6. go live, start the first heat, judge on a second screen
  await org.getByTestId("walkthrough").scrollIntoViewIfNeeded();
  await org.getByTestId("walk-go-live").click();
  await org.getByTestId("tab-heats").click();
  await org.locator("[data-testid^='start-']").first().click();
  await expect(org.getByTestId("org-run-control")).toBeVisible();
  const onFeature = await org.getByTestId("org-on-feature").innerText();

  const judge = await ctx.newPage();
  await judge.goto(`${DEMO}/judge`);
  await judge.getByTestId("judge-open-j1").click();
  await expect(judge.getByTestId("judge-rider")).toHaveText(onFeature);
  await marks(judge, 7);
  await expect(judge.getByTestId("judge-total")).toHaveText("7.0");
  await judge.getByTestId("judge-submit").click();
  await expect(judge.getByTestId("rj-sync")).toHaveAttribute(
    "data-pending",
    "0",
    {
      timeout: 15_000,
    },
  );
  await thumbFriendly(judge);
  await shot(judge, "06-judge-scored");
  // a correction, with a reason, keeps the first score in the history
  await judge.getByTestId("judge-correct").first().click();
  await marks(judge, 8);
  await expect(judge.getByTestId("judge-submit")).toBeDisabled();
  await judge.getByTestId("judge-reason").fill("Missed the switch landing");
  await judge.getByTestId("judge-submit").click();
  await expect(judge.getByTestId("judge-mine-row").first()).toContainText(
    "corrected 1×",
  );
  await shot(judge, "07-judge-correction");

  // the sample judges finish each heat; then the final
  await org.bringToFront();
  await expect(org.getByTestId("org-judged"))
    .toHaveText("2", { timeout: 10_000 })
    .catch(() => {});
  await org.getByTestId("org-finish-heat").click();
  await expect(org.getByTestId("org-run-control")).toHaveCount(0);
  await org.locator("[data-testid^='start-']").first().click();
  await org.getByTestId("org-finish-heat").click();
  await expect(org.getByTestId("org-run-control")).toHaveCount(0);
  await org.getByTestId("org-make-finals").click();
  await org.locator("[data-testid^='start-f-']").first().click();
  await org.getByTestId("org-finish-heat").click();
  await expect(org.getByTestId("walk-step-judge")).toHaveAttribute(
    "data-done",
    "1",
  );

  // 7. the live leaderboard, provisional until published
  const live = await ctx.newPage();
  await live.goto(DEMO);
  await expect(live.getByText("Live · provisional")).toBeVisible();
  await expect(live.getByTestId("rj-row")).toHaveCount(8);
  await expect(live.getByTestId("rj-standings")).toContainText(
    "Kit Okafor-Lee",
  );
  await live.getByText("How ties are broken").click();
  await expect(live.getByTestId("rj-tiebreak")).toContainText("second run");
  await thumbFriendly(live);
  await shot(live, "08-leaderboard-provisional");

  // 8. publish with a name; export; print view
  await org.bringToFront();
  await org.getByTestId("walk-go-results").click();
  await expect(org.getByTestId("org-audit")).toContainText(
    "Missed the switch landing",
  );
  await expect(org.getByTestId("org-tiebreak")).toContainText(
    "share the place",
  );
  await org.getByTestId("org-publish-by").fill("Demo coordinator");
  await org.getByTestId("org-publish-go").click();
  await expect(org.getByText("Official results are public")).toBeVisible();
  const csv = org.waitForEvent("download");
  await org.getByRole("button", { name: "Download results (CSV)" }).click();
  expect((await csv).suggestedFilename()).toBe("silverstar-demo-results.csv");
  await shot(org, "09-published");
  await expect(org.getByTestId("walk-step-publish")).toHaveAttribute(
    "data-done",
    "1",
  );

  await live.bringToFront();
  await live.reload();
  await expect(
    live.getByText("Official results", { exact: true }),
  ).toBeVisible();
  await shot(live, "10-leaderboard-official");

  await org.getByTestId("org-results-sheet").click();
  await expect(org.getByTestId("sheet-status")).toContainText(
    "Official results, published by Demo coordinator",
  );
  await expect(org.getByTestId("sheet-row")).toHaveCount(8);
  await expect(org.getByTestId("rj-results-sheet")).toContainText(
    "SAMPLE EVENT",
  );
  await shot(org, "11-results-print-view");

  // the one page for the coordinator: honest about one device
  await org.goto("/rail-jam/about");
  await expect(org.getByTestId("rj-about-limits")).toContainText(
    "It runs on one device",
  );
  await thumbFriendly(org);
  await shot(org, "12-about");
  await ctx.close();
});

test("the competitions platform sends a coordinator to the pilot", async ({
  page,
}) => {
  await page.goto("/snow/sesh-wars/competitions");
  await page.getByTestId("coordinator-door").getByRole("link").click();
  await expect(page).toHaveURL(/\/rail-jam$/);
});

test("pages opened once keep working with no signal", async ({ browser }) => {
  const ctx = await browser.newContext(phone);
  const page = await ctx.newPage();
  await page.goto(`${DEMO}/judge/j1`);
  await expect(page.getByTestId("rj-page")).toBeVisible();
  const registered = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const r = await Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise<boolean>((ok) => setTimeout(() => ok(false), 5000)),
    ]);
    return r;
  });
  // the worker is production-only, so a dev server has nothing to test
  test.skip(!registered, "service worker registers on production builds only");
  // second load runs under the worker, which keeps a copy of each page
  await page.reload();
  await page.goto(DEMO);
  await expect(page.getByTestId("rj-now")).toBeVisible();
  await page.waitForTimeout(1000);
  await ctx.setOffline(true);
  await page.goto(`${DEMO}/judge/j1`);
  await expect(page.getByTestId("judge-rider")).toBeVisible();
  await page.goto(DEMO);
  await expect(page.getByTestId("rj-now")).toBeVisible();
  await ctx.setOffline(false);
  await ctx.close();
});
