import {
  DECISION_QUALITY_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  declinedMeasurementsKey,
  readAnalyticsChoice,
  readPlayEventsConsent,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";

const UNANSWERED = {
  consented: null,
  decisionQualityConsented: false,
  discardSortOrderConsented: false,
  needsPolicyUpdateChoice: false,
};

const choiceOf = (
  consented: boolean,
  decisionQualityConsented: boolean,
  needsPolicyUpdateChoice = false,
) => ({
  consented,
  decisionQualityConsented,
  discardSortOrderConsented: false,
  needsPolicyUpdateChoice,
});

// A browser that answered the policy in force before decision-quality collection existed.
const startWithEarlierChoice = (consent: boolean) => {
  clearAnalyticsChoice();
  localStorage.setItem(analyticsConsentKey, JSON.stringify(consent));
};

const refuseStorage = (): never => {
  throw new Error("denied");
};

describe("analytics choice storage", () => {
  it("does not grant the future measurement through any current consent action", () => {
    startWithEarlierChoice(true);
    storePolicyUpdateChoice(true);
    storeAnalyticsChoice(true);
    storeMeasurementAccepted(PLAY_EVENTS_MEASUREMENT);

    expect({
      accepted: localStorage.getItem(acceptedMeasurementsKey),
      declined: localStorage.getItem(declinedMeasurementsKey),
    }).toStrictEqual({ accepted: DECISION_QUALITY_MEASUREMENT, declined: "" });
  });

  it("withholds play even with a future grant already in storage", () => {
    clearAnalyticsChoice();

    expect(readPlayEventsConsent()).toBe(false);

    storeAnalyticsChoice(true);
    localStorage.setItem(acceptedMeasurementsKey, PLAY_EVENTS_MEASUREMENT);

    expect(readPlayEventsConsent()).toBe(false);
  });

  it("reads an unanswered browser as owing nothing yet", () => {
    clearAnalyticsChoice();

    expect(readAnalyticsChoice()).toStrictEqual(UNANSWERED);
  });

  it("grants what this policy describes when analytics is accepted", () => {
    clearAnalyticsChoice();

    expect(storeAnalyticsChoice(true)).toStrictEqual(choiceOf(true, true));
    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(
      DECISION_QUALITY_MEASUREMENT,
    );
    expect(localStorage.getItem(answeredPolicyVersionKey)).not.toBeNull();
  });

  it("grants nothing when analytics is declined outright", () => {
    clearAnalyticsChoice();

    expect(storeAnalyticsChoice(false)).toStrictEqual(choiceOf(false, false));
    expect(localStorage.getItem(acceptedMeasurementsKey)).toBeNull();
  });

  it.each([
    { consent: true, expected: true, name: "accepted" },
    // Nothing to ask a browser that collects nothing, and an Accept would turn analytics itself back on.
    { consent: false, expected: false, name: "declined" },
  ])(
    "asks a browser that $name analytics under an earlier policy: $expected",
    ({ consent, expected }) => {
      startWithEarlierChoice(consent);

      expect(readAnalyticsChoice()).toStrictEqual(
        choiceOf(consent, false, expected),
      );
    },
  );

  // Either answer settles the addition alone: the analytics consent given under the earlier policy keeps its own value.
  it.each([
    {
      accepted: true,
      name: "grants the measurement this policy added",
      storedGrant: DECISION_QUALITY_MEASUREMENT,
    },
    { accepted: false, name: "grants nothing", storedGrant: "" },
  ])("answering the update $name", ({ accepted, storedGrant }) => {
    startWithEarlierChoice(true);

    expect(storePolicyUpdateChoice(accepted)).toStrictEqual(
      choiceOf(true, accepted),
    );
    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(storedGrant);
    expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
  });

  /*
   * The update covers everything added since the version this browser last
   * answered, so a browser returning from any earlier policy is asked about
   * the current addition. With one gated measurement, introduced by the
   * current policy, this case cannot yet distinguish that rule from one
   * keyed to the newest release — the test below is what does.
   */
  it("asks a browser returning from an earlier policy", () => {
    clearAnalyticsChoice();
    localStorage.setItem(analyticsConsentKey, "true");
    localStorage.setItem(answeredPolicyVersionKey, "2026-07-23");

    expect(storePolicyUpdateChoice(true).decisionQualityConsented).toBe(true);
  });

  // Answering again must add nothing, which is what separates "everything since the last answer" from "whatever the newest release introduced".
  it("grants nothing further once the current version is answered", () => {
    startWithEarlierChoice(true);
    storePolicyUpdateChoice(false);

    expect(storePolicyUpdateChoice(true).decisionQualityConsented).toBe(false);
  });

  /*
   * The decline is recorded against the measurement, not inferred from a
   * version. That is what stops a later policy's acceptance — which asks only
   * about what that policy adds — from granting this one behind the user.
   */
  it("records a declined measurement by name", () => {
    startWithEarlierChoice(true);
    storePolicyUpdateChoice(false);

    expect(localStorage.getItem(declinedMeasurementsKey)).toBe(
      DECISION_QUALITY_MEASUREMENT,
    );
  });

  it("keeps a declined measurement declined when analytics is turned on again", () => {
    startWithEarlierChoice(true);
    storePolicyUpdateChoice(false);
    storeAnalyticsChoice(false);

    expect(storeAnalyticsChoice(true).decisionQualityConsented).toBe(false);
  });

  it("grants a single measurement from analytics settings", () => {
    startWithEarlierChoice(true);
    storePolicyUpdateChoice(false);

    expect(
      storeMeasurementAccepted(DECISION_QUALITY_MEASUREMENT)
        .decisionQualityConsented,
    ).toBe(true);
    expect(localStorage.getItem(declinedMeasurementsKey)).toBe("");
  });

  it("cannot grant an undisclosed measurement from analytics settings", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);

    storeMeasurementAccepted(DISCARD_SORT_ORDER_MEASUREMENT);

    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(
      DECISION_QUALITY_MEASUREMENT,
    );
  });

  it("ignores a stored grant for a measurement this policy has not disclosed", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);
    localStorage.setItem(
      acceptedMeasurementsKey,
      [DECISION_QUALITY_MEASUREMENT, DISCARD_SORT_ORDER_MEASUREMENT].join(","),
    );

    expect(readAnalyticsChoice()).toStrictEqual(choiceOf(true, true));
  });

  it("withholds a granted measurement once analytics itself is withdrawn", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);

    expect(storeAnalyticsChoice(false).decisionQualityConsented).toBe(false);
  });

  it("forgets a malformed stored consent", () => {
    clearAnalyticsChoice();
    localStorage.setItem(analyticsConsentKey, "granted");

    expect(readAnalyticsChoice()).toStrictEqual(UNANSWERED);
    expect(localStorage.getItem(analyticsConsentKey)).toBeNull();
  });

  it("removes a consent stored under the superseded key", () => {
    clearAnalyticsChoice();
    localStorage.setItem("analyticsConsent", "true");

    expect(readAnalyticsChoice()).toStrictEqual(UNANSWERED);
    expect(localStorage.getItem("analyticsConsent")).toBeNull();
  });

  it("clears every part of a stored choice", () => {
    storeAnalyticsChoice(true);
    clearAnalyticsChoice();

    expect(localStorage.getItem(acceptedMeasurementsKey)).toBeNull();
    expect(readAnalyticsChoice()).toStrictEqual(UNANSWERED);
  });
});

describe("play events grant", () => {
  it("counts as absent when storage cannot be read", () => {
    const spy = jest
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(refuseStorage);
    const granted = readPlayEventsConsent();
    spy.mockRestore();

    expect(granted).toBe(false);
  });
});
