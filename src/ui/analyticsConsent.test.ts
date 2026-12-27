/* jscpd:ignore-start */
import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  DISCARD_CARDS_MEASUREMENT,
  DISCARD_SORT_ORDER_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
  PRIVACY_POLICY_VERSION,
  TRAINING_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  declinedMeasurementsKey,
  gatedMeasurements,
  isQualityGranted,
  policyUpdateCopy,
  readAnalyticsChoice,
  readPlayEventsConsent,
  storeAdditionsAccepted,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import { ANALYTICS_RELEASE_DATE, consentCopy } from "./analyticsRelease";
import { DISCARD_SCORED_SCHEMA_VERSION, trackEvent } from "./trackEvent";
import { describe, expect, it, jest } from "@jest/globals";
import { whileReadsFail } from "./blockedStorage.test.common";
/* jscpd:ignore-end */

const additions = [
  DISCARD_SORT_ORDER_MEASUREMENT,
  ANALYSIS_SORT_MEASUREMENT,
  TRAINING_MEASUREMENT,
  PLAY_EVENTS_MEASUREMENT,
];
const allGrants = [DECISION_QUALITY_MEASUREMENT, ...additions].join(",");

const UNANSWERED = {
  analysisSortConsented: false,
  consented: null,
  decisionQualityConsented: false,
  decisionTimeConsented: false,
  discardCardsConsented: false,
  discardSortOrderConsented: false,
  needsPolicyUpdateChoice: false,
  playEventsConsented: false,
  trainingConsented: false,
};

const choiceOf = (
  consented: boolean,
  decisionQualityConsented: boolean,
  { needsPolicyUpdateChoice = false, updated = false } = {},
) => ({
  ...(needsPolicyUpdateChoice ? { answeredPolicyVersion: "" } : {}),
  analysisSortConsented: updated,
  consented,
  decisionQualityConsented,
  decisionTimeConsented: false,
  discardCardsConsented: false,
  discardSortOrderConsented: updated,
  needsPolicyUpdateChoice,
  playEventsConsented: updated,
  trainingConsented: updated,
});

const fullChoice = choiceOf(true, true, { updated: true });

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
  return whileReadsFail((key) => key === blockedKey, act);
}

