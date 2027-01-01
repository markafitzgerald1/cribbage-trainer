/* jscpd:ignore-start */
import {
  AT,
  asJson,
  decisionOf,
  noiseJudgedSuccess,
  storeRaw,
  storedWith,
  withFailingWrite,
} from "./discardTally.test.common";
import {
  clearDiscardTally,
  discardTallyKey,
  readDiscardTally,
  recordDiscardDecision,
  recordPracticeAttempt,
  recordSkippedHand,
} from "./discardTally";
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
      decisions: 3,
      // A history kept before revisions existed counts as revision 0, which an empty tally also does.
      name: "the stored history over hands recorded while it was unreadable",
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
});
