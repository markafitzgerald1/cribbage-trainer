import {
  GO,
  PONE,
  type PeggingEvent,
  RESET,
  historyKey,
} from "../src/game/pegging";
import { type Page, expect, test } from "@playwright/test";
import {
  type ShardRowSpec,
  discardTwo,
  encodeShard,
  expectBadgesClearOfIndexes,
  expectHandCompleteLayout,
  expectNoScrollAtPortrait,
  expectPlayTableOrder,
  expectReviewOpens,
  expectSortBesideSeat,
  openSeededPlayHand,
  playCards,
} from "./playBotHandSetup";
import { COSTS_PER_POINT } from "../src/game/pegPolicyShard";
import { Rank } from "../src/game/Card";
import { openPlayHandAfter } from "./playLossesSetup";
import { requireBoundingBox } from "./layoutMeasurements";

// The measured policy's largest cost, 20.60 points.
const LARGEST_COST = 2060;
const GO_CALLS = 6;
// Enough large losses to give the averages their longest text.
const earlierHands = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    discard: 15,
    id: `${index}`,
    pegging: index === 1 ? null : LARGEST_COST / COSTS_PER_POINT,
  }));
// The heels row from a jack cut plus a second row of averages scrolls a little.
// The maintainer accepted that rare case on PR 1165, so it is not covered here.
const AVERAGES_SHAPES = [
  {
    averages: /All 20.*14\.\d\d.*20\.60.*\(18\srated\)/u,
    earlier: 19,
    starterSpec: "JD",
  },
  {
    averages:
      /Last 20.*\(18\srated\).*All 21.*14\.\d\d.*20\.60.*\(19\srated\)/u,
    earlier: 20,
    starterSpec: "6D",
  },
];
const PORTRAIT_PHONE_VIEWPORT = { height: 800, width: 412 };

const eightCardGoRows = (): ShardRowSpec[] => {
  const throughReset: PeggingEvent[] = [
    Rank.TEN,
    Rank.KING,
    Rank.FOUR,
    GO,
    Rank.THREE,
    GO,
    Rank.TWO,
    GO,
    GO,
    RESET,
  ];
  // The last three rows are the player's own choices, which only the review reads.
  return [
    {
      history: historyKey([Rank.TEN]),
      pick: Rank.KING,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN, Rank.KING],
    },
    {
      history: historyKey(throughReset),
      pick: Rank.QUEEN,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN],
    },
    {
      history: historyKey([...throughReset, Rank.QUEEN, GO]),
      pick: Rank.NINE,
      ranks: [Rank.EIGHT, Rank.NINE],
    },
    {
      history: 0,
      pick: Rank.TEN,
      ranks: [Rank.TWO, Rank.THREE, Rank.FOUR, Rank.TEN],
    },
    {
      history: historyKey([Rank.TEN, Rank.KING]),
      pick: Rank.FOUR,
      ranks: [Rank.TWO, Rank.THREE, Rank.FOUR],
    },
    {
      history: historyKey([Rank.TEN, Rank.KING, Rank.FOUR, GO]),
      pick: Rank.TWO,
      ranks: [Rank.TWO, Rank.THREE],
    },
  ];
};

// Without the opening row that play is unrated, which makes the longest closed review.
const costedEightCardGoRows = () =>
  eightCardGoRows()
    .filter(({ history }) => history !== 0)
    .map((row) => ({
      ...row,
      costs: row.ranks.map((rank) => (rank === row.pick ? 0 : LARGEST_COST)),
    }));

const expectDealInView = async (page: Page) => {
  const dealBox = await requireBoundingBox(
    page.getByRole("button", { exact: true, name: "Deal" }),
  );
  expect(dealBox.y + dealBox.height).toBeLessThanOrEqual(
    PORTRAIT_PHONE_VIEWPORT.height,
  );
};

for (const { name, review, rows } of [
  {
    name: "without costs",
    review: {
      closed: /^Analysis: (?!checking).+, 1 play the bot never makes$/u,
      open: "the bot never plays it",
    },
    rows: eightCardGoRows(),
  },
  {
    name: "with costs",
    review: {
      closed:
        /^Analysis: (?!checking).+, pegging lost at least 20\.60, some plays not rated$/u,
      open: "lost 20.60",
    },
    rows: costedEightCardGoRows(),
  },
]) {
  for (const { averages, earlier, starterSpec } of AVERAGES_SHAPES) {
    test(`an eight-card play with go calls fits 412x800 portrait without scrolling, ${name}, after ${earlier} hands`, async ({
      page,
    }) => {
      await openPlayHandAfter(page, earlierHands(earlier), {
        botSpec: "8C,9C,QC,KC,AH,2H",
        playerSeat: PONE,
        playerSpec: "2C,3C,4C,10C,AD,2D",
        shard: encodeShard(rows),
        starterSpec,
        viewport: PORTRAIT_PHONE_VIEWPORT,
      });
      await discardTwo(page, ["A of diamonds", "2 of diamonds"]);

      await expect(page.locator("progress + span")).toHaveText("0");
      await playCards(page, ["10 of clubs", "4 of clubs", "3 of clubs"]);
      await expect(page.locator("progress + span")).toHaveText("27");
      await expectSortBesideSeat(page);
      await expectPlayTableOrder(page);
      await expectNoScrollAtPortrait(page);
      await playCards(page, ["2 of clubs"]);
      await expect(
        page.getByRole("region", { name: "Hand complete" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          exact: true,
          name: "2 of clubs: You 29 for 3 (run of 3); You go for 1",
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          exact: true,
          name: "8 of clubs: Count 27; Bot last card for 1",
        }),
      ).toBeVisible();
      await expect(
        page.getByText("Bot last card for 1", { exact: true }),
      ).toBeVisible();
      await expectHandCompleteLayout(page, review);
      await expectPlayTableOrder(page);
      await expectBadgesClearOfIndexes(page);

      await expect(
        page.getByRole("table", { name: "Points lost per hand" }),
      ).toContainText(averages);
      await expectDealInView(page);
      await expectNoScrollAtPortrait(page);
      await expectReviewOpens(page, review);
    });
  }
}

test("eight cards, six go calls and two resets fit 412x800 portrait without scrolling", async ({
  page,
}) => {
  await openSeededPlayHand(page, {
    botSpec: "KC,KD,KH,KS,4H,8H",
    playerSeat: PONE,
    playerSpec: "QC,7C,3C,QD,AD,2D",
    // Four kings leave the bot no choice, so it reads no row.
    shard: encodeShard(eightCardGoRows()),
    starterSpec: "6D",
    viewport: PORTRAIT_PHONE_VIEWPORT,
  });
  await discardTwo(page, ["A of diamonds", "2 of diamonds"]);
  await playCards(page, ["Q of clubs", "7 of clubs"]);
  await playCards(page, ["3 of clubs", "Q of diamonds"]);

  await expect(
    page.getByRole("region", { name: "Hand complete" }),
  ).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Pegging history" }).getByText("Go"),
  ).toHaveCount(GO_CALLS);
  await expectNoScrollAtPortrait(page);
});
