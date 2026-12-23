/* jscpd:ignore-start */
import {
  type PracticeAttempt,
  type PracticeRecord,
  isStoredPracticeRecord,
  updatePracticeRecords,
} from "./practiceLedger";
import { asJson, storeRaw, storedWith } from "./discardTally.test.common";
import { clearAnalyticsChoice, storeAnalyticsChoice } from "./analyticsConsent";
import { describe, expect, it, jest } from "@jest/globals";
import { readTallyForDisplay, recordPracticeAttempt } from "./discardTally";
/* jscpd:ignore-end */

jest.mock<typeof import("./privacyPolicyVersion")>(
  "./privacyPolicyVersion",
  () => ({ PRIVACY_POLICY_VERSION: ["9999", "12", "31"].join("-") }),
);

const HAND_KEY = "5H,6H,7H,8H,9H,10H|Dealer";
const AT = 1_700_000_000_000;
const update = (at: number, initial: readonly PracticeRecord[] = []) =>
  updatePracticeRecords(
    initial,
    { at, handKey: HAND_KEY, isOptimal: true },
    { consented: true, latestDecisionAt: -1, maxRecords: 100 },
  );

const attemptOf = (isOptimal: boolean, at: number): PracticeAttempt =>
  isOptimal
    ? { at, handKey: HAND_KEY, isOptimal }
    : { at, expectedPointsLoss: 1, handKey: HAND_KEY, isOptimal };
const updateWith = (outcomes: readonly boolean[]) =>
  outcomes.reduce<readonly PracticeRecord[]>(
    (practice, isOptimal, index) =>
      updatePracticeRecords(practice, attemptOf(isOptimal, AT + index), {
        consented: true,
        latestDecisionAt: -1,
        maxRecords: 100,
      }),
    [],
  );

describe("practiceTiming", () => {
  it.each([
    { firstAttemptAt: -1 },
    { masteredAt: "invalid" },
    { practiceNonce: "5H,6H" },
    { practiceNonce: 123 },
  ])("rejects invalid timing and nonce metadata %j", (metadata) => {
    const [firstAttempt] = update(AT);

    expect(isStoredPracticeRecord({ ...firstAttempt, ...metadata })).toBe(
      false,
    );
  });

  it("keeps observed first retry and first mastery times across later retries", () => {
    const first = update(AT);
    const mastered = update(AT + 2000, first);
    const later = update(AT + 5000, mastered);

    expect(later[0]).toMatchObject({
      firstAttemptAt: AT,
      masteredAt: AT + 2000,
    });
  });

  it("leaves a legacy first attempt unknown when the next retry reaches mastery", () => {
    const legacy = {
      attempts: 1,
      consecutiveSuccesses: 1,
      handKey: HAND_KEY,
      lastAttemptAt: AT,
      totalWrongLoss: 0,
      wrong: 0,
    };
    const [mastered] = update(AT + 2, [legacy]);

    expect(mastered).not.toHaveProperty("firstAttemptAt");
    expect(mastered).toHaveProperty("masteredAt", AT + 2);
  });

  it.each([
    { attempts: 4, masteredAt: null, name: "cannot rule out" },
    { attempts: 3, masteredAt: AT + 2, name: "rules out" },
  ])(
    "dates a legacy mastery only when its counts $name an earlier one",
    ({ attempts, masteredAt }) => {
      const legacy = {
        attempts,
        consecutiveSuccesses: 1,
        handKey: HAND_KEY,
        lastAttemptAt: AT,
        totalWrongLoss: 1,
        wrong: 1,
      };

      expect(update(AT + 2, [legacy])[0]).toHaveProperty(
        "masteredAt",
        masteredAt,
      );
    },
  );

  it("dates a first mastery after scattered successes it watched", () => {
    const outcomes = [true, false, true, false, true, true];

    expect(updateWith(outcomes)[0]).toHaveProperty(
      "masteredAt",
      AT + outcomes.length - 1,
    );
  });

  it("preserves an unknown timestamp for mastery already reached by a legacy record", () => {
    const legacy = {
      attempts: 2,
      consecutiveSuccesses: 2,
      handKey: HAND_KEY,
      lastAttemptAt: AT,
      totalWrongLoss: 0,
      wrong: 0,
    };

    clearAnalyticsChoice();
    storeAnalyticsChoice(true);
    storeRaw(asJson(storedWith({ practice: [legacy] })));
    recordPracticeAttempt({ at: AT + 2, handKey: HAND_KEY, isOptimal: true });

    expect(readTallyForDisplay().practice).toMatchObject([
      { attempts: 3, handKey: HAND_KEY, masteredAt: null },
    ]);
  });
});
