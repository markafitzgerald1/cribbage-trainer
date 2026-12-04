import type { Meta, StoryObj } from "./stories.common";
import { expect, fn, within } from "storybook/test";
import { SCORE_COLUMN_NAMES } from "./analysisSpeech";
import type { TrackEvent } from "../ui/trackEvent";
import { Trainer } from "./Trainer";
import { clearAnalyticsChoice } from "../ui/analyticsConsent";
import { getInitialProps } from "../ui/getInitialProps";

const trackEvent = fn<TrackEvent>();

const meta = {
  args: {
    ...getInitialProps("?hand=AH,2H,3H,4H,5H,6H&role=dealer&discard=AH,2H"),
    generateRandomNumber: Math.random,
    loadGoogleAnalytics: () => null,
    trackEvent,
  },
  component: Trainer,
  parameters: { layout: "fullscreen" },
  title: "Trainer/Analysis sort",
} satisfies Meta<typeof Trainer>;

export default meta;

export const SortByHandAndCrib = {
  beforeEach: () => {
    clearAnalyticsChoice();
  },
  play: async ({ canvasElement, userEvent }) => {
    const canvas = within(canvasElement);
    const sort = await canvas.findByRole(
      "button",
      { name: /^H\+C:/u },
      { timeout: 10000 },
    );
    await userEvent.click(sort);

    await expect(
      canvas.getByRole("columnheader", { name: SCORE_COLUMN_NAMES.show }),
    ).toHaveAttribute("aria-sort", "descending");
    await expect(trackEvent.mock.lastCall).toMatchObject([
      { analysisSortConsented: false },
      "analysis_sorted",
      { analysisOrder: "descending", analysisSort: "show" },
    ]);
  },
} satisfies StoryObj<typeof meta>;
