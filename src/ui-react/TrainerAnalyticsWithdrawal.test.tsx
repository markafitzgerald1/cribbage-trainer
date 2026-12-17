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

const notice = "Your analytics choice could not be saved.";
const measurementId = "G-TEST";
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
  const messageOnReturn = restored.queryByText(notice)?.textContent ?? null;
  const beforeGrant = window.dataLayer!.length;
  clickTrainerButton("Analytics Settings");
  using readFailure = jest.spyOn(Storage.prototype, "getItem");
  readFailure.mockImplementationOnce(refuseWrite);
  clickTrainerButton("Allow analytics");
  const tagStayedDenied = window.dataLayer?.length === beforeGrant;
  clickTrainerButton("Allow analytics");

  return {
    choice: readAnalyticsChoice().consented,
    messageAfterGrant: restored.queryByText(notice),
    messageOnReturn,
    tagStayedDenied,
    update: commandAt(beforeGrant),
  };
};

const exerciseWithdrawal = (blockRemoval: BlockRemoval) => {
  using navigation = jest.spyOn(console, "error").mockReturnValue();
  try {
    const { result, unmount } = captureWithdrawal(blockRemoval);
    const reloads = navigation.mock.calls.length;
    window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    const listenerReloads = navigation.mock.calls.length - reloads;
    unmount();
    return {
      listenerReloads,
      newGrant: grantAnalyticsAgain(),
      reloads,
      result,
    };
  } finally {
    clearAnalyticsChoice();
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new StorageEvent("storage"));
    document.querySelector(`script[src$="id=${measurementId}"]`)?.remove();
    delete window.dataLayer;
  }
};

describe("analytics withdrawal with full storage", () => {
  it.each([
    {
      blockRemoval: () => jest.spyOn(Storage.prototype, "removeItem"),
      name: "deletes the stale grant and carries the notice across reload",
      reloads: 1,
      restoredNotice: notice,
      storedChoice: null,
    },
    {
      blockRemoval: refuseDeletion,
      name: "keeps the active withdrawal when deletion also throws",
      reloads: 0,
      restoredNotice: null,
      storedChoice: "true",
    },
  ])("$name", ({ blockRemoval, reloads, restoredNotice, storedChoice }) => {
    const outcome = exerciseWithdrawal(blockRemoval);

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
    expect(outcome.newGrant).toStrictEqual({
      choice: true,
      messageAfterGrant: null,
      messageOnReturn: restoredNotice,
      tagStayedDenied: true,
      update: consentUpdate("granted"),
    });
  });
});
