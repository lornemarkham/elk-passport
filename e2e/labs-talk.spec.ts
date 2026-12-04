import { devices, expect, test, type Page } from "@playwright/test";

/**
 * **Passport Lab · Say it (`/labs/talk`, M1183)** — the owner's seven steps on
 * a phone: open it, tap the mic, speak, see real recommendations, refine by
 * speaking again, save one, build an evening.
 *
 * Needs an Atlas (`E2E_ATLAS=1` with `ATLAS_API_URL` at a stand-in such as
 * `scripts/critic/atlas-mock.mjs`): the page shows nothing it did not get
 * from Atlas, so without one there is nothing to assert.
 *
 * A headless browser has no microphone and no speech service, so the
 * browser's `SpeechRecognition` is replaced by a scripted one that "hears"
 * the next queued sentence — everything after the transcript (editing, the
 * send, the engine, the screen) is the real thing. What this cannot prove is
 * how well a real phone's recogniser hears a real voice; the Lab report says
 * so.
 */
const WITH_ATLAS = process.env.E2E_ATLAS === "1";
const SHOTS = process.env.TALK_SHOTS;

/**
 * **Each test is its own caller.** `/api/labs/converse` allows one client 40
 * turns a minute — plenty for a person, too few for this whole suite arriving
 * from one address in parallel: M1261 saw 13 of these tests "time out" when
 * the turns behind them were being answered 429 ("Easy — give it a few
 * seconds"). The route reads the client from `x-forwarded-for`, as it does
 * behind Vercel, so each test speaks from an address of its own and is held
 * to the limit a real person meets.
 */
