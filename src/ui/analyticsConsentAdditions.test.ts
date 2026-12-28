import {
  ANALYSIS_SORT_MEASUREMENT,
  DECISION_QUALITY_MEASUREMENT,
  DECISION_TIME_MEASUREMENT,
  PRIVACY_POLICY_VERSION,
  clearAnalyticsChoice,
  declinedMeasurementsKey,
  readAnalyticsChoice,
  readDecisionTimeConsent,
  storeAdditionsAccepted,
  storeAnalyticsChoice,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import { describe, expect, it } from "@jest/globals";

describe("persisted analytics consent contract", () => {
  it("grants only release additions and preserves a declined quality choice", () => {
    clearAnalyticsChoice();
    localStorage.setItem("analyticsConsent-2026-07-23", "true");
    storePolicyUpdateChoice(false);

    const updated = storeAdditionsAccepted();

    expect(updated).toMatchObject({
      analysisSortConsented: true,
      consented: true,
      decisionQualityConsented: false,
      discardCardsConsented: false,
      discardSortOrderConsented: true,
      needsPolicyUpdateChoice: false,
      trainingConsented: true,
    });
    expect(localStorage.getItem(declinedMeasurementsKey)).toBe(
      DECISION_QUALITY_MEASUREMENT,
    );
  });

  it("reads returning browser choices from the persisted storage key names", () => {
    clearAnalyticsChoice();
    localStorage.setItem("analyticsConsent-2026-07-23", "true");
    localStorage.setItem("analyticsPolicyAnswered", "2026-08-22");
    localStorage.setItem(
      "analyticsAcceptedMeasurements",
      [DECISION_QUALITY_MEASUREMENT, ANALYSIS_SORT_MEASUREMENT].join(","),
    );

    expect(readAnalyticsChoice()).toMatchObject({
      analysisSortConsented: false,
      answeredPolicyVersion: "2026-08-22",
      consented: true,
      decisionQualityConsented: true,
      needsPolicyUpdateChoice: true,
    });

    localStorage.setItem("analyticsPolicyAnswered", PRIVACY_POLICY_VERSION);

    expect(readAnalyticsChoice()).toMatchObject({
      analysisSortConsented: true,
      decisionQualityConsented: true,
      needsPolicyUpdateChoice: false,
    });

    clearAnalyticsChoice();
    localStorage.setItem("analyticsConsent-2026-07-23", "false");
    localStorage.setItem(
      "analyticsDeclinedMeasurements",
      DECISION_QUALITY_MEASUREMENT,
    );

    expect(storeAnalyticsChoice(true)).toMatchObject({
      consented: true,
      decisionQualityConsented: false,
    });
  });

  it("withholds decision time consent while dormant", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);
    localStorage.setItem(
      "analyticsAcceptedMeasurements",
      DECISION_TIME_MEASUREMENT,
    );

    expect(readDecisionTimeConsent()).toBe(false);
  });
});
