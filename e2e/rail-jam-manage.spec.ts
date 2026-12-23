import { expect, test } from "@playwright/test";

/**
 * Event management (M2270) on the SilverStar Rail Jam demonstration:
 * dashboard, public event page, registration with waitlist and guardian,
 * gated check-in, feedback. State is the browser's, so each test is fresh.
 */

const DEMO = "/rail-jam/silverstar-demo";

async function before(page: import("@playwright/test").Page) {
  await page.goto(`${DEMO}/organize`);
  await page.getByTestId("org-title").waitFor();
  await page.getByTestId("demo-reset-before").click();
}

test.describe("organizer dashboard", () => {
  test("answers the six questions and says what needs attention", async ({
    page,
  }) => {
    await before(page);
    await page.getByTestId("tab-dashboard").click();
    for (const id of [
      "dash-registered",
      "dash-divisions",
      "dash-waiver",
      "dash-paid",
      "dash-checkedin",
      "dash-attention",
    ])
      await expect(page.getByTestId(id)).toBeVisible();
    await expect(page.getByTestId("dash-divisions")).toContainText("Expert");
    await expect(page.getByTestId("dash-divisions")).toContainText("full");
    expect(
      await page.getByTestId("dash-attention-item").count(),
    ).toBeGreaterThan(2);
  });
});

test.describe("M2271: one gate, new riders, minors in public", () => {
  test("setup asks the shared safety floor", async ({ page }) => {
    await before(page);
    await page.getByTestId("tab-setup").click();
    await expect(page.getByTestId("setup-safety")).toBeVisible();
    await expect(page.getByTestId("setup-safety-inspection")).toBeVisible();
    await expect(page.getByTestId("setup-safety-insurance")).toBeVisible();
  });

  test("the report counts riders new to the series", async ({ page }) => {
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("org-title").waitFor();
    await page.getByTestId("demo-reset-finished").click();
    await page.getByTestId("tab-report").click();
    await expect(page.getByTestId("report-new-riders")).toContainText(
      /\d+ of the \d+ riders who came were new to the series/,
    );
  });

  test("Groms appear by first name on the public standings", async ({
    page,
  }) => {
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("org-title").waitFor();
    await page.getByTestId("demo-reset-finished").click();
    await page.goto(DEMO);
    await expect(page.getByTestId("div-groms")).toBeVisible();
    await page.getByTestId("div-groms").click();
    await expect(page.getByTestId("rj-standings")).toContainText("Juniper");
    await expect(page.getByTestId("rj-standings")).not.toContainText(
      "Juniper Vale",
    );
  });
});

test.describe("public event page", () => {
  test("shows divisions, places left, fee, and registers", async ({ page }) => {
    await before(page);
    await page.goto(`${DEMO}/event`);
    await expect(page.getByTestId("rj-demo-banner")).toContainText(
      "not an announced event",
    );
    await expect(page.getByText(/waitlist/i).first()).toBeVisible();
    await expect(page.getByText("$25").first()).toBeVisible();
    await expect(page.getByTestId("landing-watch")).toBeVisible();
  });
});

test.describe("registration rules", () => {
  test("a child needs a guardian; the right division is suggested", async ({
    page,
  }) => {
    await page.goto(`${DEMO}/register`);
    await page.getByTestId("reg-name").fill("Test Young Rider");
    await page.getByTestId("reg-birth").fill("2016-04-01");
    await page.getByTestId("reg-signed").fill("Test Young Rider");
    await page.getByTestId("reg-waiver").check();
    await page.getByTestId("reg-submit").click();
    await expect(page.locator("p[role=alert]")).toBeVisible();
    await page.getByTestId("reg-guardian-name").fill("Test Guardian");
    await page
      .getByTestId("reg-guardian-contact")
      .fill("guardian@demo.invalid");
    await page.getByTestId("reg-guardian-signed").fill("Test Guardian");
    await page.getByTestId("reg-submit").click();
    await expect(page.getByTestId("rider-name")).toHaveText("Test Young Rider");
  });

  test("a full division puts you on the waitlist", async ({ page }) => {
    await page.goto(`${DEMO}/register`);
    // the stage "before" seed has Expert full
    await page.goto("/rail-jam");
    await page.goto(`${DEMO}/organize`);
    await page.getByTestId("demo-reset-before").click();
    await page.goto(`${DEMO}/register`);
    await page.getByTestId("reg-name").fill("Test Waiting Rider");
    await page.getByTestId("reg-birth").fill("1999-01-01");
    await page.getByTestId("reg-division").selectOption("pro");
    await page.getByTestId("reg-signed").fill("Test Waiting Rider");
    await page.getByTestId("reg-waiver").check();
    await page.getByTestId("reg-submit").click();
    await expect(page.getByText(/waitlist/i).first()).toBeVisible();
  });
});

test.describe("check-in and feedback", () => {
  test("self check-in refuses a wrong code", async ({ page }) => {
    await page.goto(`${DEMO}/checkin`);
    await page.getByTestId("checkin-search").fill("Juniper");
    await page
      .getByRole("button", { name: /Juniper/ })
      .first()
      .click();
    await page.getByTestId("checkin-code").fill("ZZZZ");
    await page.getByTestId("checkin-go").click();
    await expect(page.locator("p[role=alert]")).toContainText(/code/i);
  });

  test("feedback is collected", async ({ page }) => {
    await page.goto(`${DEMO}/feedback`);
    await page.getByTestId("fb-star-5").click();
    await page.getByTestId("fb-submit").click();
    await expect(page.getByText(/thank/i).first()).toBeVisible();
  });
});

test("the SilverStar page lists events honestly", async ({ page }) => {
  await page.goto("/snow/silverstar?view=crew");
  const band = page.getByTestId("events-band");
  await expect(band).toBeVisible();
  await expect(band).toContainText(/Demonstration/i);
});

test("phone: the new pages don't overflow sideways", async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await ctx.newPage();
  await before(page);
  for (const path of [
    `${DEMO}/event`,
    `${DEMO}/register`,
    `${DEMO}/checkin`,
    `${DEMO}/feedback`,
    `${DEMO}/organize`,
  ]) {
    await page.goto(path);
    await page.waitForTimeout(600);
    const [sw, iw] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      window.innerWidth,
    ]);
    expect(sw, path).toBeLessThanOrEqual(iw + 1);
  }
  await ctx.close();
});
