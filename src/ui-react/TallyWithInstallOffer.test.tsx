/* jscpd:ignore-start */
import {
  INSTALL_REOFFER_AFTER_MS,
  type InstallPromptEvent,
  installDismissedKey,
} from "../ui/installPrompt";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import { SortOrder } from "../ui/SortOrder";
import { TallyWithInstallOffer } from "./TallyWithInstallOffer";
import { discardTallySummary } from "./discardTally.test.common";
/* jscpd:ignore-end */

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
const IPAD_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const DESKTOP_SAFARI = IPAD_SAFARI;
const IPHONE_WEBVIEW =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const TOUCH_MAC_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const ANDROID_SAMSUNG =
  "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
const ANDROID_WEBVIEW =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36";
const ANDROID_OREO_CHROME =
  "Mozilla/5.0 (Linux; Android 8.0.0; Pixel 2 Build/OPR1.170623.027) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.6045.193 Mobile Safari/537.36";
const androidChromeWith = (token: string) =>
  `Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 ${token} Mobile Safari/537.36`;
const appleHandsetWith = (tokens: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${tokens} Mobile/15E148`;
const ANDROID_FIREFOX =
  "Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0";

interface Environment {
  readonly maxTouchPoints?: number;
  readonly standalone?: boolean;
  readonly relatedApps?: (() => Promise<readonly unknown[]>) | null;
  readonly standaloneDisplay?: boolean;
  readonly userAgent: string;
}

const setEnvironment = ({
  maxTouchPoints = 0,
  standalone = false,
  relatedApps = null,
  standaloneDisplay = false,
  userAgent,
}: Environment) => {
  cleanup();
  jest.restoreAllMocks();
  localStorage.clear();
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

const fireInstallPrompt = (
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

const clickButton = async (name: string, clicks = 1) => {
  await act(async () => {
    const button = screen.getByRole("button", { name });
    Array.from({ length: clicks }).forEach(() => fireEvent.click(button));
    await Promise.resolve();
  });
};

interface OfferOverrides {
  readonly consented?: boolean | null;
  readonly decisions?: number;
  readonly needsPolicyUpdateChoice?: boolean;
  readonly skippedHands?: number;
}

const offer = ({
  decisions = 1,
  skippedHands = 0,
  consented = false,
  needsPolicyUpdateChoice = false,
}: OfferOverrides = {}) => (
  <TallyWithInstallOffer
    analyticsChoice={{ consented, needsPolicyUpdateChoice }}
    onStartAutoDrill={null}
    onStartDrill={null}
    sortOrder={SortOrder.Descending}
    summary={discardTallySummary({ decisions, skippedHands })}
  />
);

const mount = (environment: Environment) => {
  setEnvironment(environment);
  return render(offer());
};

const expectNoBanner = () => {
  expect(screen.queryByRole("region")).toBeNull();
};

const expectStepsOnly = (steps: RegExp) => {
  expect(screen.getByText(steps)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Install" })).toBeNull();
};

const declineAndRevisit = async (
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

const installApp = () => {
  act(() => {
    window.dispatchEvent(new Event("appinstalled"));
  });
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

const expectInstallOffered = () => {
  expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
};

const desktop = { userAgent: DESKTOP_SAFARI };

describe("install banner", () => {
  it("installs through the browser's own prompt and stops asking", async () => {
    mount(desktop);
    const { event, prompt } = fireInstallPrompt("accepted");

    await clickButton("Install", 2);

    expect(event.defaultPrevented).toBe(true);
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(installDismissedKey)).toBeNull();

    expectNoBanner();
  });

  it.each([
    { button: "Install", outcome: "dismissed" as const },
    { button: "Install", outcome: "unavailable" as const },
    { button: "Not now", outcome: "accepted" as const },
  ])("remembers a decline made with $button", async ({ button, outcome }) => {
    mount(desktop);
    fireInstallPrompt(outcome);

    await clickButton(button);

    expect(localStorage.getItem(installDismissedKey)).not.toBeNull();
  });

  it("offers nothing to a later visit after Not now", async () => {
    await declineAndRevisit(desktop, true);

    fireInstallPrompt("accepted");

    expectNoBanner();
  });

  it.each([
    { offered: false, stored: -INSTALL_REOFFER_AFTER_MS + 1 },
    { offered: true, stored: -INSTALL_REOFFER_AFTER_MS },
    { offered: true, stored: Number.POSITIVE_INFINITY },
    { offered: true, stored: INSTALL_REOFFER_AFTER_MS },
  ])(
    "decides on a decline stored at $stored from now",
    ({ offered, stored }) => {
      mount(desktop);
      const now = 5 * INSTALL_REOFFER_AFTER_MS;
      const spy = jest.spyOn(Date, "now").mockReturnValue(now);
      try {
        localStorage.setItem(installDismissedKey, String(now + stored));
        fireInstallPrompt("accepted");
      } finally {
        spy.mockRestore();
      }

      expect(screen.queryByRole("button", { name: "Install" }) !== null).toBe(
        offered,
      );
    },
  );

  it("offers install when it cannot read the stored dismissal", () => {
    mount(desktop);
    const spy = jest
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("denied");
      });
    try {
      fireInstallPrompt("accepted");
    } finally {
      spy.mockRestore();
    }

    expectInstallOffered();
  });

  it("closes the banner when storage refuses to save the dismissal", async () => {
    mount(desktop);
    const spy = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("full");
      });
    try {
      fireInstallPrompt("accepted");
      await clickButton("Not now");
    } finally {
      spy.mockRestore();
    }

    expectNoBanner();
  });

  it("hides an install offer once the app is installed", () => {
    mount({ userAgent: DESKTOP_SAFARI });
    fireInstallPrompt("accepted");

    installApp();

    expectNoBanner();
  });

  it.each([
    { name: "the iOS steps", userAgent: IPHONE_SAFARI },
    { name: "the menu steps", userAgent: ANDROID_CHROME },
  ])("hides $name once the app is installed", ({ userAgent }) => {
    mount({ userAgent });

    installApp();

    expectNoBanner();
  });

  it.each([
    { name: "iPhone Safari", userAgent: IPHONE_SAFARI },
    { maxTouchPoints: 5, name: "iPad Safari", userAgent: IPAD_SAFARI },
  ])("explains Add to Home Screen on $name", async (environment) => {
    mount(environment);

    expectStepsOnly(/Add to Home Screen/u);

    await clickButton("Not now");

    expectNoBanner();
  });

  it("explains the browser menu on Android Chrome until it offers install", () => {
    mount({ userAgent: ANDROID_CHROME });

    expectStepsOnly(/Install app/u);

    fireInstallPrompt("accepted");

    expect(screen.queryByText(/Install app/u)).toBeNull();

    expectInstallOffered();
  });

  it("explains the browser menu on Android 8.0 Chrome", () => {
    mount({ userAgent: ANDROID_OREO_CHROME });

    expectStepsOnly(/Install app/u);
  });

  it.each([
    { name: "no tally", skippedHands: 0 },
    { name: "a tally of skipped hands only", skippedHands: 2 },
  ])(
    "keeps the install event until the first discard, with $name",
    ({ skippedHands }) => {
      setEnvironment({ userAgent: DESKTOP_SAFARI });
      const view = render(offer({ decisions: 0, skippedHands }));
      fireInstallPrompt("accepted");

      expectNoBanner();

      view.rerender(offer());

      expectInstallOffered();
    },
  );

  it.each([
    { consented: null, name: "a first answer", needsPolicyUpdateChoice: false },
    { consented: true, name: "a policy update", needsPolicyUpdateChoice: true },
  ])(
    "waits for $name before offering install",
    ({ consented, needsPolicyUpdateChoice }) => {
      setEnvironment({ userAgent: ANDROID_CHROME });
      const view = render(offer({ consented, needsPolicyUpdateChoice }));

      expectNoBanner();

      view.rerender(offer());

      expectStepsOnly(/Install app/u);
    },
  );

  it.each([
    {
      hint: false,
      name: "the app is installed",
      relatedApps: () => Promise.resolve([{ platform: "webapp" }]),
      userAgent: ANDROID_CHROME,
    },
    {
      hint: true,
      name: "it is not installed",
      relatedApps: () => Promise.resolve([]),
      userAgent: ANDROID_CHROME,
    },
    {
      hint: true,
      name: "the browser cannot answer",
      relatedApps: () => Promise.reject(new Error("not allowed")),
      userAgent: ANDROID_CHROME,
    },
    {
      hint: false,
      name: "the browser is not Android Chrome",
      relatedApps: () => Promise.resolve([]),
      userAgent: DESKTOP_SAFARI,
    },
  ])(
    "shows the menu hint ($hint) when $name",
    async ({ hint, relatedApps, userAgent }) => {
      mount({ relatedApps, userAgent });

      expectNoBanner();

      await settle();

      expect(screen.queryByText(/Install app/u) !== null).toBe(hint);
    },
  );

  it("stays hidden when the app is installed while the browser is still answering", async () => {
    mount({
      relatedApps: () => Promise.resolve([]),
      userAgent: ANDROID_CHROME,
    });

    installApp();
    await settle();

    expectNoBanner();
  });

  it("closes the menu hint on Not now and stays closed", async () => {
    await declineAndRevisit({ userAgent: ANDROID_CHROME });

    expectNoBanner();
  });

  it.each([
    { name: "desktop Safari", userAgent: DESKTOP_SAFARI },
    { name: "iPhone Chrome", userAgent: IPHONE_CHROME },
    { name: "Samsung Internet", userAgent: ANDROID_SAMSUNG },
    { name: "an Android web view", userAgent: ANDROID_WEBVIEW },
    { name: "Android Firefox", userAgent: ANDROID_FIREFOX },
    { name: "an iOS web view", userAgent: IPHONE_WEBVIEW },
    {
      name: "Edge on iOS",
      userAgent: appleHandsetWith("Version/18.0 EdgiOS/130.0 Safari/604.1"),
    },
    {
      name: "an iOS web view with Version/ alone",
      userAgent: appleHandsetWith("Version/18.0"),
    },
    {
      name: "an iOS browser with Safari/ alone",
      userAgent: appleHandsetWith("Focus/130.0 Safari/604.1"),
    },
    ...[
      "OPT/5.0",
      "Silk/126.3",
      "HuaweiBrowser/14.0",
      "MiuiBrowser/13.28",
      "FBAV/450.0",
      "Instagram 320.0",
      "Version/4.0",
    ].map((token) => ({
      name: `Android ${token}`,
      userAgent: androidChromeWith(token),
    })),
    {
      maxTouchPoints: 5,
      name: "Chrome on a touch Mac",
      userAgent: TOUCH_MAC_CHROME,
    },
  ])(
    "shows nothing on $name until the browser offers install",
    (environment) => {
      mount(environment);

      expectNoBanner();
    },
  );

  it.each([
    { name: "a standalone display", standaloneDisplay: true },
    { name: "iOS standalone", standalone: true },
  ])("shows nothing in $name", (flags) => {
    mount({ ...flags, userAgent: IPHONE_SAFARI });
    fireInstallPrompt("accepted");

    expectNoBanner();
  });

  it("stops listening once unmounted", () => {
    const view = mount(desktop);
    view.unmount();

    const { event } = fireInstallPrompt("accepted");

    expect(event.defaultPrevented).toBe(false);
  });
});
