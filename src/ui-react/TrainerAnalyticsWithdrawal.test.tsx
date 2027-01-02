import "@testing-library/jest-dom";
import {
  analyticsConsentKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
} from "../ui/analyticsConsent";
import {
  clickTrainerButton,
  renderTrainerWithInitialProps,
} from "./Trainer.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { loadGoogleAnalytics } from "../ui/loadGoogleAnalytics";
import { trackEvent } from "../ui/trackEvent";

const notice =
  "Trainer analytics is off in this tab. We couldn't save your choice.";
const measurementId = "G-TEST";
const tagSelector = `script[src$="id=${measurementId}"]`;
const renderWithAnalytics = () =>
  renderTrainerWithInitialProps({
    loadGoogleAnalytics: (choice) => loadGoogleAnalytics(choice, measurementId),
    trackEvent,
  });

const commandAt = (index: number) =>
  Array.from(window.dataLayer?.at(index) as ArrayLike<unknown>);

const consentUpdate = (value: "granted" | "denied") => [
  "consent",
  "update",
  expect.objectContaining({ analytics_storage: value }),
];

const refuseWrite = () => {
  throw new DOMException("The quota is full.", "QuotaExceededError");
};

const refuseDeletion = () => {
  const remove = localStorage.removeItem.bind(localStorage);
  return jest
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation((key) => {
      if (key === analyticsConsentKey) {
        throw new DOMException("Access denied.", "SecurityError");
      }
      remove(key);
    });
};

const disableAnalytics = () => {
  clickTrainerButton("Analytics Settings");
  clickTrainerButton("Disable analytics");
};

type BlockRemoval = () => ReturnType<typeof refuseDeletion>;

const rejectWithdrawalWrite = (blockRemoval: BlockRemoval) => {
  using writes = jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(refuseWrite);
  using removals = blockRemoval();
  disableAnalytics();

  return {
    attemptedRemoval: removals.mock.calls,
    attemptedSave: writes.mock.calls,
  };
};

const captureWithdrawal = (blockRemoval: BlockRemoval) => {
  const staleChoice = storeAnalyticsChoice(true);
  const view = renderWithAnalytics();
  document.cookie = "_ga=client-id; Path=/";
  const emitWithStaleChoice = () =>
    trackEvent(staleChoice, "deal_clicked", { dealNonce: "stale-tab" });
  emitWithStaleChoice();
  const eventBefore = commandAt(-1).slice(0, 2);
  const attempts = rejectWithdrawalWrite(blockRemoval);
  const commandsBeforeSend = window.dataLayer?.length;
  emitWithStaleChoice();

  return {
    result: {
      attemptedRemoval: attempts.attemptedRemoval.some(
        ([key]) => key === analyticsConsentKey,
      ),
      attemptedSave: attempts.attemptedSave.some(
        ([key, value]) => key === analyticsConsentKey && value === "false",
      ),
      consent: readAnalyticsChoice().consented,
      cookies: document.cookie,
      eventBefore,
      lastCommand: commandAt(-1),
      sentAfterWithdrawal: window.dataLayer?.length !== commandsBeforeSend,
      storedChoice: localStorage.getItem(analyticsConsentKey),
      visibleMessage: view.queryByText(notice)?.textContent,
    },
    unmount: view.unmount,
  };
};

const grantAnalyticsAgain = () => {
  const restored = renderWithAnalytics();
  const beforeGrant = window.dataLayer!.length;
  clickTrainerButton("Analytics Settings");
  using readFailure = jest.spyOn(Storage.prototype, "getItem");
  readFailure.mockImplementationOnce(refuseWrite);
  clickTrainerButton("Allow analytics");
  const tagStayedDenied = window.dataLayer?.length === beforeGrant;
  clickTrainerButton("Allow analytics");

  const result = {
    choice: readAnalyticsChoice().consented,
    tagStayedDenied,
    update: commandAt(beforeGrant),
  };
  restored.unmount();
  return result;
};

