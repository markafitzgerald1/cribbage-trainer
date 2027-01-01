import { type Meta, type StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { HISTORY_UNSAVED_NOTICE } from "../ui/recordedHistory";
import { LiveRegions } from "./LiveRegions";

const meta = {
  component: LiveRegions,
} satisfies Meta<typeof LiveRegions>;

export default meta;

type Story = StoryObj<typeof meta>;

export const LoadFailed: Story = {
  args: {
    alertText: "The analysis failed to load. Retry is available.",
    isHistoryUnsaved: false,
    statusText: "",
  },
  play: async ({ args, canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent(
      args.alertText,
    );
  },
};

export const HistoryNotSaved: Story = {
  args: {
    alertText: "",
    isHistoryUnsaved: true,
    statusText: "",
  },
  play: async ({ canvas }) => {
    await expect(
      await canvas.findByText(HISTORY_UNSAVED_NOTICE),
    ).toBeInTheDocument();
  },
};
