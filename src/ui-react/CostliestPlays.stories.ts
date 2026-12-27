import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";
import {
  largeCost,
  smallCost,
  storeCostlyPlays,
} from "../ui/costlyPlays.test.common";
import { CostliestPlays } from "./CostliestPlays";
import { SortOrder } from "../ui/SortOrder";
import { costlyPlaysKey } from "../ui/costlyPlays";

const openList = (canvas: StoryContext["canvas"]) =>
  userEvent.click(canvas.getByText("Your costliest pegging plays"));

const meta = {
  args: { sortOrder: SortOrder.Descending },
  component: CostliestPlays,
  title: "CostliestPlays",
} satisfies Meta<typeof CostliestPlays>;

export default meta;
type Story = StoryObj<typeof meta>;

export const LargestCostFirst: Story = {
  beforeEach: () => {
    storeCostlyPlays([smallCost, largeCost]);
  },
  play: async ({ canvas }) => {
    await openList(canvas);
    const plays = await canvas.findAllByRole("listitem");

    await expect(plays).toHaveLength(2);
    await expect(plays.at(0)).toHaveTextContent("2.06 points lost");
  },
};

export const NothingRecorded: Story = {
  beforeEach: () => {
    localStorage.removeItem(costlyPlaysKey);
  },
  play: async ({ canvas }) => {
    await openList(canvas);

    await expect(canvas.getByText(/^None yet/u)).toBeVisible();
  },
};
