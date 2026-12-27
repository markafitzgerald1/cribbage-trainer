import { PONE, historyKey } from "../src/game/pegging";
import { type Page, expect, test } from "@playwright/test";
import {
  applyViewportSize,
  finishTransitions,
  phoneLandscapeViewport,
  phonePortraitViewport,
  requireBoundingBox,
} from "./layoutMeasurements";
import {
  discardTwo,
  encodeShard,
  openSeededPlayHand,
  playCards,
} from "./playBotHandSetup";
import { Rank } from "../src/game/Card";

const replyingShard = () =>
  encodeShard([
    {
      history: historyKey([Rank.FIVE]),
      pick: Rank.QUEEN,
      ranks: [Rank.ACE, Rank.NINE, Rank.QUEEN, Rank.KING],
    },
    {
      history: historyKey([Rank.FIVE, Rank.QUEEN, Rank.SIX]),
      pick: Rank.ACE,
      ranks: [Rank.ACE, Rank.NINE, Rank.KING],
    },
  ]);

const latestLine = (page: Page) =>
  page.locator("div:has(> [aria-label='Pegging history']) + p");

const measure = async (page: Page) => {
  await finishTransitions(page);
  const line = await requireBoundingBox(latestLine(page));
  const hand = await requireBoundingBox(
    page.getByRole("group", { name: "Your remaining cards" }),
  );
  return { handTop: hand.y, lineHeight: line.height, lineTop: line.y };
};

for (const [mode, viewport] of Object.entries({
  landscape: phoneLandscapeViewport,
  nearSquare: { height: 900, width: 1000 },
  portrait: phonePortraitViewport,
})) {
  test(`the latest play's line shows Count 0 before the first play and then moves nothing in ${mode}`, async ({
    page,
  }) => {
    await openSeededPlayHand(page, {
      botSpec: "AC,9C,QC,KC,8H,2H",
      playerSeat: PONE,
      playerSpec: "4H,5H,6H,KH,2D,3D",
      shard: replyingShard(),
      starterSpec: "6D",
      viewport,
    });
    await applyViewportSize(page, viewport);
    await discardTwo(page, ["2 of diamonds", "3 of diamonds"]);
    const line = latestLine(page);
    await expect(line).toHaveText("Count 0");
    await expect(line).toBeVisible();
    const before = await measure(page);

    await playCards(page, ["5 of hearts"]);
    await expect(line).toHaveText("Bot 15 for 2");
    await expect(line).toBeVisible();
    expect(await measure(page)).toStrictEqual(before);

    await playCards(page, ["6 of hearts"]);
    await expect(line).toHaveText("Count 22");
    expect(await measure(page)).toStrictEqual(before);
  });
}
