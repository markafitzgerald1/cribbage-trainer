import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { PlayUnavailable } from "./PlayUnavailable";

const meta = {
  args: { onReturn: fn() },
  component: PlayUnavailable,
  title: "PlayUnavailable",
} satisfies Meta<typeof PlayUnavailable>;

export default meta;

export const ReturnAfterLoadFailure: StoryObj<typeof meta> = {
  play: async ({ args, canvasElement }) => {
    const back = within(canvasElement).getByRole("button", {
      name: "Back to trainer",
    });

    await userEvent.tab();

    await expect(back).toHaveFocus();

    await userEvent.keyboard("{Enter}");

    await expect(args.onReturn).toHaveBeenCalledTimes(1);
  },
};
