import { expect, test } from "@playwright/test";

/**
 * M1964 added "Share the map", "Share on Facebook", "Hot chocolate nearby" and
 * an optional "When are the lights on?" field on the submit form, and could
 * not click any of them. This does, with no store: the submit request is
 * intercepted, so nothing is written anywhere.
 */
test.use({ viewport: { width: 390, height: 844 } });

const PHOTO = "docs/product/christmas/verification/test-lights.jpg";

test("the map's share buttons: copy link, Facebook sharer, hot chocolate search", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  // No share sheet on a desktop browser: the button must fall back to a copied link.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  await page.goto("/christmas/lights");
  const share = page.getByTestId("map-share");
  await expect(share).toBeVisible();
  await share.click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/\/christmas\/lights$/);

  const fb = page.getByTestId("map-share-facebook");
  const href = await fb.getAttribute("href");
  expect(href).toContain("facebook.com/sharer/sharer.php?u=");
  expect(decodeURIComponent(href!)).toContain(
    "https://gohaveaday.com/christmas/lights",
  );
  await expect(fb).toHaveAttribute("target", "_blank");
  await expect(fb).toHaveAttribute("rel", /noopener/);

  const choc = page.getByTestId("hot-chocolate");
  const maps = await choc.getAttribute("href");
  expect(maps).toContain("google.com/maps/search/hot%20chocolate%20near%20");
});

test("the submit form sends the optional hours with the display", async ({
  page,
}) => {
  let body: Record<string, unknown> | null = null;
  await page.route("**/christmas/api/lights/submit", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, received: { name: "Hours Test" } }),
    });
  });
  await page.goto("/christmas/lights/pin");
  await expect(page.getByTestId("lights-map").first()).toHaveAttribute(
    "data-ready",
    "1",
    { timeout: 20_000 },
  );
  await page.getByTestId("lights-map").click({ position: { x: 100, y: 60 } });
  await expect(page.getByTestId("pick-said")).toContainText("Pinned");
  await page.getByTestId("photo-input").setInputFiles(PHOTO);
  await expect(page.getByTestId("photo-preview")).toBeVisible();
  await page.getByTestId("what-home").click();
  await page.getByTestId("pin-name-input").fill("Hours Test");
  await page
    .getByTestId("pin-hours-input")
    .fill("Every night 5–10 pm to Jan 2");
  await page.getByTestId("photo-ok").check();
  await page.waitForTimeout(2600);
  await page.getByTestId("pin-submit").click();
  await expect(page.getByTestId("pin-done")).toBeVisible();
  expect(body).not.toBeNull();
  expect((body as unknown as Record<string, unknown>).hours).toBe(
    "Every night 5–10 pm to Jan 2",
  );
});
