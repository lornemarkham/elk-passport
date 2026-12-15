import { expect, test } from "@playwright/test";

/**
 * **"Within 10 km" in Coldstream is applied while the customer is still
 * looking** (QA-413064d86bf806d3 and the seven distance findings that
 * followed it, M1879). On production (2026-12-15, five minutes after a
 * deploy) the journey robot opened `/christmas?at=coldstream`, chose
 * "Within 10 km", and the page stayed dimmed past its 15 s: the address never
 * changed, and the 30 km answer was read as the 10 km one ("Public skating
 * (free)" 24 km away on the main list, and six more).
 *
 * The cause was server side: a How far request on an instance that had not
 * yet seen the town's shared slice recomputed it, and that recompute asked
 * Atlas for the whole corpus because Discovery's shared store, read from
 * inside the slice's own `unstable_cache`, was bypassed (21 s on a cold local
 * instance, 1.5 s after; `corpus.shared-m1879.test.ts` holds that cause).
 * This spec is the robot's journey with its budget: the address and the list
 * agree with the menu within 15 s, and on a Vercel-shaped server
 * (`VERCEL=1 next start`) the page's read note is never a direct read. One
 * server cannot stage production's race (arrival answered on one instance,
 * How far on another), so on its own it does not fail on the old code.
 */

const WITH_ATLAS = process.env.E2E_ATLAS === "1";
/** The journey robot's wait for the address (lodge-quality `applied`). */
const ROBOT_WAIT_MS = 15_000;

test.use({
  viewport: { width: 1366, height: 900 },
  timezoneId: "America/Vancouver",
});

test("Coldstream: Within 10 km reaches the address and the list in the robot's 15 s", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/christmas?at=coldstream", { timeout: 60_000 });
  await expect(page.getByTestId("discover")).toContainText(
    "Christmas around Coldstream",
  );
  await expect(page.getByTestId("finder")).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId("km-select")).toHaveValue("30");

  await page.getByTestId("km-select").selectOption("10");
  await expect(page).toHaveURL(/[?&]km=10(&|$)/, { timeout: ROBOT_WAIT_MS });
  await expect(page.getByTestId("km-select")).toHaveValue("10");
  await expect(
    page.locator("[data-testid=pending-content][data-loading]"),
  ).toHaveCount(0, { timeout: 5_000 });

  // How the answer was come by, where the server says (Vercel-shaped only):
  // never the direct Atlas read a cold instance used to fall back on.
  const note = await page
    .locator("[data-christmas-read]")
    .getAttribute("data-christmas-read", { timeout: 2_000 })
    .catch(() => null);
  if (note) expect(note).not.toMatch(/^direct/);

  if (WITH_ATLAS) {
    // Every result outside "Worth the drive" is within the distance asked.
    const beyond = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          "[data-testid=find-card],[data-testid=find-feature]",
        ),
      ]
        .filter((c) => !c.closest("[data-testid=shelf-drive]"))
        .map((c) => ({
          title: c.querySelector("h2,h3,h4")?.textContent?.trim() ?? "",
          km: Number(/([\d.]+)\s*km away/.exec(c.innerText)?.[1] ?? 0),
        }))
        .filter((c) => c.km > 10),
    );
    expect(beyond).toEqual([]);
    await expect(
      page.getByTestId("finder").getByTestId("find-card").first(),
    ).toBeVisible();
  }
});
