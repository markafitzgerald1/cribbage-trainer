import {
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
import { InstallBanner } from "./InstallBanner";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0 Mobile/15E148 Safari/604.1";
const IPAD_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const DESKTOP_SAFARI = IPAD_SAFARI;
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const ANDROID_SAMSUNG =
  "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
const ANDROID_WEBVIEW =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36";
const ANDROID_FIREFOX =
  "Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0";

interface Environment {
  readonly maxTouchPoints?: number;
  readonly standalone?: boolean;
  readonly standaloneDisplay?: boolean;
  readonly userAgent: string;
}

const setEnvironment = ({
  maxTouchPoints = 0,
  standalone = false,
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
  Object.defineProperty(navigator, "standalone", {
    configurable: true,
    value: standalone,
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: () => ({ matches: standaloneDisplay }),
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
      userChoice: Promise.resolve({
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

const clickButton = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
    await Promise.resolve();
  });
};

const mount = (environment: Environment) => {
  setEnvironment(environment);
  return render(<InstallBanner />);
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
  first.unmount();
  render(<InstallBanner />);
};

const expectInstallOffered = () => {
  expect(screen.getByRole("button", { name: "Install" })).toBeTruthy();
};

const desktop = { userAgent: DESKTOP_SAFARI };

describe("install banner", () => {
  it("installs through the browser's own prompt and stops asking", async () => {
    mount(desktop);
    const { event, prompt } = fireInstallPrompt("accepted");

    await clickButton("Install");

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

  it("offers again once the reoffer period has passed", () => {
    mount(desktop);
    localStorage.setItem(installDismissedKey, "1");

    fireInstallPrompt("accepted");

    expectInstallOffered();
  });

  it("offers install when it cannot read the stored dismissal", () => {
    mount(desktop);
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });

    fireInstallPrompt("accepted");

    expectInstallOffered();
  });

  it("closes the banner when storage refuses to save the dismissal", async () => {
    mount(desktop);
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    fireInstallPrompt("accepted");

    await clickButton("Not now");

    expectNoBanner();
  });

  it("hides once the app is installed", () => {
    mount(desktop);
    fireInstallPrompt("accepted");

    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });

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
});
