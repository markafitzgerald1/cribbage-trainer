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
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, jest } from "@jest/globals";
import {
  installDismissedKey,
  subscribeToInstallState,
} from "../ui/installPrompt";
/* jscpd:ignore-end */

type Answer = (apps: readonly unknown[]) => void;

const heldQuestions = () => {
  const answers: Answer[] = [];
  const refusals: ((reason: Error) => void)[] = [];
  return {
    answers,
    refusals,
    relatedApps: () =>
      new Promise<readonly unknown[]>((resolve, reject) => {
        answers.push(resolve);
        refusals.push(reject);
      }),
  };
};

type HeldQuestions = ReturnType<typeof heldQuestions>;

const settleWith = async (answer: () => void) => {
  await act(async () => {
    answer();
    await Promise.resolve();
  });
};

const phoneStillAnswering = () => {
  const { answers, relatedApps } = heldQuestions();
  mount({ relatedApps, userAgent: ANDROID_CHROME });
  return () => settleWith(() => answers.at(0)?.([]));
};

const mountStrictPhone = (relatedApps: () => Promise<readonly unknown[]>) => {
  setEnvironment({ relatedApps, userAgent: ANDROID_CHROME });
  render(<StrictMode>{offer()}</StrictMode>);
};

// Returns a way to change the stored dismissal under the mounted banner.
const renderSettledPhone = async (
  dismissedAtMount = 0,
  environment: Parameters<typeof setEnvironment>[0] = NOT_INSTALLED_PHONE,
) => {
  // Stored after the environment, which starts each test with empty storage.
  setEnvironment(environment);
  localStorage.setItem(installDismissedKey, String(dismissedAtMount));
  render(offer());
  await settle();
  return (dismissedAt: number) => {
    localStorage.setItem(installDismissedKey, String(dismissedAt));
    fireEvent(
      window,
      new StorageEvent("storage", { key: installDismissedKey }),
    );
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

      try {
        await clickButton(button);
        await answerNone();
      } finally {
        spy.mockRestore();
      }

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
    mountStrictPhone(() => Promise.reject(new Error("not allowed")));
    await settle();

    expectStepsOnly(/Install app/u);
  });

  it.each([
    {
      abandoned: "answer",
      settleFirst: ({ answers }: HeldQuestions) => answers.at(0)?.([]),
    },
    {
      abandoned: "refusal",
      settleFirst: ({ refusals }: HeldQuestions) =>
        refusals.at(0)?.(new Error("not allowed")),
    },
  ])(
    "ignores the $abandoned to a question its effect already abandoned",
    async ({ settleFirst }) => {
      const questions = heldQuestions();
      mountStrictPhone(questions.relatedApps);

      await settleWith(() => {
        questions.answers.at(1)?.([{ platform: "webapp" }]);
        settleFirst(questions);
      });

      expectNoBanner();
    },
  );

  it.each([
    ["menu hint", () => expectStepsOnly(/Install app/u)],
    [
      "install offer",
      () => {
        fireInstallPrompt("accepted");
        expectInstallOffered();
      },
    ],
  ])(
    "takes down a visible %s once a dismissal is stored elsewhere",
    async (_shown, checkBanner) => {
      const dismissElsewhere = await renderSettledPhone();
      checkBanner();

      expect(screen.queryByRole("region")).not.toBeNull();

      dismissElsewhere(Date.now());

      expectNoBanner();
    },
  );

  it("keeps the current answer on unrelated notifications", async () => {
    const relatedApps = jest.fn(NOT_INSTALLED_PHONE.relatedApps);
    mount({ relatedApps, userAgent: ANDROID_CHROME });
    await settle();
    const visibility = jest
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    try {
      fireEvent(document, new Event("visibilitychange"));
      fireEvent(window, new PageTransitionEvent("pageshow"));
      localStorage.setItem(installDismissedKey, String(Date.now()));
      fireEvent(window, new StorageEvent("storage", { key: "other" }));
    } finally {
      visibility.mockRestore();
    }

    expect(relatedApps).toHaveBeenCalledTimes(1);

    expectStepsOnly(/Install app/u);
  });

  it("shows the menu hint after another tab clears storage", async () => {
    await renderSettledPhone(Date.now());
    expectNoBanner();
    localStorage.clear();
    await settleWith(() => fireEvent(window, new StorageEvent("storage")));

    expectStepsOnly(/Install app/u);
  });

  it.each([
    {
      name: "visibility",
      resume: () => fireEvent(document, new Event("visibilitychange")),
    },
    {
      name: "history",
      resume: () =>
        fireEvent(
          window,
          new PageTransitionEvent("pageshow", { persisted: true }),
        ),
    },
  ])("checks again on return from $name", async ({ resume }) => {
    const questions = heldQuestions();
    mount({ ...NOT_INSTALLED_PHONE, relatedApps: questions.relatedApps });
    await settleWith(() => questions.answers.at(0)?.([]));
    expectStepsOnly(/Install app/u);

    resume();
    expectNoBanner();

    expect(questions.answers).toHaveLength(2);

    await settleWith(() => questions.answers.at(1)?.([{ platform: "webapp" }]));
    expectNoBanner();
  });

  it("asks about installed apps once an old dismissal expires", async () => {
    const dismissedLongAgo = await renderSettledPhone(Date.now());
    expectNoBanner();

    dismissedLongAgo(0);
    await settle();

    expectStepsOnly(/Install app/u);
  });

  it("waits for a fresh answer once an old dismissal expires", async () => {
    const { answers, relatedApps } = heldQuestions();
    const dismissElsewhere = await renderSettledPhone(0, {
      relatedApps,
      userAgent: ANDROID_CHROME,
    });
    await settleWith(() => answers.at(0)?.([]));

    dismissElsewhere(Date.now());
    dismissElsewhere(0);

    expectNoBanner();
  });

  it.each([
    { afterAnswer: jest.fn(), shown: "menu hint" },
    {
      afterAnswer: () => fireInstallPrompt("accepted"),
      shown: "install offer",
    },
  ])(
    "drops the $shown once a dismissal is stored elsewhere",
    async ({ afterAnswer }) => {
      const answerNone = phoneStillAnswering();

      localStorage.setItem(installDismissedKey, String(Date.now()));
      await answerNone();
      afterAnswer();

      expectNoBanner();
    },
  );

  it.each([
    { calls: 1, dismissedAt: 0, userAgent: ANDROID_CHROME },
    { calls: 0, dismissedAt: 0, userAgent: DESKTOP_SAFARI },
    { calls: 0, dismissedAt: Date.now(), userAgent: ANDROID_CHROME },
  ])(
    "asks about installed apps $calls times on $userAgent (dismissed at $dismissedAt)",
    async ({ calls, dismissedAt, userAgent }) => {
      const relatedApps = jest.fn(NOT_INSTALLED_PHONE.relatedApps);

      setEnvironment({ relatedApps, userAgent });
      localStorage.setItem(installDismissedKey, String(dismissedAt));
      render(offer());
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