test.beforeEach(async ({ page }, testInfo) => {
  const n =
    testInfo.parallelIndex * 1000 +
    (testInfo.retry + 1) * 100 +
    (Date.now() % 100);
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.${testInfo.workerIndex % 256}.${Math.floor(n / 256) % 256}.${n % 256}`,
  });
});

async function fakeSpeech(page: Page, mode: "hear" | "deny" | "absent") {
  await page.addInitScript((m) => {
    const w = window as unknown as Record<string, unknown>;
    if (m === "absent") {
      delete w.SpeechRecognition;
      delete w.webkitSpeechRecognition;
      Object.defineProperty(window, "webkitSpeechRecognition", {
        value: undefined,
      });
      return;
    }
    // Each queued string is what one browser session hears. When more remain,
    // the browser ends that session by itself (a pause), as Chrome does; the
    // page must carry on listening and join the parts.
    w.__queue = [] as string[];
    class Fake {
      lang = "";
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          if (m === "deny") {
            this.onerror?.({ error: "not-allowed" });
            this.onend?.();
            return;
          }
          const queue = w.__queue as string[];
          const text = queue.shift() ?? "";
          if (text) {
            const done = Object.assign(
              [{ transcript: text, confidence: 0.92 }],
              { isFinal: true },
            );
            this.onresult?.({ resultIndex: 0, results: [done] });
          }
          if (queue.length > 0) setTimeout(() => this.onend?.(), 300);
        }, 250);
      }
      stop() {
        setTimeout(() => this.onend?.(), 50);
      }
      abort() {
        this.onend?.();
      }
    }
    w.webkitSpeechRecognition = Fake;
    w.SpeechRecognition = Fake;
  }, mode);
}

/**
 * Say a sentence the way people do: in two breaths with a pause between, then
 * tap Done. Asserts the page waited — nothing is sent until Done.
 */
async function speak(page: Page, sentence: string) {
  const words = sentence.split(" ");
  const cut = Math.ceil(words.length / 2);
  await page.evaluate(
    (parts) => {
      (window as unknown as { __queue: string[] }).__queue.push(...parts);
    },
    [words.slice(0, cut).join(" "), words.slice(cut).join(" ")],
  );
  const reply = page.getByTestId("talk-reply");
  const before = (await reply.count()) > 0 ? await reply.textContent() : null;
  await page.getByTestId("talk-mic").click();
  await expect(page.getByTestId("talk-listening")).toBeVisible();
  await expect(page.getByTestId("talk-input")).toHaveValue(sentence);
  // The pause between breaths, and a while after: still listening, unsent.
  await page.waitForTimeout(1800);
  await expect(page.getByTestId("talk-listening")).toBeVisible();
  expect(await ((await reply.count()) > 0 ? reply.textContent() : null)).toBe(
    before,
  );
  await page.getByTestId("talk-done").click();
  await expect
    .poll(
      async () => ((await reply.count()) > 0 ? reply.textContent() : null),
      { timeout: 15_000 },
    )
    .not.toBe(before);
}

const shot = async (page: Page, name: string) => {
  if (SHOTS)
    await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
};

for (const [name, device] of [
  ["phone", devices["Pixel 7"]],
  [
    "iphone-size",
    { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
  ],
  ["desktop", devices["Desktop Chrome"]],
] as const) {
  test.describe(name, () => {
    test.skip(!WITH_ATLAS, "needs an Atlas: run with E2E_ATLAS=1");
    test.use({
      viewport: device.viewport,
      userAgent: device.userAgent,
      deviceScaleFactor: device.deviceScaleFactor,
      isMobile: device.isMobile,
      hasTouch: device.hasTouch,
    });

    test("speak, refine by speaking, save, build an evening", async ({
      page,
    }) => {
      // Five spoken turns, each said in two breaths with a pause.
      test.setTimeout(120_000);
      await fakeSpeech(page, "hear");
      await page.goto("/labs/talk");
      await expect(
        page.getByRole("heading", { name: /what kind of night/i }),
      ).toBeVisible();
      await expect(page.getByTestId("talk-mic")).toHaveAttribute(
        "data-voice-mode",
        "browser",
      );
      await shot(page, `${name}-1-open`);

      await speak(page, "Find somewhere cozy for hot chocolate");
      const cards = page.getByTestId("talk-card");
      await expect(cards.first()).toBeVisible();
      expect(await cards.count()).toBeGreaterThan(2);
      await expect(page.getByTestId("talk-heard")).toContainText(/search/i);
      await shot(page, `${name}-2-hot-chocolate`);

      // Refine by speaking again: the second card opens, then is saved.
      const second = (await cards.nth(1).locator("h3").textContent())!.trim();
      await speak(page, "That second one looks great");
      await expect(page.getByTestId("talk-focus")).toContainText(second);
      await shot(page, `${name}-3-second-one`);
      await speak(page, "Save that");
      await expect(page.getByTestId("talk-reply")).toContainText(
        `Saved ${second}`,
      );
      await page
        .getByTestId("talk-focus")
        .getByRole("button", { name: "Close" })
        .first()
        .click();
      await expect(page.getByTestId("talk-saved")).toContainText(second);

      // A tap is the same action: save the first card by hand.
      await cards.first().getByTestId("talk-save").click();
      await expect(page.getByTestId("talk-saved")).toContainText("Saved · 2");

      await speak(page, "Build me an evening with those");
      const stops = page.getByTestId("talk-plan-stop");
      await expect(stops.first()).toBeVisible();
      await expect(page.getByTestId("talk-plan")).toContainText(second);
      await shot(page, `${name}-4-evening`);

      // And keep talking to the plan.
      await speak(page, "Remove the last stop");
      await expect(page.getByTestId("talk-reply")).toContainText(/^Removed /);
    });

    test("one long sentence becomes a timed night for two", async ({
      page,
    }) => {
      await page.goto("/labs/talk");
      await page
        .getByTestId("talk-input")
        .fill(
          "I just met a girl. She loves good food and drives in the wilderness, but doesn't like being cold. I'm picking her up at 4pm and she has until 10pm. Plan a night for us with food and another activity.",
        );
      await page.getByTestId("talk-send").click();
      const plan = page.getByTestId("talk-plan");
      await expect(plan).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId("talk-plan-stop")).toHaveCount(2);
      await expect(plan).toContainText(/About 4(:\d\d)? pm/);
      await shot(page, `${name}-5-night-for-two`);
      await page
        .getByTestId("talk-input")
        .fill("Actually, let's get dinner first.");
      await page.getByTestId("talk-send").click();
      await expect(page.getByTestId("talk-heard")).toContainText(
        /modify plan/i,
      );
    });

    test("a niece of five: asks her age, remembers, never a jazz club; Stop keeps the words", async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await fakeSpeech(page, "hear");
      await page.goto("/labs/talk");
      await speak(page, "I want to take my niece out this Saturday");
      await expect(page.getByTestId("talk-reply")).toContainText(/how old/i);
      await expect(page.getByTestId("talk-card")).toHaveCount(0);
      await expect(page.getByTestId("talk-remembered")).toContainText("niece");
      await shot(page, `${name}-7-asks-age`);
      // Answer with a tap on the age chip.
      await page
        .getByTestId("talk-suggestions")
        .getByRole("button", { name: "5", exact: true })
        .click();
      await expect(page.getByTestId("talk-card").first()).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByTestId("talk-remembered")).toContainText(
        "5-year-old niece",
      );
      const titles = (
        await page.getByTestId("talk-card").locator("h3").allTextContents()
      ).join(" | ");
      expect(titles).not.toMatch(
        /jazz|hypno|comed|burlesque|brewery|pub\b|lounge/i,
      );
      await shot(page, `${name}-8-niece-five`);

      // Stop leaves what was said in the box, sends nothing.
      await page.evaluate(() => {
        (window as unknown as { __queue: string[] }).__queue.push(
          "does she like it if it is not too far",
        );
      });
      const reply = await page.getByTestId("talk-reply").textContent();
      await page.getByTestId("talk-mic").click();
      await expect(page.getByTestId("talk-input")).toHaveValue(
        "does she like it if it is not too far",
      );
      await page.getByTestId("talk-stop").click();
      await expect(page.getByTestId("talk-listening")).toHaveCount(0);
      await expect(page.getByTestId("talk-input")).toHaveValue(
        "does she like it if it is not too far",
      );
      expect(await page.getByTestId("talk-reply").textContent()).toBe(reply);
    });

    test("hesitation is not a turn: the words stay in the box", async ({
      page,
    }) => {
      await page.goto("/labs/talk");
      await page.getByTestId("talk-input").fill("um, so, yeah");
      await page.getByTestId("talk-send").click();
      await expect(page.getByTestId("talk-reply")).toContainText(/listening/i);
      await expect(page.getByTestId("talk-input")).toHaveValue("um, so, yeah");
      await expect(page.getByTestId("talk-card")).toHaveCount(0);
    });

    test("'the second one' opens it, and the map draws its pins (M1225)", async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto("/labs/talk");
      await page
        .getByTestId("talk-input")
        .fill("Find somewhere cozy for hot chocolate");
      await page.getByTestId("talk-send").click();
      const cards = page.getByTestId("talk-card");
      await expect(cards.first()).toBeVisible();
      const second = (await cards.nth(1).locator("h3").textContent())!.trim();
      await page.getByTestId("talk-input").fill("the second one");
      await page.getByTestId("talk-send").click();
      await expect(page.getByTestId("talk-focus")).toContainText(second);
      await page
        .getByTestId("talk-focus")
        .getByRole("button", { name: "Close" })
        .first()
        .click();
      await page.getByTestId("talk-map-toggle").click();
      await expect(
        page.getByTestId("stops-map").locator("canvas.maplibregl-canvas"),
      ).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(1500);
      expect(errors.filter((e) => /worker/i.test(e))).toEqual([]);
    });

    test("compare and directions, by words", async ({ page }) => {
      await page.goto("/labs/talk");
      await page
        .getByTestId("talk-input")
        .fill("Find somewhere cozy for hot chocolate");
      await page.getByTestId("talk-send").click();
      await expect(page.getByTestId("talk-card").first()).toBeVisible();
      await page.getByTestId("talk-input").fill("Compare the first two");
      await page.getByTestId("talk-send").click();
      await expect(page.getByTestId("talk-compare")).toBeVisible();
      await expect(page.getByTestId("talk-compare")).toContainText("How far");
      await shot(page, `${name}-6-compare`);
      await page
        .getByTestId("talk-compare")
        .getByRole("button", { name: "Close" })
        .first()
        .click();
      await expect(page.getByTestId("talk-compare")).toHaveCount(0);
      await page.getByTestId("talk-input").fill("Directions to the first one");
      await page.getByTestId("talk-send").click();
      await expect(page.getByTestId("talk-directions")).toHaveAttribute(
        "href",
        /^https:\/\/www\.google\.com\/maps\//,
      );
    });
  });
}

test.describe("microphone trouble is said, never silent", () => {
  test.skip(!WITH_ATLAS, "needs an Atlas: run with E2E_ATLAS=1");
  test.use({
    viewport: devices["Pixel 7"].viewport,
    userAgent: devices["Pixel 7"].userAgent,
    isMobile: true,
    hasTouch: true,
  });

  test("a blocked microphone says how to fix it and leaves typing working", async ({
    page,
  }) => {
    await fakeSpeech(page, "deny");
    await page.goto("/labs/talk");
    await page.getByTestId("talk-mic").click();
    await expect(page.getByTestId("talk-voice-error")).toContainText(
      /blocked/i,
    );
    await page.getByTestId("talk-input").fill("Surprise me");
    await page.getByTestId("talk-send").click();
    await expect(page.getByTestId("talk-card").first()).toBeVisible();
  });

  test("a browser with no speech engine falls back to the keyboard, honestly", async ({
    page,
  }) => {
    await fakeSpeech(page, "absent");
    await page.goto("/labs/talk");
    const mic = page.getByTestId("talk-mic");
    // No server transcription here (no key): the mic says so when tapped.
    await expect(mic).toHaveAttribute("data-voice-mode", /none|server/);
    if ((await mic.getAttribute("data-voice-mode")) === "none") {
      await mic.click();
      await expect(page.getByTestId("talk-voice-error")).toContainText(/type/i);
    }
  });
});
