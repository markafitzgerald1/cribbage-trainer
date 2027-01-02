import { type Locator, type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  requireBoundingBox,
  rightEdge,
} from "./layoutMeasurements";
import {
  discardTwo,
  encodeShard,
  openSeededPlayHand,
  playCards,
  reviewRow,
} from "./playBotHandSetup";
import { PONE } from "../src/game/pegging";
import { Rank } from "../src/game/Card";

const SHORT_PHONE = { height: 480, width: 360 };
const NARROW_PHONE = { height: 640, width: 320 };
const TOUCH_TARGET = 44;

const playScreen = (page: Page) =>
  page.getByRole("region", { name: "Play a hand" });
const trainerLink = (page: Page) =>
  page.getByRole("link", {
    name: "Compare every discard in the discard trainer",
  });
// Two short lines also fit in a touch target, so its height cannot show a wrap.
const textLineCount = (link: Locator) =>
  link.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  });
const trainerHeading = (page: Page) =>
  page.getByRole("heading", { name: "Cribbage Trainer" });
const scrollTop = (page: Page) =>
  playScreen(page).evaluate((section) => section.scrollTop);

const openReviewOnAShortPhone = async (page: Page) => {
  await openSeededPlayHand(page, {
    botSpec: "KC,KD,KH,KS,4H,8H",
    playerSeat: PONE,
    playerSpec: "QC,7C,3C,QD,AD,2D",
    shard: encodeShard([
      {
        history: 0,
        pick: Rank.QUEEN,
        ranks: [Rank.THREE, Rank.SEVEN, Rank.QUEEN],
      },
    ]),
    starterSpec: "6D",
    viewport: SHORT_PHONE,
  });
  await discardTwo(page, ["A of diamonds", "2 of diamonds"]);
  await playCards(page, [
    "Q of clubs",
    "7 of clubs",
    "3 of clubs",
    "Q of diamonds",
  ]);
  await reviewRow(page).locator("summary").first().press("Enter");
  await expect(trainerLink(page)).toBeVisible();
};

const visitTrainer = async (page: Page) => {
  await trainerLink(page).click();
  await expect(trainerHeading(page)).toBeFocused();
  await expect(playScreen(page)).toBeHidden();
  await expect(page.getByRole("table")).toBeVisible();
};

test("the review opens its discard in the trainer and Back returns to the same place", async ({
  page,
}) => {
  await openReviewOnAShortPhone(page);
  await trainerLink(page).scrollIntoViewIfNeeded();
  const left = await scrollTop(page);
  expect(left).toBeGreaterThan(0);
  await visitTrainer(page);
  expect(page.url()).toContain("hand=QC,7C,3C,QD,AD,2D&role=pone");
  expect(page.url()).toContain("discard=AD,2D");

  await page.goBack();
  await expect(trainerHeading(page)).toBeHidden();
  await expect(trainerLink(page)).toBeFocused();
  expect(await scrollTop(page)).toBe(left);

  await playScreen(page).evaluate((section) => {
    section.scrollTop -= 1;
  });
  await page.goForward();
  await expect(playScreen(page)).toBeHidden();
  await expect(page.getByRole("table")).toBeVisible();

  await page.goBack();
  await expect(trainerLink(page)).toBeFocused();
  expect(await scrollTop(page)).toBe(left - 1);
});

test("a visit sorts the trainer's cards, not the hidden hand's", async ({
  page,
}) => {
  await openReviewOnAShortPhone(page);
  await visitTrainer(page);
  await page.getByTitle("Ascending Sort").filter({ visible: true }).click();
  await expect(page).toHaveURL(/[?&]sort=ascending/u);
});

test("changing the discard in the trainer still leads back to the review", async ({
  page,
}) => {
  await openReviewOnAShortPhone(page);
  await visitTrainer(page);
  await page.getByRole("checkbox").first().click();
  await expect(page.getByRole("table")).toBeHidden();
  await page.goBack();
  await expect(page.getByRole("table")).toBeVisible();
  await page.goBack();
  await expect(trainerLink(page)).toBeFocused();
});

test("a reload in the trainer leaves Back at a new deal, not a lost review", async ({
  page,
}) => {
  await openReviewOnAShortPhone(page);
  await visitTrainer(page);
  await page.reload();
  await expect(page.getByRole("table")).toBeVisible();
  await page.goBack();
  await expect(playScreen(page)).toBeVisible();
  await expect(
    playScreen(page).getByRole("button", { exact: true, name: "Deal" }),
  ).toBeVisible();
  await expect(trainerHeading(page)).toBeHidden();
});

test("the review link stays on one line on a narrow phone", async ({
  page,
}) => {
  await openReviewOnAShortPhone(page);
  await applyViewportSize(page, NARROW_PHONE);
  const bounds = await requireBoundingBox(trainerLink(page));
  expect(rightEdge(bounds)).toBeLessThanOrEqual(NARROW_PHONE.width);
  expect(bounds.height).toBe(TOUCH_TARGET);
  expect(await textLineCount(trainerLink(page))).toBe(1);
});
