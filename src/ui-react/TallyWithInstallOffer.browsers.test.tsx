/* jscpd:ignore-start */
import {
  ANDROID_CHROME,
  ANDROID_FIREFOX,
  ANDROID_OREO_CHROME,
  ANDROID_SAMSUNG,
  ANDROID_WEBVIEW,
  DESKTOP_SAFARI,
  IPAD_SAFARI,
  IPHONE_CHROME,
  IPHONE_SAFARI,
  IPHONE_WEBVIEW,
  NOT_INSTALLED_PHONE,
  TOUCH_MAC_CHROME,
  androidChromeWith,
  appleHandsetWith,
  clickButton,
  declineAndRevisit,
  expectInstallInsteadOfMenuSteps,
  expectNoBanner,
  expectStepsOnly,
  fireInstallPrompt,
  installApp,
  mount,
  settle,
} from "./TallyWithInstallOffer.test.common";
import { describe, expect, it } from "@jest/globals";
import { screen } from "@testing-library/react";
/* jscpd:ignore-end */

describe("install banner by browser", () => {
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

    expectInstallInsteadOfMenuSteps();
  });

  it("explains the browser menu on Android 8.0 Chrome", () => {
    mount({ userAgent: ANDROID_OREO_CHROME });

    expectStepsOnly(/Install app/u);
  });

  it("keeps the browser's offer when the installed-app answer lands after it", async () => {
    mount(NOT_INSTALLED_PHONE);
    fireInstallPrompt("accepted");

    await settle();

    expectInstallInsteadOfMenuSteps();
  });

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
    mount(NOT_INSTALLED_PHONE);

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
      "FxiOS/130.0",
      "OPiOS/16.0",
      "OPT/5.0",
      "GSA/340.0",
      "DuckDuckGo/7",
      "YaBrowser/24.0",
      "Chrome/130.0",
    ].map((token) => ({
      name: `iOS ${token}`,
      userAgent: appleHandsetWith(`Version/18.0 ${token} Safari/604.1`),
    })),
    {
      name: "an Android web view without Version/",
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
    },
    ...[
      "OPR/76.0",
      "EdgA/120.0",
      "YaBrowser/24.0",
      "UCBrowser/13.0",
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
});
