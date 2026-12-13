import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { TrainerEntry } from "./TrainerEntry";

const meta = {
  args: {
    generateRandomNumber: () => 0,
    loadGoogleAnalytics: fn(),
    trackEvent: fn(),
  },
  component: TrainerEntry,
  title: "TrainerEntry",
} satisfies Meta<typeof TrainerEntry>;

export default meta;

export const ReturnFromPlay: StoryObj<typeof meta> = {
  beforeEach: () => {
    const previousUrl = window.location.href;
    const previousState = window.history.state as unknown;
    const playUrl = new URL(previousUrl);
    playUrl.searchParams.set("play", "1");
    window.history.replaceState(previousState, "", playUrl);
    return () => window.history.replaceState(previousState, "", previousUrl);
  },
  play: async ({ canvas, userEvent }) => {
    const back = await canvas.findByRole("button", { name: "Back to trainer" });
    await userEvent.click(back);

    await expect(
      canvas.getByRole("heading", { name: "Cribbage Trainer" }),
    ).toHaveFocus();
  },
};
