/* jscpd:ignore-start */
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { installDismissedKey, resetInstallState } from "../ui/installPrompt";
import { SortOrder } from "../ui/SortOrder";
import { TallyWithInstallOffer } from "./TallyWithInstallOffer";
import { discardTallySummary } from "./discardTally.test.common";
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

const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 9a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";

const forgetInstallState = () => {
  localStorage.removeItem(installDismissedKey);
  resetInstallState();
};

const startWithoutInstallState = () => {
  forgetInstallState();
  return forgetInstallState;
};

const offerInstall = () => {
  window.dispatchEvent(
    Object.assign(new Event("beforeinstallprompt"), {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: "dismissed" as const }),
    }),
  );
};

const installButtonIn = (canvas: HTMLElement) =>
  within(canvas).queryByRole("button", { name: "Install" });

const offerAndAwaitButton = async (canvasElement: HTMLElement) => {
  offerInstall();
  await waitFor(() => expect(installButtonIn(canvasElement)).toBeTruthy());
};

const awaitButtonGone = (canvasElement: HTMLElement) =>
  waitFor(() => expect(installButtonIn(canvasElement)).toBeNull());

export const OffersInstallWhenTheBrowserAllowsIt: Story = {
  beforeEach: startWithoutInstallState,
  play: async ({ canvas, canvasElement }) => {
    await offerAndAwaitButton(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Not now" }));
    await awaitButtonGone(canvasElement);
  },
};

export const WithdrawsTheOfferOnceTheAppIsInstalled: Story = {
  beforeEach: startWithoutInstallState,
  play: async ({ canvasElement }) => {
    await offerAndAwaitButton(canvasElement);
    window.dispatchEvent(new Event("appinstalled"));
    await awaitButtonGone(canvasElement);
  },
};

export const ShowsMenuStepsWhenNoInstalledAppIsFound: Story = {
  beforeEach: () => {
    const forget = startWithoutInstallState();
    Object.entries({
      getInstalledRelatedApps: () => Promise.resolve([]),
      userAgent: ANDROID_CHROME,
    }).forEach(([name, value]) => {
      Object.defineProperty(navigator, name, { configurable: true, value });
    });
    return () => {
      Reflect.deleteProperty(navigator, "userAgent");
      Reflect.deleteProperty(navigator, "getInstalledRelatedApps");
      forget();
    };
  },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(
        canvas.getByRole("region", { name: "Install Cribbage Trainer" }),
      ).toHaveTextContent("in the browser menu"),
    );
  },
};
