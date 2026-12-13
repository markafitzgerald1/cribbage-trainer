/* jscpd:ignore-start */
import {
  TRAINING_MEASUREMENT,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
} from "../ui/analyticsConsent";
import { analysisOf, committedHarness } from "./usePracticeDrill.test.common";
import {
  clearDiscardTally,
  discardTallyKey,
  recordPracticeAttempt,
} from "../ui/discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { renderTrainer } from "./Trainer.test.common";
/* jscpd:ignore-end */

jest.mock<typeof import("../ui/privacyPolicyVersion")>(
  "../ui/privacyPolicyVersion",
  () => {
    const beyondEveryRelease = "9999-12-31";
    return { PRIVACY_POLICY_VERSION: beyondEveryRelease };
  },
);

const savedRecord = () =>
  (
    JSON.parse(localStorage.getItem(discardTallyKey)!) as {
      practice: object[];
    }
  ).practice[0]!;

describe("trainer load without training consent", () => {
  it("drops a practice ID and dates saved earlier", () => {
    clearDiscardTally();
    storeAnalyticsChoice(true);
    storeMeasurementAccepted(TRAINING_MEASUREMENT);
    recordPracticeAttempt(
      {
        at: 1000,
        handKey: "5H,6H,7H,8H,9H,10H|Dealer",
        isOptimal: true,
      },
      jest.fn(),
    );
    const earlier = savedRecord();
    clearAnalyticsChoice();

    renderTrainer();

    expect(
      [earlier, savedRecord()].map((record) =>
        Object.hasOwn(record, "practiceNonce"),
      ),
    ).toStrictEqual([true, false]);
  });

  it("saves no ID for a retry committed before the grant", () => {
    clearAnalyticsChoice();
    const harness = committedHarness();
    storeAnalyticsChoice(true);
    storeMeasurementAccepted(TRAINING_MEASUREMENT);

    harness.render(analysisOf(true, 0));

    expect(Object.hasOwn(savedRecord(), "practiceNonce")).toBe(false);
  });
});
