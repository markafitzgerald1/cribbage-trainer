import {
  GOOGLE_TAG_SELECTOR,
  blockGoogleAnalytics,
} from "./blockGoogleAnalytics";
import { type Page, expect, test } from "@playwright/test";
import {
  SEED_TALLY,
  openSeededTrainer,
  startDrillOnFirstMistake,
} from "./practiceDrillSetup";
import { analyticsConsentKey } from "../src/ui/analyticsConsent";
import { waitForAnalysis } from "./renderThenSelectTwoDiscards";

const analyticsCookieNames = async (page: Page) =>
  (await page.context().cookies())
    .map((cookie) => cookie.name)
    .filter((name) => name.startsWith("_ga"));

const chooseDiscard = async (page: Page) => {
  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(0).click();
  await checkboxes.nth(1).click();
};

const useTrainer = async (page: Page) => {
  await chooseDiscard(page);
  await page.getByRole("button", { exact: true, name: "Deal" }).click();
};

const expectNothingSentToGoogle = async (
  page: Page,
  googleRequests: readonly string[],
) => {
  expect(googleRequests).toStrictEqual([]);
  expect(await page.evaluate(() => "dataLayer" in window)).toBe(false);
  expect(await page.locator(GOOGLE_TAG_SELECTOR).count()).toBe(0);
  expect(await analyticsCookieNames(page)).toStrictEqual([]);
};

const startTrainer = async (page: Page) => {
  const googleRequests = await blockGoogleAnalytics(page);
  await page.goto("/");
  return googleRequests;
};

test("sends nothing to Google Analytics while consent is unanswered", async ({
  page,
}) => {
  const googleRequests = await startTrainer(page);

  await useTrainer(page);

  await expectNothingSentToGoogle(page, googleRequests);
});

test("sends nothing to Google Analytics after declining", async ({ page }) => {
  const googleRequests = await startTrainer(page);

  await page.getByRole("button", { exact: true, name: "Decline" }).click();
  await useTrainer(page);

  await expectNothingSentToGoogle(page, googleRequests);
});

// Without this the tests above would also pass if the tag could never load at all, which is the failure mode that let a consent defect hide.
test("loads the tag once analytics is accepted", async ({ page }) => {
  const googleRequests = await startTrainer(page);

  await page.getByRole("button", { exact: true, name: "Accept" }).click();

  await expect.poll(() => googleRequests.length).toBeGreaterThan(0);
  expect(await page.evaluate(() => "dataLayer" in window)).toBe(true);
});

test("current policy acceptance sends a score while withholding the new sort measurements", async ({
  page,
}) => {
  await startTrainer(page);
  await page.getByRole("button", { exact: true, name: "Accept" }).click();
  await chooseDiscard(page);
  await waitForAnalysis(page);

  const readEvents = (eventName: string) =>
    page.evaluate(
      (wanted) =>
        window.dataLayer
          ?.map((entry) => Array.from(entry as ArrayLike<unknown>))
          .filter(([, name]) => name === wanted)
          .map(([, , params]) => params),
      eventName,
    );
  const readScore = async () => (await readEvents("discard_scored"))?.at(0);
  await expect.poll(readScore).toHaveProperty("schema_version", 1);
  expect(await readScore()).not.toHaveProperty("sort_order");

  await page.getByRole("button", { name: /^H\+C:/u }).click();
  await expect(
    page.getByRole("columnheader", { name: "Expected hand plus crib points" }),
  ).toHaveAttribute("aria-sort", "descending");
  expect(await readEvents("analysis_sorted")).toStrictEqual([]);
});

const policyUpdateHeading = (page: Page) =>
  page.getByRole("heading", { name: "Analytics Consent Update" });

// A browser that answered the policy in force before decision-quality collection existed.
test("asks about the policy update without disturbing the consent already given", async ({
  page,
}) => {
  const googleRequests = await blockGoogleAnalytics(page);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, analyticsConsentKey);
  await page.goto("/");

  await expect(policyUpdateHeading(page)).toBeVisible();
  await expect.poll(() => googleRequests.length).toBeGreaterThan(0);

  await page.getByRole("button", { exact: true, name: "Decline" }).click();

  await expect(policyUpdateHeading(page)).toBeHidden();
  expect(
    await page.evaluate(
      (key) => localStorage.getItem(key),
      analyticsConsentKey,
    ),
  ).toBe("true");
});

const expectHandWithoutTraining = (hand: unknown) => {
  expect(hand).toHaveProperty("deal_nonce", expect.any(String));
  expect(hand).not.toHaveProperty("is_installed");
};

const openEachTrainingView = async (page: Page) => {
  await page
    .getByRole("button", { exact: true, name: "Quality trend" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Decision quality over time" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { exact: true, name: "Practice queue" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Practice queue" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { exact: true, name: "Enter cards" }).click();
  await expect(
    page.getByRole("heading", { name: "Enter cards" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
};

for (const consent of ["unanswered", "declined", "current policy"] as const) {
  test(`the practice loop and Enter cards work with ${consent} consent and stages training telemetry`, async ({
    page,
  }) => {
    const requests = await openSeededTrainer(
      page,
      SEED_TALLY,
      consent === "declined",
    );
    if (consent === "current policy") {
      await page.getByRole("button", { exact: true, name: "Accept" }).click();
    }
    await openEachTrainingView(page);
    await startDrillOnFirstMistake(page);
    await chooseDiscard(page);
    await page.getByRole("button", { name: "Check discard" }).click();
    await waitForAnalysis(page);

    if (consent === "current policy") {
      const events = await page.evaluate(() =>
        window.dataLayer
          ?.map((entry) => Array.from(entry as ArrayLike<unknown>))
          .filter(([kind]) => kind === "event"),
      );
      const [, , latestHand] =
        events?.filter(([, name]) => name === "hand_started").pop() ?? [];
      expect(latestHand).toMatchObject({ source: "manual" });
      expectHandWithoutTraining(latestHand);
      const [, , score] =
        events?.filter(([, name]) => name === "discard_scored").pop() ?? [];
      expect(score).toMatchObject({ hand_start_source: "manual" });
      expect(score).not.toHaveProperty("opposite_role_expected_points_loss");
      expect(
        events
          ?.map(([, name]) => name)
          .filter((name) =>
            [
              "enter_cards_opened",
              "drill_started",
              "drill_attempt_scored",
              "hand_mastered",
              "practice_hand_requested",
              "tally_shown",
              "trend_opened",
              "mistake_queue_opened",
            ].includes(String(name)),
          ),
      ).toStrictEqual([]);
    } else {
      await expectNothingSentToGoogle(page, requests);
    }
  });
}
