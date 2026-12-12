import {
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";

jest.mock<{ ANALYTICS_RELEASE_DATE: string }>("./analyticsRelease", () => ({
  ANALYTICS_RELEASE_DATE: "2026-12-11",
}));

const withoutAdditions = {
  analysisSortConsented: false,
  decisionQualityConsented: true,
  decisionTimeConsented: false,
  discardSortOrderConsented: false,
  trainingConsented: false,
};

const returnFromPreview = () => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  localStorage.setItem(answeredPolicyVersionKey, "9999-12-30");
  return readAnalyticsChoice();
};

describe("a release after accepting the preview policy", () => {
  it("withholds the preview grants while asking about the release", () => {
    expect(returnFromPreview()).toMatchObject({
      ...withoutAdditions,
      needsPolicyUpdateChoice: true,
    });
  });

  it("honors Decline even though the preview date sorts after release", () => {
    const shown = returnFromPreview();

    expect(storePolicyUpdateChoice(false, shown)).toMatchObject({
      ...withoutAdditions,
      needsPolicyUpdateChoice: false,
    });
    expect(storeAnalyticsChoice(true)).toMatchObject(withoutAdditions);
  });
});
