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
    w.__heard = [] as string[];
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
          const text = (w.__heard as string[]).shift() ?? "";
          const words = text.split(" ");
          const half = words.slice(0, Math.ceil(words.length / 2)).join(" ");
          const partial = Object.assign([{ transcript: half }], {
            isFinal: false,
          });
          this.onresult?.({ resultIndex: 0, results: [partial] });
          setTimeout(() => {
            const done = Object.assign(
              [{ transcript: text, confidence: 0.92 }],
              { isFinal: true },
            );
            this.onresult?.({ resultIndex: 0, results: [done] });
            this.onend?.();
          }, 250);
        }, 250);
      }
      stop() {}
      abort() {
        this.onend?.();
      }
    }
    w.webkitSpeechRecognition = Fake;
    w.SpeechRecognition = Fake;
  }, mode);
}

async function speak(page: Page, sentence: string) {
  await page.evaluate((s) => {
    (window as unknown as { __heard: string[] }).__heard.push(s);
  }, sentence);
  const reply = page.getByTestId("talk-reply");
  const before = (await reply.count()) > 0 ? await reply.textContent() : null;
  await page.getByTestId("talk-mic").click();
  // Heard, shown for editing, then sent on its own.
  await expect(page.getByTestId("talk-input")).toHaveValue(sentence);
  await expect(page.getByTestId("talk-send")).toContainText(/Send \d/);
  await expect
    .poll(
      async () => ((await reply.count()) > 0 ? reply.textContent() : null),
      {
        timeout: 15_000,
      },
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
      // Five spoken turns, each with its two-second window to edit.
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
