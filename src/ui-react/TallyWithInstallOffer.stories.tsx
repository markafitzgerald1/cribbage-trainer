/* jscpd:ignore-start */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor } from "storybook/test";
import { SortOrder } from "../ui/SortOrder";
import { TallyWithInstallOffer } from "./TallyWithInstallOffer";
import { discardTallySummary } from "./discardTally.test.common";
import { installDismissedKey } from "../ui/installPrompt";
/* jscpd:ignore-end */

const meta = {
  args: {
    analyticsChoice: { consented: false, needsPolicyUpdateChoice: false },
    isPracticeDrill: false,
    onStartAutoDrill: null,
    onStartDrill: null,
    sortOrder: SortOrder.Descending,
    summary: discardTallySummary(),
  },
  component: TallyWithInstallOffer,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  title: "TallyWithInstallOffer",
} satisfies Meta<typeof TallyWithInstallOffer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OffersInstallWhenTheBrowserAllowsIt: Story = {
  beforeEach: () => {
    localStorage.removeItem(installDismissedKey);
    return () => localStorage.removeItem(installDismissedKey);
  },
  play: async ({ canvas }) => {
    const event = Object.assign(new Event("beforeinstallprompt"), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: "dismissed" as const }),
    });
    window.dispatchEvent(event);
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Install" })).toBeTruthy(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Not now" }));
    await waitFor(() =>
      expect(canvas.queryByRole("button", { name: "Install" })).toBeNull(),
    );
  },
};
