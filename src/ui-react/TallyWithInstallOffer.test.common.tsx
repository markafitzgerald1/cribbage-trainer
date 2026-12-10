/* jscpd:ignore-start */
import {
  type InstallPromptEvent,
  forgetInstallEvent,
} from "../ui/installPrompt";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { expect, jest } from "@jest/globals";
import { SortOrder } from "../ui/SortOrder";
import { TallyWithInstallOffer } from "./TallyWithInstallOffer";
import { discardTallySummary } from "./discardTally.test.common";
/* jscpd:ignore-end */

export const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
export const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
export const IPAD_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
export const DESKTOP_SAFARI = IPAD_SAFARI;
export const IPHONE_WEBVIEW =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
export const TOUCH_MAC_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
export const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
export const ANDROID_SAMSUNG =
  "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
export const ANDROID_WEBVIEW =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36";
export const ANDROID_OREO_CHROME =
  "Mozilla/5.0 (Linux; Android 8.0.0; Pixel 2 Build/OPR1.170623.027) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.193 Mobile Safari/537.36";
export const androidChromeWith = (token: string) =>
  `Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 ${token} Mobile Safari/537.36`;
export const appleHandsetWith = (tokens: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tokens} Mobile/15E148`;
export const ANDROID_FIREFOX =
  "Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0";

export interface Environment {
  readonly maxTouchPoints?: number;
  readonly standalone?: boolean;
  readonly relatedApps?: (() => Promise<readonly unknown[]>) | null;
  readonly standaloneDisplay?: boolean;
  readonly userAgent: string;
}

export const setEnvironment = ({
  maxTouchPoints = 0,
  standalone = false,
  relatedApps = null,
  standaloneDisplay = false,
  userAgent,
}: Environment) => {
  cleanup();
  jest.restoreAllMocks();
  localStorage.clear();
  forgetInstallEvent();
  Object.defineProperty(navigator, "userAgent", {
    configurable: true,
    value: userAgent,
  });
  Object.defineProperty(navigator, "maxTouchPoints", {
    configurable: true,
    value: maxTouchPoints,
  });
  Object.defineProperty(navigator, "getInstalledRelatedApps", {
    configurable: true,
    value: relatedApps,
  });
  Object.defineProperty(navigator, "standalone", {
    configurable: true,
    value: standalone,
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: standaloneDisplay && query === "(display-mode: standalone)",
    }),
  });
};

export const fireInstallPrompt = (
  outcome: "accepted" | "dismissed" | "unavailable",
) => {
  const prompt = jest.fn(() =>
    outcome === "unavailable"
      ? Promise.reject(new Error("no prompt"))
      : Promise.resolve(),
  );
  const event: InstallPromptEvent = Object.assign(
    new Event("beforeinstallprompt", { cancelable: true }),
    {
      prompt,
      userChoice:
        outcome === "unavailable"
          ? Promise.resolve({ outcome: "accepted" as const })
          : Promise.resolve({
              outcome:
                outcome === "accepted"
                  ? ("accepted" as const)
                  : ("dismissed" as const),
            }),
    },
  );
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
};

export const clickButton = async (name: string, clicks = 1) => {
  await act(async () => {
    const button = screen.getByRole("button", { name });
    Array.from({ length: clicks }).forEach(() => fireEvent.click(button));
    await Promise.resolve();
  });
};

export interface OfferOverrides {
  readonly consented?: boolean | null;
  readonly decisions?: number;
  readonly isPracticeDrill?: boolean;
  readonly needsPolicyUpdateChoice?: boolean;
  readonly skippedHands?: number;
}

export const offer = ({
  decisions = 1,
  isPracticeDrill = false,
  skippedHands = 0,
  consented = false,
  needsPolicyUpdateChoice = false,
}: OfferOverrides = {}) => (
  <TallyWithInstallOffer
    analyticsChoice={{ consented, needsPolicyUpdateChoice }}
    isPracticeDrill={isPracticeDrill}
    onStartAutoDrill={null}
    onStartDrill={null}
    sortOrder={SortOrder.Descending}
    summary={discardTallySummary({ decisions, skippedHands })}
  />
);

export const mount = (environment: Environment) => {
  setEnvironment(environment);
  return render(offer());
};

export const expectNoBanner = () => {
  expect(screen.queryByRole("region")).toBeNull();
};

export const expectStepsOnly = (steps: RegExp) => {
  expect(screen.getByText(steps)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
};

export const declineAndRevisit = async (
  environment: Environment,
  offerInstall = false,
) => {
  const first = mount(environment);
  if (offerInstall) {
    fireInstallPrompt("accepted");
  }
  await clickButton("Not now");
  expectNoBanner();
  first.unmount();
  render(offer());
};

export const installApp = () => {
  act(() => {
    window.dispatchEvent(new Event("appinstalled"));
  });
};

export const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

export const expectInstallOffered = () => {
  expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
};

export const expectInstallInsteadOfMenuSteps = () => {
  expect(screen.queryByText(/Install app/u)).toBeNull();

  expectInstallOffered();
};

export const desktop = { userAgent: DESKTOP_SAFARI };

export const NOT_INSTALLED_PHONE = {
  relatedApps: () => Promise.resolve([]),
  userAgent: ANDROID_CHROME,
};
