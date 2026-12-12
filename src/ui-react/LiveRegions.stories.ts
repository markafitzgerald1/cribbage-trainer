import { type Meta, type StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { LiveRegions } from "./LiveRegions";

const meta = {
  component: LiveRegions,
} satisfies Meta<typeof LiveRegions>;

export default meta;

type Story = StoryObj<typeof meta>;

export const LoadFailed: Story = {
  args: {
    alertText: "The analysis failed to load. Retry is available.",
    statusText: "",
  },
  play: async ({ args, canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent(
      args.alertText,
    );
  },
};
