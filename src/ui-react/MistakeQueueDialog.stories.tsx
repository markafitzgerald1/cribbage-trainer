/* jscpd:ignore-start */
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  RECORDED_MISTAKE,
  RECORDED_OPTIMAL,
} from "./discardTallyNoise.test.common";
import {
  clickStoryButtonExpectingCall,
  expectStoryTextVisible,
  playStoryEscape,
  selectStoryRadioOption,
} from "./stories.common";
import { expect, fn, within } from "storybook/test";
import { MistakeQueueDialog } from "./MistakeQueueDialog";
import dialogFixtures from "./MistakeQueueDialog.test.common";
/* jscpd:ignore-end */

const sampleTally = dialogFixtures.createSampleMistakeTally();
const allMasteredTally = dialogFixtures.createAllMasteredTally();
const emptyMistakeTally = dialogFixtures.createEmptyMistakeTally();

const meta: Meta<typeof MistakeQueueDialog> = {
  args: {
    initialQuantileFilter: "all",
    initialRoleFilter: "all",
    initialSortOrder: "priority",
    initialStatusFilter: "active",
    onClose: fn(),
    onStartAutoDrill: fn(),
    onStartDrill: fn(),
    show: true,
    tally: sampleTally,
  },
  component: MistakeQueueDialog,
  tags: ["autodocs"],
  title: "MistakeQueueDialog",
};

export default meta;
type QueueStory = StoryObj<typeof meta>;

export const DefaultOpen: QueueStory = {
  play: async ({ canvasElement }) => {
    await expectStoryTextVisible(canvasElement, "Practice queue");
    await selectStoryRadioOption(canvasElement, "Highest loss");
    await selectStoryRadioOption(canvasElement, "Priority");
  },
};

export const FilterByRole: QueueStory = {
  play: async ({ canvasElement }) => {
    await selectStoryRadioOption(canvasElement, "Dealer");
  },
};

export const FilterByStatus: QueueStory = {
  play: async ({ canvasElement }) => {
    await selectStoryRadioOption(canvasElement, "Mastered");
  },
};

export const FilterByQuantile: QueueStory = {
  args: {
    initialStatusFilter: "all",
  },
  play: async ({ canvasElement }) => {
    await selectStoryRadioOption(canvasElement, /^High severity/u);
  },
};

export const AllMasteredEmptyState: QueueStory = {
  args: {
    tally: allMasteredTally,
  },
  play: async ({ canvasElement }) => {
    await expectStoryTextVisible(canvasElement, "All mistake hands mastered!");
  },
};

export const EmptyQueueNotice: QueueStory = {
  args: {
    tally: emptyMistakeTally,
  },
  play: async ({ canvasElement }) => {
    await expectStoryTextVisible(
      canvasElement,
      /No mistake hands recorded yet/iu,
    );
  },
};

export const DismissWithEscape: QueueStory = {
  play: playStoryEscape,
};

export const StartDrillFromCard: QueueStory = {
  play: async ({ args, canvasElement }) => {
    within(canvasElement)
      .getAllByRole("button", { name: "Practice this" })[0]
      ?.click();

    await expect(args.onStartDrill).toHaveBeenCalledTimes(1);

    await clickStoryButtonExpectingCall(
      canvasElement,
      "Start drill",
      args.onStartAutoDrill,
    );
  },
};

export const BrowseByDecisionTime: QueueStory = {
  args: {
    tally: {
      ...sampleTally,
      records: [
        { ...RECORDED_OPTIMAL, decisionActiveMs: 12600 },
        { ...RECORDED_MISTAKE, decisionActiveMs: 0 },
      ],
    },
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByText("Decision time: 12.6 s")).toBeNull();

    await selectStoryRadioOption(canvasElement, "Longest time");

    await expect(
      canvas.getAllByText(/^Decision time/u).map((badge) => badge.textContent),
    ).toStrictEqual(["Decision time: 12.6 s", "Decision time: 0.0 s"]);
    await expect(canvas.getAllByText("Best choice")).toHaveLength(1);
  },
};
