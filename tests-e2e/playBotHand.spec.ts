import { DEALER, RESET, historyKey } from "../src/game/pegging";
import {
  DECISION_QUALITY_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
} from "../src/ui/analyticsConsent";
import {
  GOOGLE_TAG_SELECTOR,
  blockGoogleAnalytics,
} from "./blockGoogleAnalytics";
import { type Locator, type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  finishTransitions,
  phoneLandscapeViewport,
  requireBoundingBox,
} from "./layoutMeasurements";
import {
  discardTwo,
  encodeShard,
  expectBadgesClearOfIndexes,
  expectPlayTableOrder,
  expectPressedBadgeToChange,
  measureNoScroll,
  openSeededPlayHand,
  playCards,
} from "./playBotHandSetup";
import {
  expectStarterInCountedRows,
  expectStarterSetApart,
} from "./playBotHandStarter";
import { ANALYTICS_RELEASE_DATE } from "../src/ui/analyticsRelease";
import { Rank } from "../src/game/Card";

const trainerPath = "/cribbage-trainer/";
const seed = "play-entry";
const playPath = `${trainerPath}?seed=${seed}&play=1`;
const dealButton = (page: Page) =>
  page.getByRole("button", { exact: true, name: "Deal" });
const playScreen = (page: Page) =>
  page.getByRole("region", { name: "Play a hand" });
const trainerHeading = (page: Page) =>
  page.getByRole("heading", { name: "Cribbage Trainer" });
const playedCard = (page: Page, name: string) =>
  page.getByRole("button", { exact: true, name });
const backToTrainer = (page: Page) =>
  page.getByRole("button", { name: "Back to discard trainer" });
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
const SHARD_FAILURES_BEFORE_SUCCESS = 2;
const ALL_PLAYS = 8;
const MIN_TAP_WIDTH = 24;
const SHARD_REQUESTS_WITH_RETRY = SHARD_FAILURES_BEFORE_SUCCESS + 1;
const DESKTOP_VIEWPORT = { height: 720, width: 1280 };
const NEAR_SQUARE_LANDSCAPE_VIEWPORT = { height: 900, width: 1000 };
const NARROW_PORTRAIT_VIEWPORT = { height: 740, width: 360 };
const SHORT_LANDSCAPE_VIEWPORT = { height: 320, width: 640 };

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

