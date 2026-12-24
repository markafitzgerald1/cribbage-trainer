import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";
import { CribRole } from "../game/expectedCribPoints";
import { HeldDiscardScorer } from "./HeldDiscardScorer";
import { SortOrder } from "../ui/SortOrder";
import { dealHand } from "../game/dealHand";

const cards = dealHand(() => 0).map((card, index) => ({
  ...card,
  kept: index > 1,
}));

const meta = {
  component: HeldDiscardScorer,
} satisfies Meta<typeof HeldDiscardScorer>;

export default meta;

export const ScoresWithoutDrawing: StoryObj<typeof meta> = {
  args: {
    choice: {
      attempt: 0,
      captureKey: "story",
      cards,
      cribRole: CribRole.Dealer,
      decisionActiveMs: null,
      discardKey: "story",
      handId: "story",
      handKey: "story",
      sortOrder: SortOrder.DealOrder,
    },
    onScored: fn(),
  },
  play: async ({ args, canvasElement }) => {
    await waitFor(async () => {
      await expect(args.onScored).toHaveBeenCalled();
    });

    await expect(canvasElement).toBeEmptyDOMElement();
  },
};
