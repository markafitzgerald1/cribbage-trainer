import {
  DECISION_QUALITY_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  PRIVACY_POLICY_VERSION,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
} from "../src/ui/analyticsConsent";
import {
  GOOGLE_TAG_SELECTOR,
  blockGoogleAnalytics,
} from "./blockGoogleAnalytics";
import { type Locator, type Page, expect, test } from "@playwright/test";

const trainerPath = "/cribbage-trainer/";
const seed = "play-entry";
const playPath = `${trainerPath}?seed=${seed}&play=1`;
const dealButton = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Deal" });
const playScreen = (page: Page) =>
  page.getByRole("region", { name: "Play a hand" });
const trainerHeading = (page: Page) =>
  page.getByRole("heading", { name: "Cribbage Trainer" });
const backToTrainer = (page: Page) =>
  page.getByRole("button", { name: "Back to trainer" });
const selectDiscards = async (page: Page) => {
  const cards = page
    .getByRole("group", { name: "Your deal" })
    .getByRole("button");
  await cards.first().click();
  await cards.nth(1).click();
  await page.getByRole("button", { name: "Discard and cut" }).click();
};

const PLAY_CHUNK = /\/assets\/PlayBotHand-[^/]+\.js$/u;
const SHARD_PATH = /\/pegging-policy-shards\//u;
const SHARD_REQUESTS_WITH_RETRY = 2;

// CPS1 opening row for 7_8_9_T, with all policy mass on seven.
const OPENING_SHARD = Buffer.from(
  "43505331010000000000000000000000060708090401e803000000000000",
  "hex",
);

const watchPlayRequests = (page: Page) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (PLAY_CHUNK.test(url) || SHARD_PATH.test(url)) {
      requests.push(url);
    }
  });
  return requests;
};

test("the default trainer has no play entry, chunk or shard requests", async ({
  page,
}) => {
  const requests = watchPlayRequests(page);

  await page.goto(`${trainerPath}?seed=${seed}&analysis-sort=play`);
  await dealButton(page).click();

  await expect(trainerHeading(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]analysis-sort=play(?:&|$)/u);
  await expect(playScreen(page)).toHaveCount(0);
  await expect(page.getByText("Play a hand", { exact: true })).toHaveCount(0);
  expect(requests).toStrictEqual([]);
});

const playTextColor = "rgb(238, 238, 238)";
const playBackground = "rgb(16, 56, 27)";
const failPlayChunkAfterLoading = (page: Page) =>
  page.route(PLAY_CHUNK, async (route) => {
    const status = page.getByRole("status");
    try {
      await expect(status).toContainText("Loading hand");
      await expect.soft(status).toHaveCSS("color", playTextColor);
      await expect.soft(status).toHaveCSS("background-color", playBackground);
    } finally {
      await route.abort();
    }
  });

const expectPlayBackButtonStyle = async (back: Locator) => {
  await expect.soft(back).toHaveCSS("min-block-size", "44px");
  await expect.soft(back).toHaveCSS("border-top-color", "rgb(114, 213, 114)");
  await expect.soft(back).toHaveCSS("outline-color", "rgb(222, 248, 226)");
  await expect.soft(back).toHaveCSS("outline-style", "solid");
  await expect.soft(back).toHaveCSS("outline-width", "2px");
  await expect.soft(back).toHaveCSS("outline-offset", "2px");
};

test("play loading and chunk failure use the play palette and allow a keyboard return", async ({
  page,
}) => {
  const requests = watchPlayRequests(page);
  await failPlayChunkAfterLoading(page);
  await page.goto(playPath, { waitUntil: "commit" });

  const alert = page.getByRole("alert");
  await expect(alert).toHaveText("Play is unavailable.");
  await expect.soft(alert).toHaveCSS("color", playTextColor);
  await expect
    .soft(alert.locator(".."))
    .toHaveCSS("background-color", playBackground);
  expect(requests.some((url) => PLAY_CHUNK.test(url))).toBe(true);
  const back = backToTrainer(page);
  await page.keyboard.press("Tab");
  await expect(back).toBeFocused();
  await expectPlayBackButtonStyle(back);
  await back.press("Enter");
  await expect(trainerHeading(page)).toBeFocused();
  await expect(page).toHaveURL(/[?&]seed=play-entry(?:&|$)/u);
  await expect(page).not.toHaveURL(/[?&]play=/u);
});

const reloadPlayScreen = async (page: Page) => {
  await page.reload();
  await expect(playScreen(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]play=1(?:&|$)/u);
};

const seedDormantPlayConsent = async (page: Page) => {
  const googleRequests = await blockGoogleAnalytics(page);
  await page.addInitScript(
    (choice) => {
      for (const [key, value] of Object.entries(choice)) {
        localStorage.setItem(key, value);
      }
    },
    {
      [acceptedMeasurementsKey]: [
        DECISION_QUALITY_MEASUREMENT,
        PLAY_EVENTS_MEASUREMENT,
      ].join(","),
      [analyticsConsentKey]: "true",
      [answeredPolicyVersionKey]: PRIVACY_POLICY_VERSION,
    },
  );
  return googleRequests;
};

