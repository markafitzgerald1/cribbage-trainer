import {
  type AnalyticsChoice,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  readAnalyticsChoice,
  storeAnalyticsChoice,
} from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { withBlockedStorage } from "./blockedStorage.test.common";

const withoutAcceptedReads = function withoutAcceptedReads<T>(run: () => T): T {
  const failure = new DOMException("denied", "SecurityError");
  const read = localStorage.getItem.bind(localStorage);
  const spy = jest
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation((key) => {
      if (key === acceptedMeasurementsKey) {
        throw failure;
      }
      return read(key);
    });
  try {
    const result = run();

    expect(spy.mock.results).toContainEqual({ type: "throw", value: failure });

    return result;
  } finally {
    spy.mockRestore();
  }
};

// Every field, so a grant or a pending question added later is covered too.
const answersIn = (choice: AnalyticsChoice) => new Set(Object.values(choice));

const ALL_OFF = new Set([false]);

describe("analytics choice with storage blocked", () => {
  it("reads as analytics off, with nothing to ask", async () => {
    await expect(
      withBlockedStorage(() => answersIn(readAnalyticsChoice())),
    ).resolves.toStrictEqual(ALL_OFF);
  });

  it("stays off when asked to turn analytics on", async () => {
    await expect(
      withBlockedStorage(() => answersIn(storeAnalyticsChoice(true))),
    ).resolves.toStrictEqual(ALL_OFF);
  });

  // A grant loaded before storage was blocked would come back once it is unblocked.
  it("does not report a withdrawal as saved", async () => {
    // CI's jsdom reports the throwing getter as "not defined" instead of passing its error on.
    await expect(
      withBlockedStorage(() => storeAnalyticsChoice(false)),
    ).rejects.toThrow(/denied|not defined/u);
  });
});

describe("analytics choice with storage that is full", () => {
  // Reporting it as saved would clear cookies and reload while the old grant stayed stored.
  it("does not report an unsaved withdrawal as handled", () => {
    // Once, so the spy passes later writes through without a restore.
    jest.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new DOMException("The quota is full.", "QuotaExceededError");
    });

    expect(() => storeAnalyticsChoice(false)).toThrow("quota");
  });

  it("saves a withdrawal when clearing the card opt-in fails", () => {
    storeAnalyticsChoice(true);

    expect(localStorage.getItem(analyticsConsentKey)).toBe("true");

    expect(
      withoutAcceptedReads(() => storeAnalyticsChoice(false).consented),
    ).toBe(false);
    expect(localStorage.getItem(analyticsConsentKey)).toBe("false");
  });
});