test("the default trainer offers play but loads none of it until asked", async ({
  page,
}) => {
  const requests = watchPlayRequests(page);

  await page.goto(`${trainerPath}?seed=${seed}&analysis-sort=play`);
  await dealButton(page).click();

  await expect(trainerHeading(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]analysis-sort=play(?:&|$)/u);
  await expect(playScreen(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play a hand" })).toBeEnabled();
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
      await expect
        .soft(status.locator(".."))
        .toHaveCSS("background-color", playBackground);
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

const expectReturnedToSeededTrainer = async (page: Page) => {
  const back = backToTrainer(page);
  await expect(back).toBeFocused();
  await expectPlayBackButtonStyle(back);
  await back.press("Enter");
  await expect(trainerHeading(page)).toBeFocused();
  await expect(page).toHaveURL(/[?&]seed=play-entry(?:&|$)/u);
  await expect(page).not.toHaveURL(/[?&]play=/u);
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
  await expectReturnedToSeededTrainer(page);
});

test("allows returning to the trainer while the play chunk is still loading", async ({
  page,
}) => {
  const chunk: { notifyRequested?: () => void; release?: () => void } = {};
  const requested = new Promise<void>((resolve) => {
    chunk.notifyRequested = resolve;
  });
  await page.route(PLAY_CHUNK, async (route) => {
    chunk.notifyRequested?.();
    await new Promise<void>((release) => {
      chunk.release = release;
    });
    await route.abort().catch(() => {
      // Page already returned and closed before route released.
    });
  });

  try {
    await page.goto(playPath, { waitUntil: "commit" });
    await requested;

    await expect(page.getByRole("status")).toContainText("Loading hand");
    await expect(backToTrainer(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expectReturnedToSeededTrainer(page);
  } finally {
    chunk.release?.();
  }
});

const reloadPlayScreen = async (page: Page) => {
  await page.reload();
  await expect(playScreen(page)).toBeVisible();
  await expect(page).toHaveURL(/[?&]play=1(?:&|$)/u);
};

const seedUnaskedPlayConsent = async (page: Page) => {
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
      // A browser that last answered before the policy naming Play a hand.
      [answeredPolicyVersionKey]: ANALYTICS_RELEASE_DATE,
    },
  );
  return googleRequests;
};

const expectNoPlayAnalytics = async (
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

const retryAfterShardUnavailable = async (page: Page) => {
  await expect(page.getByRole("alert")).toHaveText(
    "Bot pegging policy is unavailable.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
};

const failFirstShardRequests = async (page: Page) => {
  let remainingFailures = SHARD_FAILURES_BEFORE_SUCCESS;
  await page.route("**/pegging-policy-shards/**/*.bin.gz", async (route) => {
    if (remainingFailures > 0) {
      remainingFailures -= 1;
      await route.fulfill({ status: 503 });
      return;
    }
    await route.fulfill({ body: OPENING_SHARD });
  });
};

test("a failed shard can be retried after reloading play without sending analytics it was never granted", async ({
  page,
}) => {
  const googleRequests = await seedUnaskedPlayConsent(page);
  const requests = watchPlayRequests(page);
  await failFirstShardRequests(page);
  await page.goto(playPath);
  await expect(playScreen(page)).toBeVisible();
  await reloadPlayScreen(page);
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await dealButton(page).press("Enter");
  await expect(
    page.getByRole("button", { name: "Discard 6 of clubs" }),
  ).toBeFocused();
  expect(requests.some((url) => PLAY_CHUNK.test(url))).toBe(true);
  expect(requests.some((url) => SHARD_PATH.test(url))).toBe(false);

  await selectDiscards(page);
  await retryAfterShardUnavailable(page);
  await retryAfterShardUnavailable(page);
  await expect(page.getByText(/^Your play\. Count /u)).toBeVisible();
  const shardRequests = requests.filter((url) => SHARD_PATH.test(url));
  const firstShard = shardRequests.at(0);
  expect(firstShard).toMatch(/\/pone\/7_8_9_T\.bin\.gz$/u);
  expect(shardRequests).toStrictEqual(
    Array.from({ length: SHARD_REQUESTS_WITH_RETRY }, () => firstShard),
  );

  await expectNoPlayAnalytics(page, googleRequests);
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
  // Dealing and cutting after the reload keep any draw by Play in the generator under test.
  await dealButton(page).click();
  await expect(page.getByRole("group", { name: "Your deal" })).toBeVisible();
  await selectDiscards(page);
  await expect(page.getByText("Starter (cut)", { exact: true })).toBeVisible();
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

const landscapeScoringShard = () =>
  encodeShard([
    {
      history: 0,
      pick: Rank.QUEEN,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN, Rank.KING],
    },
    {
      history: historyKey([Rank.QUEEN, Rank.FIVE]),
      pick: Rank.KING,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.KING],
    },
    {
      history: historyKey([Rank.QUEEN, Rank.FIVE, Rank.KING, Rank.SIX, RESET]),
      pick: Rank.NINE,
      ranks: [Rank.EIGHT, Rank.NINE],
    },
  ]);

const expectLandscapeScoreLine = async (page: Page) => {
  await expect(page.locator("progress + span")).toHaveText("10");
  await playCards(page, ["5 of hearts"]);
  await expect(page.getByText("Count 25", { exact: true })).toBeVisible();
  await playCards(page, ["6 of hearts", "K of hearts"]);
  await expect(page.getByText("Bot go for 1", { exact: true })).toBeVisible();
  await playedCard(page, "6 of hearts: You 31 for 2").press("Enter");
  await expect(page.getByText("You 31 for 2", { exact: true })).toBeVisible();
  await playCards(page, ["J of hearts"]);
  await expect(
    page.getByRole("region", { name: "Hand complete" }),
  ).toBeVisible();
  await expect(
    page.getByText("You last card for 1", { exact: true }),
  ).toBeVisible();
  await playedCard(page, "8 of clubs: Count 27; Bot go for 1").press("Enter");
  await expect(
    page.getByText("Count 27; Bot go for 1", { exact: true }),
  ).toBeVisible();
};

const openLandscapeScoringHand = async (page: Page) => {
  await openSeededPlayHand(page, {
    botSpec: "8C,9C,QC,KC,AH,2H",
    playerSeat: DEALER,
    playerSpec: "5H,6H,JH,KH,2D,3D",
    shard: landscapeScoringShard(),
    starterSpec: "6D",
    viewport: phoneLandscapeViewport,
  });
  await discardTwo(page, ["2 of diamonds", "3 of diamonds"]);
};

test("landscape and desktop show split pegging table and scoring reasons", async ({
  page,
}) => {
  await openLandscapeScoringHand(page);

  await expectLandscapeScoreLine(page);
  await expectPlayTableOrder(page);
  await expectBadgesClearOfIndexes(page);

  const sideBox = await requireBoundingBox(
    page.getByRole("list", { name: "Pegging history" }).locator("../.."),
  );
  const completeBox = await requireBoundingBox(
    page.getByRole("region", { name: "Hand complete" }),
  );
  expect(sideBox.x).toBeGreaterThanOrEqual(completeBox.x + completeBox.width);

  await applyViewportSize(page, DESKTOP_VIEWPORT);
  await expectPlayTableOrder(page);
  const desktopScroll = await measureNoScroll(page);
  expect(desktopScroll.timelineOverflowX).toBe(0);
});

test("each closed counted row outlines the starter among its cards on narrow phones", async ({
  page,
}) => {
  await openLandscapeScoringHand(page);
  await playCards(page, [
    "5 of hearts",
    "6 of hearts",
    "K of hearts",
    "J of hearts",
  ]);

  await expectStarterInCountedRows(page, "6♦");
  await applyViewportSize(page, NARROW_PORTRAIT_VIEWPORT);
  await expectStarterInCountedRows(page, "6♦");
  await applyViewportSize(page, SHORT_LANDSCAPE_VIEWPORT);
  await expectStarterInCountedRows(page, "6♦");
});

test("forced colors still marks the tapped card", async ({
  browserName,
  page,
}) => {
  test.skip(browserName === "webkit", "WebKit cannot emulate forced colors");
  await page.emulateMedia({ forcedColors: "active" });
  await openLandscapeScoringHand(page);
  const pointless = playedCard(page, "Q of clubs: Count 10");
  await expect(pointless).not.toHaveCSS("border-top-width", "3px");
  await pointless.press("Enter");
  await expect(pointless).toHaveCSS("border-top-width", "3px");
  await playCards(page, ["5 of hearts"]);
  const card = playedCard(page, "5 of hearts: You 15 for 2");
  await expectPressedBadgeToChange(card);
});

test("tapping a played card again, or a card too high to play, clears its count", async ({
  page,
}) => {
  await openLandscapeScoringHand(page);
  await applyViewportSize(page, NARROW_PORTRAIT_VIEWPORT);
  const opening = playedCard(page, "Q of clubs: Count 10");
  await opening.click();
  await expect(opening).toHaveAttribute("aria-pressed", "true");
  await opening.click();
  await expect(opening).toHaveAttribute("aria-pressed", "false");
  await opening.click();
  await expect(opening).toHaveAttribute("aria-pressed", "true");

  await playCards(page, ["5 of hearts"]);
  await opening.click();
  await expect(opening).toHaveAttribute("aria-pressed", "true");
  const blocked = page.getByRole("button", { name: "Play K of hearts" });
  await expect(blocked).toBeDisabled();
  await blocked.click({ force: true });
  await expect(opening).toHaveAttribute("aria-pressed", "false");
});

const uncoveredWidths = (page: Page) =>
  page.getByRole("list", { name: "Pegging history" }).evaluate((list) =>
    [...list.querySelectorAll("button")].map((card) => {
      const { height, left, top, width } = card.getBoundingClientRect();
      const middle = top + height / [top, height].length;
      return Array.from({ length: Math.floor(width) }, (_, offset) =>
        document.elementFromPoint(left + offset, middle)?.closest("button"),
      ).filter((hit) => hit === card).length;
    }),
  );

test("a played card shows its count, stays easy to tap and leaves the next play one tap away", async ({
  page,
}) => {
  await openLandscapeScoringHand(page);
  await applyViewportSize(page, NARROW_PORTRAIT_VIEWPORT);
  const count = page.getByText("Count 10", { exact: true });
  const nextPlay = page.getByRole("button", { name: "Play 5 of hearts" });
  await finishTransitions(page);
  const before = await requireBoundingBox(nextPlay);
  await playedCard(page, "Q of clubs: Count 10").click();
  await expect(count).toBeVisible();
  await finishTransitions(page);
  expect(await requireBoundingBox(nextPlay)).toStrictEqual(before);

  await nextPlay.click();
  await expect(count).toBeHidden();
  await expect(page.getByText("Count 25", { exact: true })).toBeVisible();

  await playCards(page, ["6 of hearts", "K of hearts", "J of hearts"]);
  await expect(
    page.getByRole("region", { name: "Hand complete" }),
  ).toBeVisible();
  const widths = await uncoveredWidths(page);
  expect(widths).toHaveLength(ALL_PLAYS);
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(MIN_TAP_WIDTH);
});

test("the starter sits at the top right beside a deck across phone and square screens", async ({
  page,
}) => {
  await openLandscapeScoringHand(page);

  await expectStarterSetApart(page, "6♦");
  await applyViewportSize(page, NARROW_PORTRAIT_VIEWPORT);
  await expectStarterSetApart(page, "6♦");
  await applyViewportSize(page, SHORT_LANDSCAPE_VIEWPORT);
  await expectStarterSetApart(page, "6♦");
  await applyViewportSize(page, NEAR_SQUARE_LANDSCAPE_VIEWPORT);
  await expectStarterSetApart(page, "6♦");
});
