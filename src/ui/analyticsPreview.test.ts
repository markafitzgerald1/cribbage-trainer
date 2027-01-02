import {
  acceptedMeasurementsKey,
  answeredPolicyVersionKey,
  clearAnalyticsChoice,
  readAnalyticsChoice,
  storeAnalyticsChoice,
  storePolicyUpdateChoice,
} from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";

jest.mock<{ ANALYTICS_RELEASE_DATE: string; PLAY_RELEASE_DATE: string }>(
  "./analyticsRelease",
  () => ({
    ANALYTICS_RELEASE_DATE: "2026-12-11",
    PLAY_RELEASE_DATE: "2026-12-11",
  }),
);

const withoutAdditions = {
  analysisSortConsented: false,
  decisionQualityConsented: true,
  decisionTimeConsented: false,
  discardSortOrderConsented: false,
  trainingConsented: false,
};

const pending = { ...withoutAdditions, needsPolicyUpdateChoice: true };

const returnFromPreview = (previewVersion = "9999-12-30") => {
  clearAnalyticsChoice();
  storeAnalyticsChoice(true);
  localStorage.setItem(answeredPolicyVersionKey, previewVersion);
  return readAnalyticsChoice();
};

const blockGrantWrite = () => {
  const write = localStorage.setItem.bind(localStorage);
  return jest
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation((key, value) => {
      if (key === acceptedMeasurementsKey) throw new Error("storage blocked");
      write(key, value);
    });
};

describe("a release after accepting the preview policy", () => {
  it.each(["9999-12-30", "9999-12-31"])(
    "withholds preview grants at %s while asking about the release",
    (previewVersion) => {
      expect(returnFromPreview(previewVersion)).toMatchObject(pending);
    },
  );

  it("keeps the release unanswered when saving Decline fails", () => {
    const shown = returnFromPreview();
    const blocked = blockGrantWrite();
    try {
      expect(() => storePolicyUpdateChoice(false, shown)).toThrow(
        "storage blocked",
      );
    } finally {
      blocked.mockRestore();
    }

    expect(readAnalyticsChoice()).toMatchObject(pending);
  });

  it("honors a direct Decline without a prompt snapshot", () => {
    returnFromPreview();

    expect(storePolicyUpdateChoice(false)).toMatchObject(withoutAdditions);
  });

  it("honors Decline even though the preview date sorts after release", () => {
    const shown = returnFromPreview();

    expect(storePolicyUpdateChoice(false, shown)).toMatchObject({
      ...withoutAdditions,
      needsPolicyUpdateChoice: false,
    });
    expect(storeAnalyticsChoice(true)).toMatchObject(withoutAdditions);
  });

  it("keeps grants from a real policy version newer than this build", () => {
    clearAnalyticsChoice();
    storeAnalyticsChoice(true);
    localStorage.setItem(answeredPolicyVersionKey, "2026-12-22");

    expect(readAnalyticsChoice()).toMatchObject({
      ...withoutAdditions,
      analysisSortConsented: true,
      discardSortOrderConsented: true,
      trainingConsented: true,
    });
  });
});
