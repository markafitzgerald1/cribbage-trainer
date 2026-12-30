import {
  DEALER,
  GO,
  type PeggingEvent,
  RESET,
  historyKey,
} from "../src/game/pegging";
import { LOSSES_KEY, openPlayHandAfter } from "./playLossesSetup";
import { type Page, expect, test } from "@playwright/test";
import {
  type ShardRowSpec,
  discardTwo,
  encodeShard,
  measureNoScroll,
  playCards,
  reviewRow,
} from "./playBotHandSetup";
import { applyViewportSize, requireBoundingBox } from "./layoutMeasurements";
import { COSTS_PER_POINT } from "../src/game/pegPolicyShard";
import { Rank } from "../src/game/Card";

const LARGEST_COST = 2060;
const TOUCH_TARGET = 44;
const NORMAL_TEXT = 1;
const DOUBLE_TEXT = 2;
const TEXT_ZOOMS = [NORMAL_TEXT, DOUBLE_TEXT];

const secondTurn: PeggingEvent[] = [Rank.TEN, Rank.KING];
const opening: PeggingEvent[] = [...secondTurn, Rank.FIVE];
// The player's rows: a king the bot never plays at no visible cost, then a dear two.
const rows: ShardRowSpec[] = [
  {
    history: 0,
    pick: Rank.TEN,
    ranks: [Rank.FIVE, Rank.TEN, Rank.JACK, Rank.QUEEN],
  },
  {
    history: historyKey(secondTurn),
    pick: Rank.FIVE,
    ranks: [Rank.FIVE, Rank.TEN, Rank.JACK, Rank.QUEEN].filter(
      (rank) => rank !== Rank.TEN,
    ),
  },
  {
    history: historyKey([...opening, Rank.TWO, GO, Rank.ACE, GO, GO, RESET]),
    pick: Rank.QUEEN,
    ranks: [Rank.JACK, Rank.QUEEN],
  },
  {
    costs: [LARGEST_COST, LARGEST_COST, 0, 0],
    history: historyKey([Rank.TEN]),
    pick: Rank.NINE,
    ranks: [Rank.ACE, Rank.TWO, Rank.NINE, Rank.KING],
  },
  {
    costs: [0, LARGEST_COST],
    history: historyKey(opening),
    pick: Rank.ACE,
    ranks: [Rank.ACE, Rank.TWO],
  },
];

// The strike has to cross its own card at every text size, and nothing may overflow.
const findReviewFaults = (panel: HTMLElement, zooms: readonly number[]) => {
  const faults = zooms.flatMap((zoom) => {
    panel.style.fontSize = `${zoom}em`;
    const struck = [...panel.querySelectorAll("section span")].filter(
      (span) => getComputedStyle(span, "::after").position === "absolute",
    );
    const offCard = struck.filter((span) => {
      const card = span.querySelector("div")?.parentElement as HTMLElement;
      const strike = getComputedStyle(span, "::after");
      // In a row opened by script, Chromium's first reading here can be 0.
      span.getBoundingClientRect();
      const top = span.getBoundingClientRect().top + parseFloat(strike.top);
      const { bottom, top: cardTop, width } = card.getBoundingClientRect();
      // Asked as what must hold, so a size that is not a number is a fault too.
      const crosses =
        top > cardTop && top < bottom && parseFloat(strike.width) >= width;
      return !crosses;
    });
    return [
      ...(struck.length === 1 ? [] : [`${struck.length} struck cards`]),
      ...(offCard.length === 0 ? [] : ["strike off its card"]),
      ...(panel.scrollWidth > panel.clientWidth ? ["sideways overflow"] : []),
    ].map((fault) => `${fault} at text zoom ${zoom}`);
  });
  panel.style.fontSize = "";
  return faults;
};

// The table has its own line, and the play and the cards held sit below it.
const findBreakFaults = (panel: HTMLElement, zooms: readonly number[]) => {
  const choices = [...panel.querySelectorAll("section li span > span")].filter(
    (span) => /^You (?:led|played)/u.test(span.textContent),
  );
  const faults = zooms.flatMap((zoom) => {
    panel.style.fontSize = `${zoom}em`;
    return choices.flatMap((span) => {
      const line = span.parentElement as HTMLElement;
      const table = line.previousElementSibling as Element;
      // As above, a first reading can be 0, and a row with no boxes must fail.
      table.getBoundingClientRect();
      const { bottom, height } = table.getBoundingClientRect();
      return height > 0 && line.getBoundingClientRect().top >= bottom
        ? []
        : [`play beside the table at text zoom ${zoom}`];
    });
  });
  panel.style.fontSize = "";
  return choices.length === 0 ? ["no plays"] : faults;
};

