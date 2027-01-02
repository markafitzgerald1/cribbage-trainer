import {
  type PendingRetry,
  claimPendingRetry,
  pendingRetriesKey,
  readPendingRetries,
  savePendingRetry,
  updatePendingRetry,
} from "./pendingRetries";
import { clearDiscardTally, dropPracticeTiming } from "./discardTally";
import { describe, expect, it } from "@jest/globals";
import { failingReads, whileReadsFail } from "./blockedStorage.test.common";
import { storeAnalyticsChoice } from "./analyticsConsent";
import { withFailingWrite } from "./discardTally.test.common";

const retryAt = (at: number): PendingRetry => ({
  admission: "pending",
  at,
  consented: false,
  discardKey: "5H,6H",
  expectedPointsLoss: 1.5,
  handKey: "5H,6H,7H,8H,9H,10H|Dealer",
  isOptimal: false,
  previousDiscardLoss: 2,
  qualityConsented: false,
  tableIdentity: null,
});

const grantedRetry = (): PendingRetry => ({
  ...retryAt(1),
  consented: true,
  qualityConsented: true,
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

  it("reads a permission flag that is not true as withheld", () => {
    storeRaw(JSON.stringify([{ ...retryAt(1), consented: "false" }]));

    expect(readPendingRetries()).toStrictEqual([retryAt(1)]);
  });

  it("drops a waiting retry's permissions when analytics is turned off", () => {
    clearDiscardTally();
    savePendingRetry(grantedRetry());
    storeAnalyticsChoice(false);
    dropPracticeTiming();

    expect(readPendingRetries()).toMatchObject([
      { consented: false, qualityConsented: false },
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

describe("retries that cannot be read", () => {
  it.each([
    { act: savePendingRetry, name: "saving", result: false },
    { act: claimPendingRetry, name: "claiming", result: false },
    {
      act: updatePendingRetry,
      name: "updating",
      result: globalThis.undefined,
    },
  ])("are left alone when $name", ({ act, result }) => {
    clearDiscardTally();
    savePendingRetry(retryAt(1));
    const stored = localStorage.getItem(pendingRetriesKey);

    expect([
      whileReadsFail(
        (key) => key === pendingRetriesKey,
        () => act(retryAt(2)),
      ),
      localStorage.getItem(pendingRetriesKey),
    ]).toStrictEqual([result, stored]);
  });
});

describe("retries read only once", () => {
  it("keep a withdrawal when the second read fails", () => {
    clearDiscardTally();
    savePendingRetry(retryAt(1));
    whileReadsFail(
      failingReads(pendingRetriesKey, (place) => place > 1),
      () => updatePendingRetry({ ...grantedRetry(), admission: null }),
    );

    expect(
      readPendingRetries().flatMap((stored) => [
        stored.admission,
        stored.consented,
        stored.qualityConsented,
      ]),
    ).toStrictEqual([null, false, false]);
  });
});
