import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { InstallBanner } from "./InstallBanner";
import { installDismissedKey } from "../ui/installPrompt";

const meta = {
  component: InstallBanner,
  parameters: { layout: "fullscreen" },
  tags: ["autodocs"],
  title: "InstallBanner",
} satisfies Meta<typeof InstallBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OffersInstallWhenTheBrowserAllowsIt: Story = {
  beforeEach: () => {
    localStorage.removeItem(installDismissedKey);
    return () => localStorage.removeItem(installDismissedKey);
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body);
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
