import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  acceptedMeasurementsKey,
  analyticsConsentKey,
  storeAnalyticsChoice,
} from "./analyticsConsent";
import {
  acceptWithoutCards,
  analysisSortEvent,
  discardReadFailures,
  setupDataLayer,
  withheldWhenReadFails,
} from "./trackEvent.test.common";
import { describe, expect, it, jest } from "@jest/globals";
import { trackEvent } from "./trackEvent";

jest.mock<typeof import("./privacyPolicyVersion")>(
  "./privacyPolicyVersion",
  (): { PRIVACY_POLICY_VERSION: string } => ({
    PRIVACY_POLICY_VERSION: "9999-12-31",
  }),
);

describe("send-time grant isolation", () => {
  it.each([
    { documentGrant: true, sharedGrant: DECISION_QUALITY_MEASUREMENT },
    { documentGrant: false, sharedGrant: ANALYSIS_SORT_MEASUREMENT },
  ])(
    "withholds analysis sort unless document and storage both grant it ($documentGrant)",
    ({ documentGrant, sharedGrant }) => {
      const dataLayer = setupDataLayer();
      const choice = {
        ...storeAnalyticsChoice(true),
        analysisSortConsented: documentGrant,
      };
      localStorage.setItem(acceptedMeasurementsKey, sharedGrant);
      trackEvent(choice, ...analysisSortEvent);

      expect(dataLayer).toHaveLength(0);
    },
  );

  it.each(discardReadFailures)(
    "drops the event on a failed consent read or only the affected group on optional read $nth",
    ({ nth, withheld }) => {
      expect(withheldWhenReadFails(nth, setupDataLayer)).toStrictEqual(
        withheld,
      );
    },
  );

  it("checks only base consent for a deal click", () => {
    const choice = acceptWithoutCards();
    const layer = setupDataLayer();
    const read = jest.spyOn(Storage.prototype, "getItem");
    try {
      trackEvent(choice, "deal_clicked", { dealNonce: "n" });

      expect(read.mock.calls).toStrictEqual([[analyticsConsentKey]]);
    } finally {
      read.mockRestore();
    }

    expect(layer).toHaveLength(1);
  });
});