// Asked of the suit, as the mouse is over a card's own marks and not its wrapper.
const cardCursors = (panel: HTMLElement) => [
  ...new Set(
    [...panel.querySelectorAll("[class*='mini'] svg")]
      .map(
        (suit) =>
          `${suit.closest("summary") === null ? "card" : "control"} ${getComputedStyle(suit).cursor}`,
      )
      .sort(),
  ),
];

const expectReviewFits = async (
  page: Page,
  viewport: { readonly height: number; readonly width: number },
) => {
  await applyViewportSize(page, viewport);
  const panel = page.getByRole("region", { name: "Hand complete" });
  // A folded row has no size, so nothing inside it could be found at fault.
  await panel.locator("li > details").evaluateAll((folded) => {
    folded.forEach((row) => row.setAttribute("open", ""));
  });
  expect(await panel.evaluate(findReviewFaults, TEXT_ZOOMS)).toStrictEqual([]);
  expect(await panel.evaluate(findBreakFaults, TEXT_ZOOMS)).toStrictEqual([]);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
};

const EARLIER_HAND = { discard: 1, id: "earlier", pegging: null };

const readStored = (page: Page, storageKey: string) =>
  page.evaluate(
    (key) => JSON.parse(String(localStorage.getItem(key))) as unknown,
    storageKey,
  );

const dealReviewedHand = (page: Page) =>
  // An earlier hand with a play not rated gives the averages their longest text.
  openPlayHandAfter(page, [EARLIER_HAND], {
    botSpec: "5D,10D,JD,QD,8S,2H",
    playerSeat: DEALER,
    playerSpec: "AC,2C,9C,KC,3D,4D",
    shard: encodeShard(
      rows.map((row) => ({
        ...row,
        costs: row.costs ?? row.ranks.map(() => 0),
      })),
    ),
    starterSpec: "6D",
    viewport: { height: 640, width: 320 },
  });

const playReviewedHand = async (page: Page) => {
  await discardTwo(page, ["3 of diamonds", "4 of diamonds"]);
  await playCards(page, [
    "K of clubs",
    "2 of clubs",
    "A of clubs",
    "9 of clubs",
  ]);
};

const openReviewedHand = async (page: Page) => {
  await dealReviewedHand(page);
  await playReviewedHand(page);

  const review = reviewRow(page);
  await expect(review.locator("> summary")).toHaveText(/pegging lost 20\.60$/u);
  await review.locator("> summary").press("Enter");
  return page.getByRole("region", { name: "Pegging choices" });
};

test("the review shows every card held at each play, with one over 31 struck out", async ({
  page,
}) => {
  const pegging = await openReviewedHand(page);
  await pegging.locator("li summary").first().press("Enter");
  await expect(pegging).toContainText(
    "You played 2♣ from 9♣ (would pass 31) 2♣ A♣",
  );
  await expect(pegging).toContainText("lost 20.60, best A♣");
  // A name of its own would hide the position from a screen reader.
  await expect(pegging.locator("li summary").last()).toHaveAccessibleName(
    /count 25.*You played.*from.*would pass 31/u,
  );
  await expect(pegging.getByText("Crossed out: would pass 31.")).toHaveCount(1);

  await expect(
    page.getByRole("region", { name: "Recent hands against the bot" }),
  ).toContainText(/All 2.*1\.40.*20\.60.*\(1\srated\)/u);
  expect(await readStored(page, "costlyPlays/cribbage-trainer")).toMatchObject({
    items: [
      {
        before: "10D,KC,5D",
        best: ["A"],
        cost: LARGEST_COST / COSTS_PER_POINT,
        keep: "AC,2C,9C,KC",
        played: "2C",
        seat: "dealer",
      },
    ],
  });
  expect(await readStored(page, LOSSES_KEY)).toMatchObject({
    items: [EARLIER_HAND, { pegging: LARGEST_COST / COSTS_PER_POINT }],
  });

  await expectReviewFits(page, { height: 640, width: 320 });
  await expectReviewFits(page, { height: 740, width: 360 });
  await expectReviewFits(page, { height: 390, width: 844 });
});

