import {
  AT,
  asJson,
  decisionOf,
  storeRaw,
  storedWith,
} from "./discardTally.test.common";
import {
  clearDiscardTally,
  readDiscardTally,
  readTallyForDisplay,
  recordDiscardDecision,
} from "./discardTally";
import { describe, expect, it } from "@jest/globals";
import { isTimedOptimalDecision, summarizeDecisionTime } from "./decisionTime";
import { extendDecisionTally } from "./tallyUpdates";

const TWO_DAYS = 172_800_000;

describe("stored discard fluency", () => {
  it("keeps zero, excludes practice and legacy decisions, and uses only today's samples for today", () => {
    storeRaw(
      asJson(
        storedWith({
          records: [decisionOf({ handKey: "legacy" })],
          version: 8,
        }),
      ),
    );
    recordDiscardDecision(
      decisionOf({
        at: AT - TWO_DAYS,
        decisionActiveMs: 6789.5,
        handKey: "yesterday",
      }),
    );
    recordDiscardDecision(
      decisionOf({ decisionActiveMs: 0, handKey: "today" }),
    );
    recordDiscardDecision(
      decisionOf({
        decisionActiveMs: 30000,
        handKey: "practice",
        isPractice: true,
      }),
    );
    recordDiscardDecision(
      decisionOf({ decisionActiveMs: 9999, handKey: "today" }),
    );

    const summary = readDiscardTally(AT);

    expect(summary).toMatchObject({
      meanDecisionActiveMs: 3394.75,
      todayMeanDecisionActiveMs: 0,
    });
    expect(readTallyForDisplay().records[0]).not.toHaveProperty(
      "decisionActiveMs",
    );
    expect(readTallyForDisplay().version).toBe(10);
  });

  it("keeps the lifetime timing after a record ages out", () => {
    clearDiscardTally();
    const decision = decisionOf({ decisionActiveMs: 8 });
    const first = extendDecisionTally(readTallyForDisplay(), decision, 1);
    const pruned = extendDecisionTally(
      first,
      decisionOf({ handKey: "later" }),
      1,
    );
    storeRaw(asJson(pruned));

    expect(readDiscardTally(AT)).toHaveProperty("meanDecisionActiveMs", 8);
    expect(readDiscardTally(AT)).not.toHaveProperty(
      "todayMeanDecisionActiveMs",
    );
  });

  it.each([
    null,
    { count: -1, totalMs: 42 },
    { count: 0.5, totalMs: 42 },
    { count: 0, totalMs: 42 },
    { count: 1, totalMs: "42" },
  ])(
    "reads malformed timing totals (%p) and a negative row duration as unknown",
    (decisionTime) => {
      const stored = storedWith({
        records: [decisionOf({ decisionActiveMs: -1 })],
      });
      storeRaw(
        asJson({ ...stored, lifetime: { ...stored.lifetime, decisionTime } }),
      );

      const [record] = readTallyForDisplay().records;

      expect(record).not.toHaveProperty("decisionActiveMs");
      expect(readDiscardTally(AT)).not.toHaveProperty("meanDecisionActiveMs");
    },
  );

  it("averages today over timed decisions only", () => {
    expect(
      summarizeDecisionTime(
        { count: 2, totalMs: 6 },
        [],
        [decisionOf({ decisionActiveMs: 4 }), decisionOf({})],
      ),
    ).toStrictEqual({
      meanDecisionActiveMs: 3,
      todayMeanDecisionActiveMs: 4,
    });
  });

  it("does not count a timed best choice made in practice", () => {
    const best = { decisionActiveMs: 5, isOptimal: true };

    expect([
      isTimedOptimalDecision(decisionOf(best)),
      isTimedOptimalDecision(decisionOf({ ...best, isPractice: true })),
    ]).toStrictEqual([true, false]);
  });
});