const resetDocumentAfterReload = () => {
  // Keep the stored choices while resetting this document's withdrawal.
  const removals = jest
    .spyOn(Storage.prototype, "removeItem")
    .mockReturnValue();
  try {
    clearAnalyticsChoice();
  } finally {
    removals.mockRestore();
  }
  document.querySelector(tagSelector)?.remove();
  delete window.dataLayer;
};

const answerAfterReload = (answer: "Accept" | "Decline") => {
  resetDocumentAfterReload();
  const restored = renderWithAnalytics();
  const onReturn = {
    consent: readAnalyticsChoice().consented,
    hasDataLayer: Reflect.has(window, "dataLayer"),
    notice: restored.queryByText(notice)?.textContent,
    tag: document.querySelector(tagSelector),
  };
  clickTrainerButton(answer);
  const saved = {
    history: window.history.state as unknown,
    notice: restored.queryByText(notice),
    storedChoice: localStorage.getItem(analyticsConsentKey),
  };
  restored.unmount();
  return { onReturn, saved };
};

// Forgets the stored answers and the loaded tag, so the next test starts unanswered.
const resetBrowser = () => {
  clearAnalyticsChoice();
  window.history.replaceState(null, "", "/");
  // The tag's listener reloads on this, which jsdom can only report as an error.
  using reloads = jest.spyOn(console, "error");
  reloads.mockReturnValue();
  window.dispatchEvent(new StorageEvent("storage"));
  document.querySelector(tagSelector)?.remove();
  delete window.dataLayer;
};

const exerciseWithdrawal = (
  blockRemoval: BlockRemoval,
  resume: () => unknown,
) => {
  using navigation = jest.spyOn(console, "error").mockReturnValue();
  try {
    const { result, unmount } = captureWithdrawal(blockRemoval);
    const reloads = navigation.mock.calls.length;
    window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    const listenerReloads = navigation.mock.calls.length - reloads;
    unmount();
    return {
      listenerReloads,
      reloads,
      result,
      resumed: resume(),
    };
  } finally {
    resetBrowser();
  }
};

describe("analytics withdrawal with full storage", () => {
  it.each([
    ...(["Accept", "Decline"] as const).map((answer) => ({
      blockRemoval: () => jest.spyOn(Storage.prototype, "removeItem"),
      name: `clears the notice after ${answer} on reload`,
      reloads: 1,
      resume: () => answerAfterReload(answer),
      resumed: {
        onReturn: { consent: null, hasDataLayer: false, notice, tag: null },
        saved: {
          history: expect.not.objectContaining({
            analyticsWithdrawalUnsaved: true,
          }),
          notice: null,
          storedChoice: String(answer === "Accept"),
        },
      },
      storedChoice: null,
    })),
    {
      blockRemoval: refuseDeletion,
      name: "keeps the active withdrawal when deletion also throws",
      reloads: 0,
      resume: grantAnalyticsAgain,
      resumed: {
        choice: true,
        tagStayedDenied: true,
        update: consentUpdate("granted"),
      },
      storedChoice: "true",
    },
  ])("$name", ({ blockRemoval, reloads, resume, resumed, storedChoice }) => {
    const outcome = exerciseWithdrawal(blockRemoval, resume);

    expect(outcome.result).toStrictEqual({
      attemptedRemoval: true,
      attemptedSave: true,
      consent: false,
      cookies: "",
      eventBefore: ["event", "deal_clicked"],
      lastCommand: consentUpdate("denied"),
      sentAfterWithdrawal: false,
      storedChoice,
      visibleMessage: notice,
    });
    expect(outcome.reloads).toBe(reloads);
    expect(outcome.listenerReloads).toBe(reloads);
    expect(outcome.resumed).toStrictEqual(resumed);
  });

  it.each([true, false])(
    "clears a stale reload notice with saved choice %s",
    (consented) => {
      storeAnalyticsChoice(consented);
      window.history.replaceState({ analyticsWithdrawalUnsaved: true }, "");
      const view = renderTrainerWithInitialProps({});
      const visibleNotice = view.queryByText(notice);
      const historyAfterSavedChoice = window.history.state as unknown;
      view.unmount();
      clearAnalyticsChoice();
      window.history.replaceState(null, "", "/");

      expect(visibleNotice).toBeNull();
      expect(historyAfterSavedChoice).not.toHaveProperty(
        "analyticsWithdrawalUnsaved",
        true,
      );
    },
  );

  it("keeps the reload notice flag when storage is unreadable", () => {
    window.history.replaceState({ analyticsWithdrawalUnsaved: true }, "");
    using reads = jest.spyOn(Storage.prototype, "getItem");
    reads.mockImplementationOnce(refuseWrite);
    const view = renderTrainerWithInitialProps({});
    const historyAfterRead = window.history.state as unknown;
    view.unmount();
    window.history.replaceState(null, "", "/");

    expect(historyAfterRead).toHaveProperty("analyticsWithdrawalUnsaved", true);
  });
});

