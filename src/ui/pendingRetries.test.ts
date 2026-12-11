import {
  type PendingRetry,
  claimPendingRetry,
  pendingRetriesKey,
  readPendingRetries,
  savePendingRetry,
  updatePendingRetry,
} from "./pendingRetries";
import { describe, expect, it } from "@jest/globals";
import { clearDiscardTally } from "./discardTally";
import { withFailingWrite } from "./discardTally.test.common";

const retryAt = (at: number): PendingRetry => ({
  admission: "pending",
  at,
  discardKey: "5H,6H",
  expectedPointsLoss: 1.5,
  handKey: "5H,6H,7H,8H,9H,10H|Dealer",
  isOptimal: false,
  tableIdentity: null,
});

const storedTimes = () => readPendingRetries().map(({ at }) => at);

const storeRaw = (raw: string) => {
  clearDiscardTally();
  localStorage.setItem(pendingRetriesKey, raw);
};

describe("retries not yet in the tally", () => {
  it.each(["not json", "{}", "null", '[null, 4, {"at": "1"}, {"at": 1}]'])(
    "reads nothing from %s",
    (raw) => {
      storeRaw(raw);

      expect(readPendingRetries()).toStrictEqual([]);
    },
  );

  it("grades a retry whose stored verdict is unreadable as having none", () => {
    storeRaw(JSON.stringify([{ ...retryAt(1), admission: 5 }]));

    expect(readPendingRetries()).toStrictEqual([
      { ...retryAt(1), admission: null },
    ]);
  });

  it("keeps only the newest twenty", () => {
    clearDiscardTally();
    for (let at = 1; at <= 21; at += 1) {
      savePendingRetry(retryAt(at));
    }

    expect(storedTimes()).toHaveLength(20);
    expect(storedTimes()[0]).toBe(2);
  });

  it("hands each retry to one claimant, and does not bring it back", () => {
    clearDiscardTally();
    savePendingRetry(retryAt(1));
    savePendingRetry(retryAt(2));

    expect(claimPendingRetry(retryAt(1))).toBe(true);
    expect(claimPendingRetry(retryAt(1))).toBe(false);

    updatePendingRetry(retryAt(1));

    expect(storedTimes()).toStrictEqual([2]);
  });

  // Recording a retry that stays stored would record it again on the next load.
  it("hands none out while storage will not let it go", () => {
    clearDiscardTally();
    savePendingRetry(retryAt(1));

    expect(withFailingWrite(() => claimPendingRetry(retryAt(1)))).toBe(false);
  });

  it("says when storage refuses to keep one", () => {
    clearDiscardTally();

    expect(withFailingWrite(() => savePendingRetry(retryAt(1)))).toBe(false);
  });

  it("is forgotten with the history", () => {
    savePendingRetry(retryAt(1));
    clearDiscardTally();

    expect(storedTimes()).toStrictEqual([]);
  });
});