const isQualityGrantedWithout = (blockedKey: string): boolean => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  return whileUnreadable(blockedKey, () => isQualityGranted(fullChoice));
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

    expect(storeAnalyticsChoice(true)).toStrictEqual(fullChoice);
    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(allGrants);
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
        choiceOf(consent, false, { needsPolicyUpdateChoice: expected }),
      );
    },
  );

  // Either answer settles the addition alone: the analytics consent given under the earlier policy keeps its own value.
  it.each([
    {
      accepted: true,
      name: "grants all additions since July",
      storedGrant: allGrants,
    },
    { accepted: false, name: "grants nothing", storedGrant: "" },
  ])("answering the update $name", ({ accepted, storedGrant }) => {
    startWithEarlierChoice(true);

    expect(storePolicyUpdateChoice(accepted)).toStrictEqual(
      choiceOf(true, accepted, { updated: accepted }),
    );
    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(storedGrant);
    expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
  });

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
      declined: allGrants,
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
      accepted: additions.join(","),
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
    expect(localStorage.getItem(declinedMeasurementsKey)).toBe(
      additions.join(","),
    );
  });

  it("cannot grant an undisclosed measurement from analytics settings", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);

    storeMeasurementAccepted(DISCARD_CARDS_MEASUREMENT);

    expect(localStorage.getItem(acceptedMeasurementsKey)).toBe(allGrants);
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
        PLAY_EVENTS_MEASUREMENT,
        DISCARD_CARDS_MEASUREMENT,
      ].join(","),
    );

    expect(readAnalyticsChoice()).toStrictEqual(fullChoice);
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
      discardedCards: "AH,2H",
      expectedPointsLoss: 0,
      generatedFromSeed: false,
      handStartSource: "deal",
      isFirstAnalysis: true,
      isOptimal: true,
      keptCards: "3H,4H,5H,6H",
      schemaVersion: DISCARD_SCORED_SCHEMA_VERSION,
      source: "interactive",
    });

    const params = Array.from(layer[0] as IArguments).at(2) as unknown;

    expect(params).toHaveProperty("schema_version", 2);
    expect(params).not.toHaveProperty("kept_cards");
    expect(params).not.toHaveProperty("discarded_cards");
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
  const answeredDecember = () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);
    localStorage.setItem(answeredPolicyVersionKey, ANALYTICS_RELEASE_DATE);
    localStorage.setItem(
      acceptedMeasurementsKey,
      [DECISION_QUALITY_MEASUREMENT, ...additions.slice(0, -1)].join(","),
    );
    return readAnalyticsChoice();
  };

  it("withholds play until the update naming it is answered", () => {
    answeredDecember();
    localStorage.setItem(acceptedMeasurementsKey, PLAY_EVENTS_MEASUREMENT);
    const asked = readAnalyticsChoice();

    expect([asked.playEventsConsented, readPlayEventsConsent()]).toStrictEqual([
      false,
      false,
    ]);
    expect(policyUpdateCopy(asked)).toBe(consentCopy.playUpdate);
  });

  it.each([
    { accepted: true, name: "Accept grants play" },
    { accepted: false, name: "Decline keeps only the earlier grants" },
  ])("$name", ({ accepted }) => {
    const chosen = storePolicyUpdateChoice(accepted, answeredDecember());

    expect([
      chosen.playEventsConsented,
      chosen.trainingConsented,
    ]).toStrictEqual([accepted, true]);
  });

  it("can be allowed from settings after a Decline", () => {
    storePolicyUpdateChoice(false, answeredDecember());

    expect(storeAdditionsAccepted().playEventsConsented).toBe(true);
  });

  it("names both releases to a browser that missed the December one", () => {
    startWithEarlierChoice(true);

    expect(policyUpdateCopy(readAnalyticsChoice())).toBe(consentCopy.update);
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

    expect(localStorage.getItem(declinedMeasurementsKey)).toBe(allGrants);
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

describe("the training policy release", () => {
  it("uses a zero-padded ship date after both older policies and before dormant grants", () => {
    // Replace the placeholder with the actual ship date at merge.
    // Run this test again to check the format and comparison boundaries.
    expect(ANALYTICS_RELEASE_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    expect(ANALYTICS_RELEASE_DATE > "2026-07-23").toBe(true);
    expect(ANALYTICS_RELEASE_DATE > "2026-08-22").toBe(true);
    expect(ANALYTICS_RELEASE_DATE < "9999-12-31").toBe(true);
  });

  it("dates each release's additions and leaves the rest dormant", () => {
    const [sorting, analysisSort, training, play] = additions;

    expect(gatedMeasurements).toStrictEqual([
      { introducedIn: "2026-08-22", name: DECISION_QUALITY_MEASUREMENT },
      ...[sorting, analysisSort, training].map((name) => ({
        introducedIn: ANALYTICS_RELEASE_DATE,
        name,
      })),
      { introducedIn: "9999-12-31", name: DECISION_TIME_MEASUREMENT },
      { introducedIn: PRIVACY_POLICY_VERSION, name: play },
      { introducedIn: "9999-12-31", name: DISCARD_CARDS_MEASUREMENT },
    ]);
  });

  it.each([true, false])(
    "keeps the previous quality choice on update (accept = %s)",
    (accept) => {
      startWithEarlierChoice(true);
      localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");
      localStorage.setItem(
        declinedMeasurementsKey,
        DECISION_QUALITY_MEASUREMENT,
      );

      expect(storePolicyUpdateChoice(accept)).toStrictEqual(
        choiceOf(true, false, { updated: accept }),
      );
      expect(readAnalyticsChoice().needsPolicyUpdateChoice).toBe(false);
    },
  );

  it.each([true, false])(
    "ignores a stale Settings grant after switching to an earlier policy (analytics = %s)",
    (consented) => {
      startWithEarlierChoice(consented);
      storeAdditionsAccepted();

      expect(localStorage.getItem(acceptedMeasurementsKey)).toBeNull();
    },
  );

  it("asks an August opt-in once and withholds even stored additions until answered", () => {
    clearAnalyticsChoice();
    const current = storeAnalyticsChoice(true);
    localStorage.setItem(answeredPolicyVersionKey, "2026-08-22");

    expect(readAnalyticsChoice()).toStrictEqual({
      ...choiceOf(true, true, { needsPolicyUpdateChoice: true }),
      answeredPolicyVersion: "2026-08-22",
    });
    expect(storePolicyUpdateChoice(true)).toStrictEqual(current);
    expect(readAnalyticsChoice().needsPolicyUpdateChoice).toBe(false);
  });
});
