import {
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
} from "../src/ui/analyticsConsent";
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

const policyUpdateHeading = (page: Page) =>
  page.getByRole("heading", { name: "Analytics Consent Update" });

const seedAugustChoice = (page: Page) =>
  page.addInitScript(
    (choice: Record<string, string>) => {
      Object.entries(choice).forEach(([key, value]) =>
        localStorage.setItem(key, value),
      );
    },
    {
      [acceptedMeasurementsKey]: DECISION_QUALITY_MEASUREMENT,
      [analyticsConsentKey]: "true",
      [answeredPolicyVersionKey]: "2026-08-22",
    },
  );

const readEvents = (page: Page, eventName: string) =>
  page.evaluate(
    (wanted) =>
      window.dataLayer
        ?.map((entry) => Array.from(entry as ArrayLike<unknown>))
        .filter(([, name]) => name === wanted)
        .map(([, , params]) => params),
    eventName,
  );

const clickButton = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name }).click();

const scoreAndSort = async (page: Page) => {
  const schemaVersion = 2;
  await clickButton(page, "Deal");
  await chooseDiscard(page);
  await waitForAnalysis(page);
  const readScore = async () =>
    (await readEvents(page, "discard_scored"))?.at(0);
  await expect.poll(readScore).toHaveProperty("schema_version", schemaVersion);
  const score = await readScore();
  expect(score).not.toHaveProperty("dealt_cards");
  expect(score).not.toHaveProperty("discarded_cards");

  await page.getByRole("button", { name: /^H\+C:/u }).click();
  await expect(
    page.getByRole("columnheader", {
      name: "Expected hand plus crib points",
    }),
  ).toHaveAttribute("aria-sort", "descending");
  const sorted = await readEvents(page, "analysis_sorted");
  return { score, sorted };
};

for (const answer of ["Pending", "Decline", "Accept"] as const) {
  test(`an August opt-in keeps scoring with the update answer ${answer}`, async ({
    page,
  }) => {
    await seedAugustChoice(page);
    await startTrainer(page);
    await expect(policyUpdateHeading(page)).toBeVisible();
    if (answer !== "Pending") {
      await clickButton(page, answer);
      await expect(policyUpdateHeading(page)).toBeHidden();
    }
    const { score, sorted } = await scoreAndSort(page);
    if (answer === "Accept") {
      expect(score).toMatchObject({
        decision_active_ms: expect.any(Number),
        opposite_role_expected_points_loss: expect.any(Number),
        sort_order: expect.any(String),
      });
      expect(sorted).toMatchObject([
        { analysis_order: "descending", analysis_sort: "show" },
      ]);
    } else {
      expect(score).not.toHaveProperty("sort_order");
      expect(score).not.toHaveProperty("decision_active_ms");
      expect(score).not.toHaveProperty("opposite_role_expected_points_loss");
      expect(sorted).toStrictEqual([]);
    }
  });
}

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

const expectTraining = async (page: Page) => {
  const attempts = () => readEvents(page, "drill_attempt_scored");
  await expect
    .poll(attempts)
    .toMatchObject([{ practice_nonce: expect.any(String) }]);
  expect((await readEvents(page, "hand_started"))?.pop()).toMatchObject({
    is_installed: expect.any(Boolean),
    source: "drill",
  });
  expect((await readEvents(page, "discard_scored"))?.pop()).toMatchObject({
    hand_start_source: "drill",
    opposite_role_expected_points_loss: expect.any(Number),
  });
  expect(await readEvents(page, "drill_started")).toMatchObject([
    { source: "queue" },
  ]);
  expect(await readEvents(page, "trend_opened")).toHaveLength(1);
  expect(await readEvents(page, "mistake_queue_opened")).toMatchObject([
    expect.anything(),
    expect.anything(),
  ]);
  expect(await readEvents(page, "enter_cards_opened")).toHaveLength(1);
};

const expectOnlyEarlierEvents = async (page: Page) => {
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

for (const consent of [
  "unanswered",
  "declined",
  "update declined",
  "current policy",
] as const) {
  test(`the practice loop and Enter cards work with ${consent} consent`, async ({
    page,
  }) => {
    if (consent === "update declined") await seedAugustChoice(page);
    const requests = await openSeededTrainer(
      page,
      SEED_TALLY,
      consent === "declined",
    );
    if (consent === "current policy") {
      await clickButton(page, "Accept");
    }
    if (consent === "update declined") await clickButton(page, "Decline");
    await openEachTrainingView(page);
    await startDrillOnFirstMistake(page);
    await chooseDiscard(page);
    await page.getByRole("button", { name: "Check discard" }).click();
    await waitForAnalysis(page);

    if (consent === "current policy") {
      await expectTraining(page);
    } else if (consent === "update declined") {
      await expectOnlyEarlierEvents(page);
    } else {
      await expectNothingSentToGoogle(page, requests);
    }
  });
}