const updateNotice =
  "We couldn't save your choice. Your earlier analytics consent still applies.";

type View = ReturnType<typeof renderWithAnalytics>;

const queryUpdateNotice = (view: View) => view.queryByText(updateNotice);

const queryDisable = (view: View) =>
  view.queryByRole("button", { name: "Disable analytics" });

const fillStorage = () =>
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(refuseWrite);

// A browser that accepted analytics under an earlier policy, so the update prompt is owed.
function withUpdatePrompt<Outcome>(check: (view: View) => Outcome) {
  localStorage.setItem(analyticsConsentKey, "true");
  const view = renderWithAnalytics();
  try {
    return check(view);
  } finally {
    view.unmount();
    resetBrowser();
  }
}

const answerWithFullStorage = (answer: string) => {
  using writes = fillStorage();
  clickTrainerButton(answer);
  return writes.mock.calls.length > 0;
};

describe("policy update with full storage", () => {
  it.each(["Accept", "Decline"])(
    "keeps the prompt and offers withdrawal when %s cannot be saved",
    (answer) => {
      const outcome = withUpdatePrompt((view) => {
        const offeredBefore = queryDisable(view);
        const attempted = answerWithFullStorage(answer);

        return {
          attempted,
          decisionQuality: readAnalyticsChoice().decisionQualityConsented,
          notice: queryUpdateNotice(view)?.getAttribute("role"),
          offeredAfter: queryDisable(view) !== null,
          offeredBefore,
          stillAsked: readAnalyticsChoice().needsPolicyUpdateChoice,
        };
      });

      expect(outcome).toStrictEqual({
        attempted: true,
        decisionQuality: false,
        notice: "alert",
        offeredAfter: true,
        offeredBefore: null,
        stillAsked: true,
      });
    },
  );

  it("withdraws consent from the prompt while storage stays full", () => {
    const outcome = withUpdatePrompt(() => {
      using navigation = jest.spyOn(console, "error").mockReturnValue();
      using writes = fillStorage();
      clickTrainerButton("Decline");
      clickTrainerButton("Disable analytics");

      return {
        attempted: writes.mock.calls.some(([, value]) => value === "false"),
        reloads: navigation.mock.calls.length,
        stored: localStorage.getItem(analyticsConsentKey),
      };
    });

    expect(outcome).toStrictEqual({
      attempted: true,
      reloads: 1,
      stored: null,
    });
  });

  it.each([
    { first: "Accept", granted: false, retry: "Decline" },
    { first: "Decline", granted: true, retry: "Accept" },
  ])(
    "records $retry, and clears the notice, after $first failed",
    ({ first, granted, retry }) => {
      const outcome = withUpdatePrompt((view) => {
        const attempted = answerWithFullStorage(first);
        clickTrainerButton(retry);
        const choice = readAnalyticsChoice();

        return {
          attempted,
          consented: choice.consented,
          decisionQuality: choice.decisionQualityConsented,
          notice: queryUpdateNotice(view),
          stillAsked: choice.needsPolicyUpdateChoice,
          training: choice.trainingConsented,
        };
      });

      expect(outcome).toStrictEqual({
        attempted: true,
        consented: true,
        decisionQuality: granted,
        notice: null,
        stillAsked: false,
        training: granted,
      });
    },
  );
});
