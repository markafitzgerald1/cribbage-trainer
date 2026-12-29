/* jscpd:ignore-start */
import {
  ANDROID_CHROME,
  DESKTOP_SAFARI,
  IPHONE_SAFARI,
  clickButton,
  declineAndRevisit,
  desktop,
  expectInstallOffered,
  expectNoBanner,
  expectStepsOnly,
  fireInstallPrompt,
  installApp,
  mount,
  offer,
  setEnvironment,
} from "./TallyWithInstallOffer.test.common";
import {
  INSTALL_REOFFER_AFTER_MS,
  installDismissedKey,
} from "../ui/installPrompt";
import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";
/* jscpd:ignore-end */

const withFailingStorage = async (
  method: "getItem" | "setItem",
  act: () => unknown,
) => {
  const spy = jest.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new Error("storage refused");
  });
  try {
    await act();
  } finally {
    spy.mockRestore();
  }
};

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
    { button: "Not now", outcome: "accepted" as const },
  ])("remembers a decline made with $button", async ({ button, outcome }) => {
    mount(desktop);
    fireInstallPrompt(outcome);

    await clickButton(button);

    expect(localStorage.getItem(installDismissedKey)).not.toBeNull();
  });

  it("allows a fresh offer after the browser fails to prompt", async () => {
    mount(desktop);
    fireInstallPrompt("unavailable");
    await clickButton("Install");

    expect(localStorage.getItem(installDismissedKey)).toBeNull();

    fireInstallPrompt("accepted");
    expectInstallOffered();
  });

  it("offers nothing to a later visit after Not now", async () => {
    await declineAndRevisit(desktop, true);

    fireInstallPrompt("accepted");

    expectNoBanner();
  });

  it.each([
    { offered: false, stored: 0 },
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

  it("offers install when it cannot read the stored dismissal", async () => {
    mount(desktop);
    await withFailingStorage("getItem", () => {
      fireInstallPrompt("accepted");
    });

    expectInstallOffered();
  });

  it("closes the banner when storage refuses to save the dismissal", async () => {
    mount(desktop);
    await withFailingStorage("setItem", async () => {
      fireInstallPrompt("accepted");
      await clickButton("Not now");
    });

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
    { children: 0, name: "no tally", skippedHands: 0 },
    { children: 1, name: "a tally of skipped hands only", skippedHands: 2 },
  ])(
    "keeps the install event until the first discard, with $name",
    ({ children, skippedHands }) => {
      setEnvironment({ userAgent: DESKTOP_SAFARI });
      const view = render(offer({ decisions: 0, skippedHands }));
      fireInstallPrompt("accepted");

      expect(view.container.querySelector("section")).toBeNull();
      expect(view.container.childElementCount).toBe(children);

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

      view.rerender(offer({ consented: true }));

      expectStepsOnly(/Install app/u);
    },
  );

  it("keeps the offer out of a practice drill", () => {
    setEnvironment({ userAgent: ANDROID_CHROME });
    const view = render(offer({ isPracticeDrill: true }));

    expectNoBanner();

    view.rerender(offer());

    expectStepsOnly(/Install app/u);
  });

  it("holds an install offer that arrives before the banner mounts", () => {
    setEnvironment(desktop);
    const { event } = fireInstallPrompt("accepted");

    render(offer());

    expect(event.defaultPrevented).toBe(true);

    expectInstallOffered();
  });

  it("forgets a held offer once the app is installed", () => {
    setEnvironment(desktop);
    fireInstallPrompt("accepted");
    installApp();

    render(offer());

    expectNoBanner();
  });

  it("offers a later mount an event that arrived with nothing mounted", () => {
    const view = mount(desktop);
    view.unmount();
    fireInstallPrompt("accepted");

    render(offer());

    expectInstallOffered();
  });
});
