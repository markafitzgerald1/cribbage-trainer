import {
  FIRST_CHOICE,
  SECOND_CHOICE,
  costedNeverShard,
  costedShard,
  firstMenu,
  policyRow,
  policyShardAt,
  reviewedHand,
  secondMenu,
} from "../game/botHand.test.common";
import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { HandReview } from "./HandReview";
import { SortOrder } from "../ui/SortOrder";
import { loadTable as loadCribTable } from "../game/expectedCribPointsTableLoader";
import { loadTable as loadPlayTable } from "../game/expectedPlayPointsTableLoader";
import { playLossesKey } from "../ui/playLosses";

const lookupWith = (firstCounts: readonly number[]) => () =>
  policyShardAt([
    [FIRST_CHOICE, policyRow(firstMenu, firstCounts)],
    [SECOND_CHOICE, policyRow(secondMenu, [250, 750])],
  ]);

const lookupCosts = () => costedNeverShard;

const meta = {
  args: {
    hand: reviewedHand,
    sortOrder: SortOrder.Descending,
    tryId: "story",
  },
  // In the app the bot's own discard has already loaded both.
  beforeEach: async () => {
    await Promise.all([loadCribTable(), loadPlayTable()]);
  },
  component: HandReview,
  title: "HandReview",
} satisfies Meta<typeof HandReview>;

export default meta;
type Story = StoryObj<typeof meta>;

const openReview = async (canvas: StoryContext["canvas"], settled: RegExp) =>
  userEvent.click(await canvas.findByText(settled));

// Every row starts folded, so what a row holds is hidden until it is opened.
const openRows = (canvasElement: HTMLElement) =>
  canvasElement.querySelectorAll("li > details").forEach((row) => {
    row.setAttribute("open", "");
  });

const showReview = (
  firstCounts: readonly number[],
  settled: RegExp,
  shown: readonly (RegExp | string)[],
): Story => ({
  args: { lookup: lookupWith(firstCounts) },
  play: async ({ canvas, canvasElement }) => {
    await openReview(canvas, settled);
    openRows(canvasElement);
    // The averages table above the review can say the same words.
    const averages = canvas.queryByRole("region", {
      name: "Recent hands against the bot",
    });
    await Promise.all(
      shown.map(async (text) => {
        const matches = canvas
          .getAllByText(text)
          .filter((element) => !averages?.contains(element));

        await expect(matches).toHaveLength(1);
        await expect(matches[0]).toBeVisible();
      }),
    );
  },
});

export const PeggedAsTheBotMight: Story = showReview(
  [0, 3, 200, 797],
  /^Review: discard within noise, pegged as the bot might$/u,
  ["the bot plays it 80%", /^Within noise: /u],
);

export const MarksThePlayedRank: Story = {
  args: { lookup: lookupWith([0, 3, 200, 797]) },
  play: async ({ canvas }) => {
    await openReview(canvas, /as the bot might$/u);
    await userEvent.click(canvas.getByText("the bot plays it 80%"));

    await expect(canvas.getByText("J: 80%")).toBeVisible();
    await expect(canvas.getByText("J: 80%")).toHaveStyle({ fontWeight: "700" });
    await expect(canvas.getByText("9: 20%")).not.toHaveStyle({
      fontWeight: "700",
    });
  },
};

export const PlayTheBotNeverMakes: Story = showReview(
  [1000, 0, 0, 0],
  /1 play the bot never/u,
  ["The bot never makes this play.", "not rated"],
);

export const CostOfEachPlay: Story = {
  args: { lookup: lookupCosts },
  play: async ({ canvas, canvasElement }) => {
    await openReview(canvas, /pegging lost 0\.80$/u);
    openRows(canvasElement);

    await expect(
      canvas.getByText("The bot never makes this play."),
    ).toBeVisible();
    await expect(canvas.getByText("Probably worse (0.18)")).toBeVisible();
    await expect(canvas.getByText("A: 0.00, 100%")).toBeVisible();
    await expect(canvas.getByText("9: 0.00")).toBeVisible();
    await expect(canvas.getByText(/^How these figures/u)).toBeVisible();
    await expect(canvas.getByText("J: 0.62, 0%")).toHaveStyle({
      fontWeight: "700",
    });
    await expect(canvas.getByText("A: 0.00, 100%")).not.toHaveStyle({
      fontWeight: "700",
    });
  },
};

export const NamesTheBotsPlayAtNoCost: Story = {
  args: { lookup: () => costedShard([0, 0, 1000, 0], [31, 9, 0, 0]) },
  play: async ({ canvas }) => {
    await openReview(canvas, /^Review: /u);
    const botsChoice = await canvas.findByText(/^The bot plays 9 instead; /u);

    await expect(botsChoice).not.toBeVisible();

    await userEvent.click(canvas.getByText("level with the best"));

    await expect(botsChoice).toBeVisible();
  },
};

export const AverageOverRecentHands: Story = {
  args: { lookup: lookupCosts },
  beforeEach: () => {
    const forget = () => localStorage.removeItem(playLossesKey);
    localStorage.setItem(
      playLossesKey,
      JSON.stringify({
        items: [
          { discard: 0.24, id: "first", pegging: 0.4 },
          { discard: 0, id: "second", pegging: null },
        ],
        version: 1,
      }),
    );
    return forget;
  },
  play: async ({ canvas }) => {
    await openReview(canvas, /^Review: .*0\.80$/u);
    const recent = canvas.getByRole("region", {
      name: "Recent hands against the bot",
    });

    await expect(recent).toHaveTextContent(/All 3.*0\.08.*0\.60/u);
  },
};

export const OpensTheTrainer: Story = {
  args: {
    lookup: lookupCosts,
    onOpenTrainer: fn(),
    reportEvent: fn(),
  },
  play: async ({ args, canvas }) => {
    await openReview(canvas, /pegging lost 0\.80$/u);
    const link = canvas.getByRole("link", {
      name: "Compare every discard in the discard trainer",
    });
    await userEvent.click(link);

    await expect(args.onOpenTrainer).toHaveBeenCalledWith(link);

    const details = { seat: "dealer", tryId: "story" };

    await expect(args.reportEvent).toHaveBeenCalledWith(
      "play_review_opened",
      details,
    );
    await expect(args.reportEvent).toHaveBeenLastCalledWith(
      "play_trainer_opened",
      details,
    );
  },
};

export const PolicyNotAvailable: Story = {
  args: { lookup: () => null },
  play: async ({ canvas }) => {
    await openReview(canvas, /pegging not available$/u);
    const requests = () => canvas.findByRole("button", { name: "Try again" });

    await userEvent.click(await requests());

    await expect(await requests()).toHaveFocus();
  },
};
