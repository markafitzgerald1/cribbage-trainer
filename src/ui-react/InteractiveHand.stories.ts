/* jscpd:ignore-start */
import { CARDS, Rank, Suit, createCard } from "../game/Card";
import {
  type Meta,
  SORT_ORDER_NAMES,
  SortOrder,
  type StoryObj,
  createArgTypes,
  toDealtCards,
} from "./stories.common";
/* jscpd:ignore-end */
import { basePanelArgs, sampleVerdict } from "./PracticeDrillPanel.test.common";
import { expect, within } from "storybook/test";
import { CribRole } from "../game/expectedCribPoints";
import { InteractiveHand } from "./InteractiveHand";
import type { UncountedReason } from "./uncountedReason";

const meta = {
  argTypes: createArgTypes("sortOrder", SORT_ORDER_NAMES),
  component: InteractiveHand,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "InteractiveHand",
} satisfies Meta<typeof InteractiveHand>;

export default meta;
type Story = StoryObj<typeof meta>;

const SAMPLE_HAND = [
  CARDS.JACK,
  CARDS.FIVE,
  createCard(Rank.JACK, Suit.DIAMONDS),
  CARDS.ACE,
  CARDS.FOUR,
  CARDS.QUEEN,
];

function createStory(sortOrder: SortOrder): Story {
  return {
    args: {
      cribRole: CribRole.Dealer,
      dealtCards: toDealtCards(SAMPLE_HAND),
      onCardChange: () => null,
      onDeal: () => null,
      onEnterCards: () => null,
      onSortOrderChange: () => null,
      sortOrder,
    },
  };
}

export const JackFiveJackAceFourQueenDealOrder = createStory(
  SortOrder.DealOrder,
);
export const JackFiveJackAceFourQueenDescending = createStory(
  SortOrder.Descending,
);
export const JackFiveJackAceFourQueenAscending = createStory(
  SortOrder.Ascending,
);

const drillStory = (drill: ReturnType<typeof basePanelArgs>): Story => ({
  args: { ...createStory(SortOrder.DealOrder).args, practiceDrill: drill },
});

export const WithPracticeDrillChoosing = {
  ...drillStory(basePanelArgs({ phase: "choosing" })),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole("region", { name: "Practice drill" }),
    ).toBeVisible();

    const handActions = canvas.queryAllByRole("button", {
      name: /^(?:Deal|Enter cards)$/u,
    });

    await expect(handActions).toHaveLength(0);
  },
};

export const WithPracticeDrillVerdict = drillStory(
  basePanelArgs({ phase: "revealed", verdict: sampleVerdict() }),
);

const uncountedStory = (uncountedReason: UncountedReason): Story => ({
  args: { ...createStory(SortOrder.DealOrder).args, uncountedReason },
});

export const NotCountedLinkedHand = uncountedStory("linked");
export const NotCountedSeededHand = uncountedStory("seeded");
export const NotCountedEnteredHand = uncountedStory("entered");
export const NotCountedRestoredHand = uncountedStory("restored");
export const NotCountedRevisedHand = uncountedStory("revised");
export const NotCountedDecidedHand = uncountedStory("decided");
export const NotCountedDrillHand = uncountedStory("drill");

export const WithDecisionTime: Story = {
  args: {
    ...createStory(SortOrder.DealOrder).args,
    dealtCards: toDealtCards(SAMPLE_HAND, [0, 1]),
    decisionActiveMs: 4200,
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByRole("checkbox", { checked: true }),
    ).toHaveLength(4);
    await expect(
      within(canvasElement).getByText("Decided in 4.2 s"),
    ).toBeVisible();
  },
};
