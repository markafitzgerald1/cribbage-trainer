/* jscpd:ignore-start */
import {
  AT,
  asJson,
  decisionOf,
  noiseJudgedSuccess,
  storeRaw,
  storedRecords,
  storedWith,
  withFailingWrite,
} from "./discardTally.test.common";
import {
  type DiscardDecisionRecord,
  clearDiscardTally,
  discardTallyKey,
  dropPracticeTiming,
  readDiscardTally,
  readTallyForDisplay,
  recordDiscardDecision,
  recordPracticeAttempt,
  recordSkippedHand,
} from "./discardTally";
import {
  TRAINING_MEASUREMENT,
  clearAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
} from "./analyticsConsent";
import { describe, expect, it } from "@jest/globals";
import { failingReads, whileReadsFail } from "./blockedStorage.test.common";
/* jscpd:ignore-end */

const withUnreadableTally = function withUnreadableTally<Result>(
  act: () => Result,
): Result {
  return whileReadsFail((key) => key === discardTallyKey, act);
};

const storedTally = () => localStorage.getItem(discardTallyKey);

const storeHistory = () => {
  clearDiscardTally();
  recordDiscardDecision(decisionOf({ handKey: "decided" }));
  recordPracticeAttempt(noiseJudgedSuccess(1));
};

const storedHandKeys = () =>
  (storedRecords() as readonly DiscardDecisionRecord[]).map(
    ({ handKey }) => handKey,
  );

const recordHand = (handKey: string) =>
  recordDiscardDecision(decisionOf({ handKey }));

