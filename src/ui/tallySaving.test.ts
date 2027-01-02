/* jscpd:ignore-start */
import { AT, decisionOf, withFailingWrite } from "./discardTally.test.common";
import {
  clearDiscardTally,
  discardTallyKey,
  readDiscardTally,
  recordDiscardDecision,
  recordSkippedHand,
} from "./discardTally";
import { describe, expect, it, jest } from "@jest/globals";
import { isTallyUnsaved, subscribeToTallySaving } from "./tallySaving";
import { whileReadsFail } from "./blockedStorage.test.common";
/* jscpd:ignore-end */

const recordHand = () => recordDiscardDecision(decisionOf());

const refuseAHand = () => {
  clearDiscardTally();
  withFailingWrite(recordHand);
};

const whileUnreadable = (act: () => unknown) => {
  clearDiscardTally();
  whileReadsFail((key) => key === discardTallyKey, act);
};

const countNotices = (act: () => unknown) => {
  const listener = jest.fn();
  const unsubscribe = subscribeToTallySaving(listener);
  act();
  unsubscribe();
  return listener.mock.calls.length;
};

describe("whether the history is being saved", () => {
  it("is not in doubt before anything fails", () => {
    clearDiscardTally();
    recordHand();

    expect(isTallyUnsaved()).toBe(false);
  });

  it.each([
    { fail: refuseAHand, name: "a refused write" },
    {
      fail: () => whileUnreadable(recordHand),
      name: "a hand made while storage cannot be read",
    },
  ])("is reported after $name", ({ fail }) => {
    fail();

    expect(isTallyUnsaved()).toBe(true);
  });

  it("is not reported for a failed read that lost nothing", () => {
    whileUnreadable(() => readDiscardTally(AT));

    expect(isTallyUnsaved()).toBe(false);
  });

  it("clears once a write succeeds", () => {
    refuseAHand();
    recordSkippedHand(AT);

    expect(isTallyUnsaved()).toBe(false);
  });

  it("is still reported when storage reads again but no write has worked", () => {
    whileUnreadable(recordHand);
    readDiscardTally(AT);

    expect(isTallyUnsaved()).toBe(true);
  });

  it("tells a subscriber once for a run of failures", () => {
    clearDiscardTally();
    const notices = countNotices(() =>
      withFailingWrite(() => {
        recordHand();
        recordSkippedHand(AT);
      }),
    );

    expect(notices).toBe(1);
  });

  it("tells a subscriber that saving works again", () => {
    refuseAHand();

    expect(countNotices(() => recordSkippedHand(AT))).toBe(1);
  });

  it("stops telling a subscriber that has left", () => {
    clearDiscardTally();
    const listener = jest.fn();
    subscribeToTallySaving(listener)();
    withFailingWrite(recordHand);

    expect(listener).not.toHaveBeenCalled();
  });
});
