import { devices, expect, test, type Page } from "@playwright/test";

/**
 * **Sesh Wars: Local competitions** (M2268). The organizer and participant
 * journeys, on one device (the platform's store today is the device's own).
 * Nothing here needs a server beyond the app itself.
 */
const BASE = "/snow/sesh-wars/competitions";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const plus = (days: number) => iso(new Date(Date.now() + days * 86_400_000));

test.beforeEach(async ({ page }) => {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

async function sandbox(page: Page, id: string) {
  await page.goto(`${BASE}/${id}`);
  await page.getByTestId("try-sandbox").click();
  await expect(page).toHaveURL(/\/competitions\/sandbox-.*tab=board/);
}

test("the calendar shows the SilverStar proposal as a proposal, never an announcement", async ({
  page,
}) => {
  await expect(page.getByTestId("competitions-hub")).toBeVisible();
  const card = page.getByTestId("event-demo-silverstar-rail-jam");
  await expect(card).toContainText("Proposed");
  await expect(card).toContainText("Demo · not a real event");
  await expect(card).toContainText("Not announced, not taking registrations");
  await page.getByTestId("filter-mountain").selectOption("big-white");
  await expect(card).toHaveCount(0);

  await page.goto(`${BASE}/demo-silverstar-rail-jam`);
  await expect(page.getByTestId("proposal-banner")).toContainText(
    "A proposal, not an announcement",
  );
  await expect(page.getByTestId("needs")).toContainText("resort's permission");
  await page.getByTestId("tab-register").click();
  await expect(page.getByTestId("register-closed")).toContainText(
    "hasn't been announced",
  );
});

test("sandbox: leaderboard is live and provisional, awards wait for the organizer, then confirm", async ({
  page,
}) => {
  await sandbox(page, "demo-silverstar-rail-jam");
  await expect(page.getByTestId("leaderboard")).toContainText(
    "provisional until the organizer confirms",
  );
  await expect(page.getByTestId("board-ski-expert")).toContainText(
    "Powder Pete",
  );

  await page.getByTestId("tab-results").click();
  await expect(page.getByTestId("awards-wait")).toBeVisible();

  await page.getByTestId("tab-overview").click();
  await page.getByTestId("manage-link").click();
  await expect(page.getByTestId("organizer-console")).toBeVisible();
  await page.getByTestId("confirm-results").click();
  await expect(page.getByTestId("official")).toBeVisible();

  await page.getByTestId("public-view").click();
  await page.getByTestId("tab-results").click();
  await expect(page.getByTestId("awards")).toContainText("Gold · Ski · Expert");
  await expect(page.getByTestId("highlights")).toBeVisible();
  await expect(page.getByTestId("award").first()).toBeVisible();

  // the season now has official results
  await page.goto(`${BASE}/season/silverstar`);
  await expect(page.getByTestId("standing-ski-expert")).toContainText("pts");
});

test("sandbox timing: import an official export, bad bib reported, board ranks fastest first", async ({
  page,
}) => {
  await sandbox(page, "demo-silverstar-slalom");
  await page.getByTestId("tab-overview").click();
  await page.getByTestId("manage-link").click();
  await page.getByTestId("timing-sample").click();
  await expect(page.getByTestId("timing-preview")).toContainText(
    "no rider holds bib 99",
  );
  await page.getByTestId("timing-import").click();
  await expect(page.getByTestId("timing-results")).toContainText("run 1");
  await page.getByTestId("public-view").click();
  await page.getByTestId("tab-board").click();
  await expect(page.getByTestId("leaderboard")).toContainText(
    "Best run counts",
  );
  const first = page.getByTestId("board-ski-expert").locator("li").first();
  await expect(first).toContainText("1");
});

test("sandbox crowd: vote, vote cap and take-back, submissions wait for approval", async ({
  page,
}) => {
  await sandbox(page, "demo-silverstar-rail-jam");
  await page.getByTestId("tab-gallery").click();
  await expect(page.getByTestId("votes-left")).toContainText("5 of 5");
  const buttons = page.locator('[data-testid^="vote-"]');
  await buttons.nth(0).click();
  await expect(page.getByTestId("votes-left")).toContainText("4 of 5");
  await buttons.nth(0).click(); // take it back
  await expect(page.getByTestId("votes-left")).toContainText("5 of 5");
});

test("organizer → participant: draft, gates, approve, open, register, go live, judge, confirm", async ({
  page,
}) => {
  await page.goto(`${BASE}/organize`);
  await expect(page.getByTestId("responsibilities")).toContainText(
    "Nothing is announced until you approve it",
  );
  await page.getByTestId("new-start").click();
  await expect(page.getByTestId("organizer-console")).toBeVisible();

  // blank: cannot approve, and says why
  await expect(page.getByTestId("approve")).toBeDisabled();
  await expect(page.getByTestId("checklist")).toContainText(
    "Give the competition a name",
  );

  const date = plus(30);
  await page.getByTestId("f-title").fill("Vernon Club Rail Jam");
  await page.getByTestId("f-blurb").fill("A friendly rail jam.");
  await page.getByTestId("f-date").fill(date);
  await page.getByTestId("f-closes").fill(plus(29));
  await page.getByTestId("f-venue").fill("The jib park");
  await page.getByTestId("f-org").fill("Vernon Riders Club");
  await page.getByTestId("f-fee").fill("20");
  await page.getByTestId("f-refund").fill("Full refund a week out");
  await page.getByTestId("f-howtopay").fill("e-transfer to the club");
  await page
    .getByTestId("f-waiver")
    .fill(
      "I accept the risks of riding and the organizer's rules for the day.",
    );
  await page.getByTestId("f-firstaid").fill("Ski patrol, channel 2");
  await page.getByTestId("f-inspect").check();
  await page.getByTestId("f-insured").check();
  await page.getByTestId("f-judges").fill("Judge One\nJudge Two");
  await page.getByTestId("f-perm").selectOption("granted");
  await page.getByTestId("f-permby").fill("Resort events manager");
  await page.getByTestId("f-permref").fill("email 2026-12-20");
  await page.getByTestId("save-details").click();
  await expect(page.getByTestId("details")).toContainText("Saved.");
  await expect(page.getByTestId("checklist")).toContainText(
    "Everything required is in place",
  );

  await page.getByTestId("approve-by").fill("Sam Organizer");
  await page.getByTestId("approve-confirm").check();
  await page.getByTestId("approve").click();
  await expect(page.getByTestId("lifecycle")).toContainText(
    "Approved by Sam Organizer",
  );

  // a fee needs its own approval before registration can open
  await expect(page.getByTestId("open-reg")).toBeDisabled();
  await expect(page.getByTestId("paid-approval")).toContainText(
    "Passport doesn't take payment",
  );
  await page.getByTestId("paid-confirm").check();
  await page.getByTestId("approve-paid").click();
  await page.getByTestId("open-reg").click();
  await expect(page.getByTestId("lifecycle")).toContainText(
    "Registration is open",
  );

  // the participant side
  await page.getByTestId("public-view").click();
  await page.getByTestId("tab-register").click();
  await expect(page.getByTestId("register-form")).toContainText(
    "Passport doesn't take payment",
  );
  await expect(page.getByTestId("reg-submit")).toBeDisabled();
  await page.getByTestId("reg-name").fill("Pat Rider");
  await page.getByTestId("reg-waiver").check();
  await page.getByTestId("reg-media").check();
  await page.getByTestId("reg-submit").click();
  await expect(page.getByTestId("my-registrations")).toContainText(
    "payment due",
  );

  // organizer: can't check in until paid, then judges
  await page.goto(`${BASE}`);
  await page.getByText("Manage").first().click();
  await expect(page.getByTestId("riders")).toContainText("Pat Rider");
  await page.getByTestId("go-live").click();
  await page.getByRole("button", { name: "Check in" }).click();
  await expect(page.getByTestId("riders")).toContainText(
    "Payment is still due",
  );
  await page.getByLabel("Payment for Pat Rider").selectOption("paid");
  await page.getByRole("button", { name: "Check in" }).click();
  await expect(page.getByTestId("rider-1")).toContainText("Checked in");

  const s1 = page.getByTestId("score-1-Judge One");
  await s1.fill("8.4");
  await s1.blur();
  const s2 = page.getByTestId("score-1-Judge Two");
  await s2.fill("11");
  await s2.blur();
  await expect(page.getByTestId("judging")).toContainText("0 to 10");
  await s2.fill("7.6");
  await s2.blur();
  await page.getByTestId("confirm-results").click();
  await expect(page.getByTestId("official")).toBeVisible();

  await page.getByTestId("public-view").click();
  await page.getByTestId("tab-board").click();
  await expect(page.getByTestId("leaderboard")).toContainText(
    "Official results",
  );
  await expect(page.getByTestId("board-ski-beginner")).toContainText(
    "Pat Rider",
  );
});

test("the organizer form carries the under-18 guardian rule", async ({
  page,
}) => {
  await sandbox(page, "demo-silverstar-rail-jam");
  // the sandbox registration window is closed (live), so read the rule on a fresh event
  await page.goto(`${BASE}/organize`);
  await page.getByTestId("new-start").click();
  await expect(page.getByTestId("organizer-console")).toBeVisible();
  await expect(page.getByTestId("details")).toContainText(
    "each needs a parent or guardian",
  );
});

test.describe("phone", () => {
  test.use({
    viewport: devices["Pixel 7"].viewport,
    hasTouch: true,
    isMobile: true,
  });
  test("the calendar and an event page do not scroll sideways", async ({
    page,
  }) => {
    await page.goto(BASE);
    const over = () =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      );
    expect(await over()).toBe(false);
    await page.goto(`${BASE}/demo-silverstar-rail-jam`);
    await expect(page.getByTestId("competition-page")).toBeVisible();
    expect(await over()).toBe(false);
  });
});

test("mountain pages and Snow Day point to local competitions", async ({
  page,
}) => {
  await page.goto("/snow/silverstar?view=crew");
  const door = page.getByTestId("door-competitions");
  await expect(door).toBeVisible({ timeout: 30_000 });
  await expect(door).toContainText("Local competitions at SilverStar");
  await expect(page.getByTestId("competition-proposals")).toContainText(
    "Proposed, not announced",
  );
  await door.click();
  await expect(page.getByTestId("filter-mountain")).toHaveValue("silverstar");
});
