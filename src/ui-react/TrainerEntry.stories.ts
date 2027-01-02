import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { TrainerEntry } from "./TrainerEntry";
import { clearAnalyticsChoice } from "../ui/analyticsConsent";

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
    const back = await canvas.findByRole("button", {
      name: "Back to discard trainer",
    });
    await userEvent.click(back);

    await expect(
      canvas.getByRole("heading", { name: "Cribbage Trainer" }),
    ).toHaveFocus();
  },
};

const refuseWrite = () => {
  throw new DOMException("The quota is full.", "QuotaExceededError");
};

export const DeclineWithFullStorage: StoryObj<typeof meta> = {
  beforeEach: () => {
    clearAnalyticsChoice();
    return () => clearAnalyticsChoice();
  },
  play: async ({ canvas, userEvent }) => {
    const decline = await canvas.findByRole("button", { name: "Decline" });
    // The preview swaps localStorage for a plain object, so patch it, not Storage.
    const setItem = Reflect.get(localStorage, "setItem") as unknown;
    Reflect.set(localStorage, "setItem", refuseWrite);
    try {
      await userEvent.click(decline);

      await expect(
        canvas.getByText(/We couldn't save your choice\./u),
      ).toBeVisible();
    } finally {
      Reflect.set(localStorage, "setItem", setItem);
    }
  },
};
