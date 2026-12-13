import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  DISCARD_CARDS_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  TRAINING_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  declinedMeasurementsKey,
  isQualityGranted,
  readAnalyticsChoice,
  readPlayEventsConsent,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { trackEvent } from "./trackEvent";

const UNANSWERED = {
  analysisSortConsented: false,
  consented: null,
  decisionQualityConsented: false,
  decisionTimeConsented: false,
  discardCardsConsented: false,
  discardSortOrderConsented: false,
  needsPolicyUpdateChoice: false,
  trainingConsented: false,
};

const choiceOf = (
  consented: boolean,
  decisionQualityConsented: boolean,
  needsPolicyUpdateChoice = false,
) => ({
  ...(needsPolicyUpdateChoice ? { answeredPolicyVersion: "" } : {}),
  analysisSortConsented: false,
  consented,
  decisionQualityConsented,
  decisionTimeConsented: false,
  discardCardsConsented: false,
  discardSortOrderConsented: false,
  needsPolicyUpdateChoice,
  trainingConsented: false,
});

// A browser that answered the policy in force before decision-quality collection existed.
const startWithEarlierChoice = (consent: boolean) => {
  clearAnalyticsChoice();
  localStorage.setItem(analyticsConsentKey, JSON.stringify(consent));
};

const refuseStorage = (): never => {
  throw new Error("denied");
};

const acceptInNewerPreview = (...measurements: readonly string[]) => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  localStorage.setItem(answeredPolicyVersionKey, "9999-12-31");
  localStorage.setItem(acceptedMeasurementsKey, measurements.join(","));
  const layer: unknown[] = [];
  window.dataLayer = layer;
  return { choice: readAnalyticsChoice(), layer };
};

function whileUnreadable<T>(blockedKey: string, act: () => T): T {
  const stored = new Map<string, string>(Object.entries(localStorage));
  const spy = jest
    .spyOn(Storage.prototype, "getItem")
    .mockImplementation((key: string) => {
      if (key === blockedKey) {
        throw new Error("blocked");
      }
      return stored.get(key) ?? null;
    });
  try {
    return act();
  } finally {
    spy.mockRestore();
  }
}

