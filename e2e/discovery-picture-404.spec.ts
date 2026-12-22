import { test, expect } from "@playwright/test";

/**
 * **A picture its publisher took down never stays on Discovery as a broken
 * image** (QA-2b7cb410ca425c9d: a Conexus Arts Centre poster answering 404).
 *
 * Every picture from another host answers 404 here, before React hydrates or
 * after, so both paths are covered: `onError`, and `failedBeforeHydration`
 * for the server-rendered `<img>` that failed before anything was listening.
 * Needs a server with Atlas candidates (`E2E_ATLAS=1`, see `e2e/README.md`).
 */
const WITH_ATLAS = process.env.E2E_ATLAS === "1";

const forms = [
  { name: "desktop", use: { viewport: { width: 1366, height: 900 } } },
  { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
] as const;

for (const form of forms) {
  test.describe(`a picture that 404s — ${form.name}`, () => {
    test.use(form.use);
    test.skip(!WITH_ATLAS, "needs a server with Atlas candidates");

    test("Discovery shows no broken image", async ({ page, baseURL }) => {
      const origin = new URL(baseURL!).origin;
      let refused = 0;
      await page.route("**/*", (route) => {
        const request = route.request();
        if (
          request.resourceType() === "image" &&
          new URL(request.url()).origin !== origin
        ) {
          refused += 1;
          return route.fulfill({ status: 404, body: "" });
        }
        return route.continue();
      });

      await page.goto("/discovery");
      await expect(page.getByTestId("possibility").first()).toBeVisible({
        timeout: 60_000,
      });

      // The fixture must actually have offered pictures, or this proves nothing.
      await expect.poll(() => refused, { timeout: 30_000 }).toBeGreaterThan(0);

      const broken = () =>
        page.evaluate(
          (appOrigin) =>
            Array.from(document.images)
              .filter(
                (img) =>
                  img.complete &&
                  img.naturalWidth === 0 &&
                  img.currentSrc !== "" &&
                  new URL(img.currentSrc).origin !== appOrigin &&
                  // Not covered yet: the local favourites card is hook-free
                  // markup (M1007) and keeps a failed picture. Its pictures
                  // are chosen by hand, not handed over by Atlas.
                  !img.closest('[data-testid="local-favourites"]'),
              )
              .map((img) => img.currentSrc),
          origin,
        );
      await expect.poll(broken, { timeout: 30_000 }).toEqual([]);
    });
  });
}
