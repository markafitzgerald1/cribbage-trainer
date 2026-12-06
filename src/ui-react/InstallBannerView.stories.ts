import type { Meta, StoryObj } from "@storybook/react-vite";
import { InstallBannerView } from "./InstallBannerView";

const meta = {
  component: InstallBannerView,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  title: "InstallBannerView",
} satisfies Meta<typeof InstallBannerView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Native: Story = {
  args: {
    onDismiss: () => null,
    onInstall: () => null,
    showsIosSteps: false,
    showsMenuSteps: false,
  },
};

export const Ios: Story = {
  args: {
    onDismiss: () => null,
    onInstall: null,
    showsIosSteps: true,
    showsMenuSteps: false,
  },
};

export const AndroidMenu: Story = {
  args: {
    onDismiss: () => null,
    onInstall: null,
    showsIosSteps: false,
    showsMenuSteps: true,
  },
};