const isQualityGrantedWithout = (blockedKey: string): boolean => {
  startWithEarlierChoice(true);
  localStorage.setItem(acceptedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
  return whileUnreadable(blockedKey, () =>
    isQualityGranted(choiceOf(true, true)),
  );
};

const readDeclinedWithout = (blockedKey: string) => {
  startWithEarlierChoice(false);
  return whileUnreadable(blockedKey, readAnalyticsChoice);
};

describe("an unreadable consent record", () => {
  it.each([analyticsConsentKey, acceptedMeasurementsKey])(
    "treats the grant as withheld without %s",
    (blockedKey) => {
      expect(isQualityGrantedWithout(blockedKey)).toBe(false);
    },
  );

  it("leaves a declined browser independent of the policy version", () => {
    expect(readDeclinedWithout(answeredPolicyVersionKey)).toStrictEqual(
      choiceOf(false, false),
    );
  });
});

describe("analytics choice storage", () => {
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

  it("applies a stale tab's Decline after another tab accepted", () => {
    startWithEarlierChoice(true);
    const shown = readAnalyticsChoice();
    storePolicyUpdateChoice(true);

    expect(storePolicyUpdateChoice(false, shown).decisionQualityConsented).toBe(
      false,
    );
  });

  it.each([
    {
      accepted: "",
      change: () => {
        storePolicyUpdateChoice(false);
        storeAnalyticsChoice(false);
      },
      declined: DECISION_QUALITY_MEASUREMENT,
      name: "analytics was turned off",
    },
    {
      accepted: "",
      change: () => {
        localStorage.setItem(analyticsConsentKey, "false");
      },
      declined: "",
      name: "an older build turned analytics off",
    },
    {
      accepted: "",
      change: () => {
        localStorage.setItem(
          declinedMeasurementsKey,
          DECISION_QUALITY_MEASUREMENT,
        );
      },
      declined: DECISION_QUALITY_MEASUREMENT,
      name: "the measurement was declined",
    },
  ])(
    "does not let a stale Accept undo that $name",
    ({ accepted, change, declined }) => {
      startWithEarlierChoice(true);
      const shown = readAnalyticsChoice();
      change();

      storePolicyUpdateChoice(true, shown);

      expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(accepted);
      expect(localStorage.getItem(declinedMeasurementsKey)).toBe(declined);
    },
  );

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

    storeMeasurementAccepted(ANALYSIS_SORT_MEASUREMENT);
    storeMeasurementAccepted(DISCARD_SORT_ORDER_MEASUREMENT);
    storeMeasurementAccepted(DECISION_TIME_MEASUREMENT);
    storeMeasurementAccepted(TRAINING_MEASUREMENT);
    storeMeasurementAccepted(DISCARD_CARDS_MEASUREMENT);

    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(
      DECISION_QUALITY_MEASUREMENT,
    );
  });

  it("ignores stored grants for measurements this policy has not disclosed", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);
    localStorage.setItem(
      acceptedMeasurementsKey,
      [
        DECISION_QUALITY_MEASUREMENT,
        DECISION_TIME_MEASUREMENT,
        DISCARD_SORT_ORDER_MEASUREMENT,
        ANALYSIS_SORT_MEASUREMENT,
        TRAINING_MEASUREMENT,
        DISCARD_CARDS_MEASUREMENT,
      ].join(","),
    );

    expect(readAnalyticsChoice()).toStrictEqual(choiceOf(true, true));
  });

  it("keeps cards dormant with a newer preview grant in shared storage", () => {
    const { choice, layer } = acceptInNewerPreview(
      DECISION_QUALITY_MEASUREMENT,
      DISCARD_CARDS_MEASUREMENT,
    );

    trackEvent({ ...choice, discardCardsConsented: true }, "discard_scored", {
      analysisIndex: 1,
      cribRole: "Dealer",
      dealNonce: "n",
      dealtCards: "AH,2H,3H,4H,5H,6H",
      expectedPointsLoss: 0,
      generatedFromSeed: false,
      handStartSource: "deal",
      isFirstAnalysis: true,
      isOptimal: true,
      schemaVersion: 1,
      source: "interactive",
    });

    expect(JSON.stringify(Array.from(layer[0] as IArguments))).not.toContain(
      "dealt_cards",
    );
  });

  it("keeps analysis sort dormant with a newer preview grant in shared storage", () => {
    const { choice, layer } = acceptInNewerPreview(
      DECISION_QUALITY_MEASUREMENT,
      ANALYSIS_SORT_MEASUREMENT,
    );

    trackEvent(choice, "deal_clicked", { dealNonce: "n" });
    trackEvent(choice, "analysis_sorted", {
      analysisOrder: "descending",
      analysisSort: "hand",
      dealNonce: "n",
    });

    expect(choice.analysisSortConsented).toBe(false);
    expect(layer).toHaveLength(1);
  });

  it("keeps training dormant with a newer preview grant in shared storage", () => {
    const { choice, layer } = acceptInNewerPreview(TRAINING_MEASUREMENT);
    const staleChoice = { ...choice, trainingConsented: true };
    trackEvent(staleChoice, "load_failed", { target: "tables" });
    trackEvent(staleChoice, "hand_started", {
      dealNonce: "n",
      generatedFromSeed: false,
      isInstalled: true,
      source: "drill",
    });

    expect(choice.trainingConsented).toBe(false);
    expect(layer).toHaveLength(1);
    expect(Array.from(layer.at(0) as ArrayLike<unknown>)).toStrictEqual([
      "event",
      "hand_started",
      {
        deal_nonce: "n",
        generated_from_seed: false,
        source: "manual",
      },
    ]);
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

  it("counts as absent when storage cannot be read", () => {
    const spy = jest
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(refuseStorage);
    const granted = readPlayEventsConsent();
    spy.mockRestore();

    expect(granted).toBe(false);
  });
});

describe("analytics grant reads", () => {
  it("remembers which policy the prompt was raised against", () => {
    startWithEarlierChoice(true);
    localStorage.setItem(answeredPolicyVersionKey, "2026-07-23");

    expect(readAnalyticsChoice().answeredPolicyVersion).toBe("2026-07-23");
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
});

describe("a stale answer after consent was cleared", () => {
  it.each([true, false])(
    "records nothing for a stale answer of %s after consent was cleared",
    (accepted) => {
      startWithEarlierChoice(true);
      const shown = readAnalyticsChoice();
      clearAnalyticsChoice();

      storePolicyUpdateChoice(accepted, shown);

      expect(
        [
          analyticsConsentKey,
          acceptedMeasurementsKey,
          declinedMeasurementsKey,
          answeredPolicyVersionKey,
        ].map((key) => localStorage.getItem(key)),
      ).toStrictEqual([null, null, null, null]);
    },
  );
});
