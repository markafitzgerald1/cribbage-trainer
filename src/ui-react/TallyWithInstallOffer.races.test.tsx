/* jscpd:ignore-start */
import {
  ANDROID_CHROME,
  DESKTOP_SAFARI,
  NOT_INSTALLED_PHONE,
  clickButton,
  desktop,
  expectInstallOffered,
  expectNoBanner,
  expectStepsOnly,
  fireInstallPrompt,
  mount,
  offer,
  setEnvironment,
  settle,
} from "./TallyWithInstallOffer.test.common";
import { StrictMode, useLayoutEffect } from "react";
import { act, render } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import { subscribeToInstallState } from "../ui/installPrompt";
/* jscpd:ignore-end */

const phoneStillAnswering = () => {
  const answer: { resolve: (apps: readonly unknown[]) => void } = {
    resolve: jest.fn(),
  };
  mount({
    relatedApps: () =>
      new Promise<readonly unknown[]>((resolve) => {
        answer.resolve = resolve;
      }),
    userAgent: ANDROID_CHROME,
  });
  return async () => {
    await act(async () => {
      answer.resolve([]);
      await Promise.resolve();
    });
  };
};

const refuseStorage = (): never => {
  throw new Error("full");
};

function FiresBeforeAnyEffect() {
  useLayoutEffect(() => {
    window.dispatchEvent(
      new Event("beforeinstallprompt", { cancelable: true }),
    );
  }, []);
  return null;
}

describe("install banner timing", () => {
  it.each(["Install", "Not now"])(
    "stays closed after %s when the installed-app answer lands late",
    async (button) => {
      const answerNone = phoneStillAnswering();
      const spy = jest
        .spyOn(Storage.prototype, "setItem")
        .mockImplementation(refuseStorage);
      fireInstallPrompt("accepted");

      await clickButton(button);
      await answerNone();
      spy.mockRestore();

      expectNoBanner();
    },
  );

  it("offers an event that fired between the first render and its effects", () => {
    setEnvironment(desktop);

    render(
      <>
        <FiresBeforeAnyEffect />
        {offer()}
      </>,
    );

    expectInstallOffered();
  });

  it("does not hand a used offer to a later mount", async () => {
    const view = mount(desktop);
    fireInstallPrompt("accepted");
    await clickButton("Install");
    view.unmount();

    render(offer());

    expectNoBanner();
  });

  it("handles a refused installed-app question under strict mode", async () => {
    setEnvironment({
      relatedApps: () => Promise.reject(new Error("not allowed")),
      userAgent: ANDROID_CHROME,
    });

    render(<StrictMode>{offer()}</StrictMode>);
    await settle();

    expectStepsOnly(/Install app/u);
  });

  it.each([
    { calls: 1, userAgent: NOT_INSTALLED_PHONE.userAgent },
    { calls: 0, userAgent: DESKTOP_SAFARI },
  ])(
    "asks about installed apps $calls times when a hint could show",
    async ({ calls, userAgent }) => {
      const relatedApps = jest.fn(NOT_INSTALLED_PHONE.relatedApps);

      mount({ relatedApps, userAgent });
      await settle();

      expect(relatedApps).toHaveBeenCalledTimes(calls);
    },
  );

  it("stops telling a listener that has unsubscribed", () => {
    setEnvironment(desktop);
    const listener = jest.fn();
    const unsubscribe = subscribeToInstallState(listener);

    unsubscribe();
    fireInstallPrompt("accepted");

    expect(listener).not.toHaveBeenCalled();
  });
});