describe("a tally that cannot be read", () => {
  it.each([
    { name: "a decision", write: () => recordHand("new") },
    { name: "a skipped hand", write: () => recordSkippedHand(AT) },
    {
      name: "a practice attempt",
      write: () => recordPracticeAttempt(noiseJudgedSuccess(2)),
    },
  ])("is not written over by $name", ({ write }) => {
    storeHistory();
    const history = storedTally();
    withUnreadableTally(write);

    expect(storedTally()).toBe(history);
  });

  it("is not written over after a read that fails only once", () => {
    storeHistory();
    const history = storedTally();
    whileReadsFail(
      failingReads(discardTallyKey, (place) => place === 1),
      () => recordSkippedHand(AT),
    );

    expect(storedTally()).toBe(history);
  });

  it("keeps the session's hands on screen meanwhile", () => {
    clearDiscardTally();
    withUnreadableTally(() => {
      recordHand("one");
      recordHand("two");
    });

    expect(withUnreadableTally(() => readDiscardTally(AT)).decisions).toBe(2);
  });

  it("shows a refused write's hand while unreadable", () => {
    clearDiscardTally();
    withFailingWrite(() => recordHand("refused"));

    expect(withUnreadableTally(() => readDiscardTally(AT)).decisions).toBe(1);
  });

  it.each([
    {
      decisions: 4,
      // A history kept before revisions existed counts as revision 0, which an empty tally also does.
      name: "the stored history and the hands recorded while it was unreadable",
      prepare: () => storeRaw(asJson(storedWith({}))),
    },
    {
      decisions: 4,
      name: "hands a refused write left pending",
      prepare: () => {
        storeHistory();
        withFailingWrite(() => recordHand("refused"));
      },
    },
  ])("keeps $name", ({ prepare, decisions }) => {
    prepare();
    withUnreadableTally(() => recordHand("unseen"));

    expect(recordHand("after").decisions).toBe(decisions);
  });

  it("reports a practice attempt as not durable", () => {
    storeHistory();
    const durability: boolean[] = [];
    withUnreadableTally(() =>
      recordPracticeAttempt(noiseJudgedSuccess(2), (_was, _now, isDurable) =>
        durability.push(isDurable),
      ),
    );

    expect(durability).toStrictEqual([false]);
  });

  it.each([
    {
      handKeys: ["decided", "unseen", "after"],
      held: () => recordHand("unseen"),
      name: "a decision",
      next: () => recordHand("after"),
    },
    {
      handKeys: ["decided", "unseen"],
      held: () => recordHand("unseen"),
      name: "a decision, even through a write that changes nothing",
      next: () => recordHand("decided"),
    },
  ])("writes $name held while unreadable", ({ held, next, handKeys }) => {
    storeHistory();
    withUnreadableTally(held);
    next();

    expect(storedHandKeys()).toStrictEqual(handKeys);
  });

  it("keeps the first choice made while unreadable", () => {
    storeHistory();
    withUnreadableTally(() =>
      recordDiscardDecision(decisionOf({ discardKey: "AH,2H" })),
    );
    recordDiscardDecision(decisionOf({ discardKey: "3H,4H" }));

    expect(readTallyForDisplay().records[1]?.discardKey).toBe("AH,2H");
  });

  it("writes a practice attempt held while unreadable", () => {
    storeHistory();
    withUnreadableTally(() =>
      recordPracticeAttempt({ ...noiseJudgedSuccess(2), at: AT + 1 }),
    );
    recordHand("after");

    expect(readTallyForDisplay().attemptLog).toHaveLength(2);
  });

  it("forgets held writes when the tally is cleared", () => {
    storeHistory();
    withUnreadableTally(() => recordHand("unseen"));
    clearDiscardTally();
    recordHand("after");

    expect(storedHandKeys()).toStrictEqual(["after"]);
  });

  it("logs a retry once when it is recorded again while unreadable", () => {
    storeHistory();
    withUnreadableTally(() => recordPracticeAttempt(noiseJudgedSuccess(1)));
    recordHand("after");

    expect([
      readTallyForDisplay().attemptLog?.length,
      readTallyForDisplay().practice[0]?.consecutiveSuccesses,
    ]).toStrictEqual([1, 1]);
  });

  it("does not replay a choice it refused", () => {
    storeHistory();
    const another = storedTally()!.replace('"revision":2', '"revision":9');
    withFailingWrite(() => recordHand("refused"));
    withUnreadableTally(() => recordSkippedHand(AT, "unseen"));
    withUnreadableTally(() => recordHand("refused"));
    localStorage.setItem(discardTallyKey, another);
    recordHand("after");

    expect(storedHandKeys()).toStrictEqual(["decided", "after"]);
  });

  it("charges no skip for a hand the stored history had decided", () => {
    storeHistory();
    withUnreadableTally(() => recordSkippedHand(AT, "decided"));
    recordHand("after");

    expect(readDiscardTally(AT).skippedHands).toBe(0);
  });

  it("writes a held skip once across a refused write", () => {
    storeHistory();
    withUnreadableTally(() => recordSkippedHand(AT, "unseen"));
    withFailingWrite(() => recordHand("refused"));
    recordHand("after");

    expect(readDiscardTally(AT).skippedHands).toBe(1);
  });
});

const grantTraining = () => {
  storeAnalyticsChoice(true);
  storeMeasurementAccepted(TRAINING_MEASUREMENT);
};

const withdrawThenGrantAgain = () => {
  storeAnalyticsChoice(false);
  withUnreadableTally(dropPracticeTiming);
  grantTraining();
};

const retryWithTiming = () =>
  recordPracticeAttempt(noiseJudgedSuccess(2), () => null);

const startWithTraining = () => {
  clearAnalyticsChoice();
  clearDiscardTally();
  grantTraining();
};

const storeDatedRetry = () => {
  startWithTraining();
  retryWithTiming();
};

describe("practice dates withdrawn while the tally cannot be read", () => {
  it.each([
    {
      name: "stored ones",
      prepare: () => {
        storeDatedRetry();
        withdrawThenGrantAgain();
      },
    },
    {
      name: "held ones",
      prepare: () => {
        startWithTraining();
        withUnreadableTally(retryWithTiming);
        withdrawThenGrantAgain();
      },
    },
  ])("stay removed for $name", ({ prepare }) => {
    prepare();
    recordHand("after");

    expect(Object.keys(readTallyForDisplay().practice[0]!)).not.toContain(
      "firstAttemptAt",
    );
  });
});