const expectDormantPlayAnalytics = async (
  page: Page,
  googleRequests: readonly string[],
) => {
  await expect(page.locator(GOOGLE_TAG_SELECTOR)).toHaveCount(0);
  expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
  expect(googleRequests).toStrictEqual([]);
  await backToTrainer(page).click();
  await expect(trainerHeading(page)).toBeFocused();
  await expect.poll(() => googleRequests.length).toBe(1);
  await expect(page.locator(GOOGLE_TAG_SELECTOR)).toHaveCount(1);
};

const failFirstShardRequest = async (page: Page) => {
  let failFirstRequest = true;
  await page.route("**/pegging-policy-shards/**/*.bin.gz", async (route) => {
    if (failFirstRequest) {
      failFirstRequest = false;
      await route.fulfill({ status: 503 });
      return;
    }
    await route.fulfill({ body: OPENING_SHARD });
  });
};

test("a failed shard can be retried after reloading play while its analytics remain dormant", async ({
  page,
}) => {
  const googleRequests = await seedDormantPlayConsent(page);
  const requests = watchPlayRequests(page);
  await failFirstShardRequest(page);
  await page.goto(playPath);
  await expect(playScreen(page)).toBeVisible();
  await reloadPlayScreen(page);
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await dealButton(page).press("Enter");
  await expect(
    page.getByRole("button", { name: "Discard A of clubs" }),
  ).toBeFocused();
  expect(requests.some((url) => PLAY_CHUNK.test(url))).toBe(true);
  expect(requests.some((url) => SHARD_PATH.test(url))).toBe(false);

  await selectDiscards(page);
  await expect(page.getByRole("alert")).toHaveText(
    "Bot pegging policy is unavailable.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/^Your play\. Count /u)).toBeVisible();
  const shardRequests = requests.filter((url) => SHARD_PATH.test(url));
  expect(shardRequests).toHaveLength(SHARD_REQUESTS_WITH_RETRY);
  expect(shardRequests.at(0)).toMatch(/\/pone\/7_8_9_T\.bin\.gz$/u);
  expect(shardRequests.at(1)).toBe(shardRequests.at(0));

  await expectDormantPlayAnalytics(page, googleRequests);
});

const trainerDeal = (page: Page) => {
  const params = new URL(page.url()).searchParams;
  return [params.get("hand"), params.get("role")];
};

test("reloading and playing before returning to a seeded trainer preserves its first two deals", async ({
  page,
}) => {
  await page.goto(`${trainerPath}?seed=${seed}`);
  await expect(page).toHaveURL(/[?&]hand=/u);
  const first = trainerDeal(page);
  await dealButton(page).click();
  await expect.poll(() => trainerDeal(page)).not.toEqual(first);
  const second = trainerDeal(page);

  await page.goto(playPath);
  await reloadPlayScreen(page);
  await expect(page).toHaveURL(playPath);
  // Dealing after the reload keeps any draw by Play in the generator under test.
  await dealButton(page).click();
  await expect(page.getByRole("group", { name: "Your deal" })).toBeVisible();
  await backToTrainer(page).press("Enter");
  await expect(trainerHeading(page)).toBeFocused();
  expect(trainerDeal(page)).toEqual(first);

  await dealButton(page).click();
  await expect.poll(() => trainerDeal(page)).toEqual(second);
});

test("reloading unseeded play opens a counted trainer deal on return", async ({
  page,
}) => {
  await page.goto(`${trainerPath}?play=1`);
  await expect(playScreen(page)).toBeVisible();
  await reloadPlayScreen(page);
  await expect(page).toHaveURL(`${trainerPath}?play=1`);
  await backToTrainer(page).click();

  await expect(trainerHeading(page)).toBeFocused();
  await expect(page).toHaveURL(/[?&]own=[^&]+/u);
  await expect(page).not.toHaveURL(/[?&]play=/u);
});

test("reloading play from the player's own hand preserves the original trainer URL", async ({
  page,
}) => {
  await page.goto(trainerPath);
  await expect(page).toHaveURL(/[?&]own=[^&]+/u);
  const ownHandUrl = page.url();
  const ownPlayUrl = `${ownHandUrl}&play=1`;

  await page.goto(ownPlayUrl);
  await expect(playScreen(page)).toBeVisible();
  await reloadPlayScreen(page);
  await expect(page).toHaveURL(ownPlayUrl);
  await backToTrainer(page).click();

  await expect(trainerHeading(page)).toBeFocused();
  await expect(page).toHaveURL(ownHandUrl);
});
