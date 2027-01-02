import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  bigThrow,
  smallThrow,
  storeCostlyDiscards,
} from "../ui/costlyDiscards.test.common";
import { expect, userEvent } from "storybook/test";
import { CostliestDiscards } from "./CostliestDiscards";
import { SortOrder } from "../ui/SortOrder";

const meta = {
  args: { sortOrder: SortOrder.Descending },
  beforeEach: () => {
    storeCostlyDiscards([smallThrow, bigThrow]);
  },
  component: CostliestDiscards,
  title: "CostliestDiscards",
} satisfies Meta<typeof CostliestDiscards>;

export default meta;

export const LargestCostFirst: StoryObj<typeof meta> = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByText("Your costliest discards"));
    const entries = await canvas.findAllByRole("listitem");

    await expect(entries).toHaveLength(2);
    await expect(entries.at(0)).toHaveTextContent("4.20 points lost");
  },
};
