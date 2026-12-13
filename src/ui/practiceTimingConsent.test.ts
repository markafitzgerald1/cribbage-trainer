/* jscpd:ignore-start */
import {
  TRAINING_MEASUREMENT,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
} from "./analyticsConsent";
import {
  clearDiscardTally,
  discardTallyKey,
  dropPracticeTiming,
  recordPracticeAttempt,
} from "./discardTally";
import { describe, expect, it, jest } from "@jest/globals";
/* jscpd:ignore-end */

jest.mock<typeof import("./privacyPolicyVersion")>(
  "./privacyPolicyVersion",
  () => {
    const beyondEveryRelease = "9999-12-31";
    return { PRIVACY_POLICY_VERSION: beyondEveryRelease };
  },
);

const HAND_KEY = "5H,6H,7H,8H,9H,10H|Dealer";

const retryHand = () =>
  recordPracticeAttempt({ at: Date.now(), handKey: HAND_KEY, isOptimal: true });

const savedTally = () =>
  JSON.parse(localStorage.getItem(discardTallyKey)!) as {
    practice: object[];
    revision: number;
  };

const savedKeys = () => Object.keys(savedTally().practice[0]!).sort();

const startWith = (grant: () => void) => {
  clearAnalyticsChoice();
  clearDiscardTally();
  grant();
};

const accept = () => {
  storeAnalyticsChoice(true);
  storeMeasurementAccepted(TRAINING_MEASUREMENT);
};

const DRILL_KEYS = [
  "attempts",
  "consecutiveSuccesses",
  "handKey",
  "lastAttemptAt",
  "totalWrongLoss",
  "wrong",
];

describe("practice retry ID and dates", () => {
  it.each([
    { answer: clearAnalyticsChoice, name: "no answer" },
    { answer: () => storeAnalyticsChoice(false), name: "a decline" },
  ])("saves only what the drill needs after $name", ({ answer }) => {
    startWith(answer);

    retryHand();
    retryHand();

    expect(savedKeys()).toStrictEqual(DRILL_KEYS);
  });

  it("saves them with training consent and keeps them on load", () => {
    startWith(accept);
    retryHand();
    retryHand();

    dropPracticeTiming();

    expect(savedKeys()).toStrictEqual(
      [...DRILL_KEYS, "firstAttemptAt", "masteredAt", "practiceNonce"].sort(),
    );
  });

  it("drops them after withdrawal and advances the revision", () => {
    startWith(accept);
    retryHand();
    const { revision } = savedTally();
    storeAnalyticsChoice(false);

    dropPracticeTiming();

    expect({
      keys: savedKeys(),
      revision: savedTally().revision,
    }).toStrictEqual({ keys: DRILL_KEYS, revision: revision + 1 });
  });

  it("writes nothing when there is nothing to drop", () => {
    startWith(clearAnalyticsChoice);

    dropPracticeTiming();

    expect(localStorage.getItem(discardTallyKey)).toBeNull();
  });
});