test("the review folds every play to a line each, a costly one too", async ({
  page,
}) => {
  const pegging = await openReviewedHand(page);
  const plays = pegging.locator("li > details");
  const lines = plays.locator("> summary");
  await expect(lines).toHaveText([
    /^level with the best, but the bot never plays it.*→ count \d+You played K♣ from /u,
    /^lost 20\.60, best A♣.*→ count 25You played 2♣ from /u,
  ]);
  const botsChoice = pegging.getByText(
    "The bot plays 9 instead; any cost difference is too small to show.",
  );
  await expect(botsChoice).toBeHidden();
  await expect(plays.last()).not.toHaveAttribute("open");
  expect(
    await page
      .getByRole("region", { name: "Hand complete" })
      .evaluate(cardCursors),
  ).toStrictEqual(["card default", "control pointer"]);
  const { height } = await requireBoundingBox(lines.first());
  expect(height).toBeGreaterThanOrEqual(TOUCH_TARGET);

  await lines.first().press("Enter");
  await expect(botsChoice).toBeVisible();
  await expect(plays.last()).not.toHaveAttribute("open");
  await lines.last().press("Enter");
  await expect(plays.last()).toHaveAttribute("open");
});

test("the review keeps its explanation folded until asked", async ({
  page,
}) => {
  const pegging = await openReviewedHand(page);
  const explanation = pegging.locator("> details");
  const control = explanation.locator("summary");
  await expect(pegging.getByText(/^A cost is the pegging/u)).toBeHidden();
  expect((await requireBoundingBox(control)).height).toBeGreaterThanOrEqual(
    TOUCH_TARGET,
  );
  await control.press("Enter");
  await expect(pegging.getByText(/^A cost is the pegging/u)).toBeVisible();
  await expect(pegging.getByText(/^Percentages are/u)).toBeVisible();
  await expect(control).toBeFocused();
});

const findWideZooms = (list: HTMLElement, zooms: readonly number[]) => {
  const wide = zooms.filter((zoom) => {
    list.style.fontSize = `${zoom}em`;
    return list.scrollWidth > list.clientWidth;
  });
  list.style.fontSize = "";
  return wide;
};

test("a costly play joins the list of costliest plays, which fits a phone", async ({
  page,
}) => {
  await openReviewedHand(page);
  const list = page.getByText("Your costliest pegging plays").locator("..");
  await list.locator("> summary").press("Enter");
  const entry = list.getByRole("listitem");
  const detail = entry.locator("details > div");
  await expect(detail).toBeHidden();
  await entry.locator("summary").press("Enter");
  await expect(detail).toBeVisible();

  await expect(entry).toHaveText(
    /^20\.6020\.60 points lost · dealer.*bot 10♦ you K♣ bot 5♦ → count 25You played 2♣ from 9♣ 2♣ A♣→ best A♣$/u,
  );
  expect(await list.evaluate(findWideZooms, TEXT_ZOOMS)).toStrictEqual([]);
  const { regionOverflowX } = await measureNoScroll(page);
  expect(regionOverflowX).toBe(0);
});

test("a hand is still rated when the next one starts before its policy arrives", async ({
  page,
}) => {
  await dealReviewedHand(page);
  const release: (() => void)[] = [];
  const released = new Promise<void>((resolve) => {
    release.push(resolve);
  });
  // The bot has the other seat, so this is the player's own file, asked for by the review.
  await page.route(
    "**/pegging-policy-shards/**/dealer/*.bin.gz",
    async (route) => {
      await released;
      await route.fallback();
    },
    { times: 1 },
  );
  await playReviewedHand(page);
  await expect(reviewRow(page).locator("> summary")).toHaveText(
    /checking pegging$/u,
  );
  await page.getByRole("button", { exact: true, name: "Deal" }).click();
  const cards = page.getByRole("button", { name: /^Discard .+ of /u });
  await cards.nth(0).click();
  await cards.nth(1).click();
  await page.getByRole("button", { name: "Discard and cut" }).click();
  await expect(
    page.getByRole("list", { name: "Pegging history" }),
  ).toBeVisible();

  expect(await readStored(page, LOSSES_KEY)).toMatchObject({
    items: [EARLIER_HAND, { pegging: null }],
  });

  release.at(0)?.();

  await expect
    .poll(() => readStored(page, LOSSES_KEY))
    .toMatchObject({ items: [EARLIER_HAND, { pegging: 20.6 }] });
});
