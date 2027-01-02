import {
  buildContinuousDecisionPoints,
  countRollingSkips,
  masteredHandKeysOf,
} from "./discardQualityTrendRolling";
import { decisionOf, noiseAdmission } from "./discardTally.test.common";
import { describe, expect, it } from "@jest/globals";
import {
  runTrend,
  sequentialDecisions,
  storedTallyOf,
  withTruncatedDecisionHistory,
  withTruncatedSkipHistory,
} from "./discardQualityTrend.test.common";
import { MAX_RECORDS } from "./discardTally";
import { computeDiscardQualityTrend } from "./discardQualityTrend";
import { createTestPracticeRecord } from "./mistakeQueue.test.common";

const masteredKeys = (...handKeys: string[]): ReadonlySet<string> =>
  masteredHandKeysOf(
    handKeys.map((handKey) =>
      createTestPracticeRecord({ consecutiveSuccesses: 2, handKey }),
    ),
  );

describe("masteredHandKeysOf", () => {
  it("keeps only the hands with two or more consecutive successes", () => {
    const keys = masteredHandKeysOf([
      createTestPracticeRecord({ consecutiveSuccesses: 2, handKey: "twice" }),
      createTestPracticeRecord({ consecutiveSuccesses: 3, handKey: "thrice" }),
      createTestPracticeRecord({ consecutiveSuccesses: 1, handKey: "once" }),
    ]);

    expect([...keys].sort()).toStrictEqual(["thrice", "twice"]);
  });

  it("is empty when nothing has been drilled", () => {
    expect(masteredHandKeysOf([]).size).toBe(0);
  });
});

describe("buildContinuousDecisionPoints mastered marking", () => {
  const records = [
    decisionOf({ expectedPointsLoss: 0.5, handKey: "since-mastered" }),
    decisionOf({ expectedPointsLoss: 0.4, handKey: "still-open" }),
    decisionOf({
      expectedPointsLoss: 0,
      handKey: "since-mastered",
      isOptimal: true,
    }),
  ];

  it("marks a sub-optimal decision whose hand is now mastered", () => {
    const points = buildContinuousDecisionPoints(records, 20, {
      masteredHandKeys: masteredKeys("since-mastered"),
    });

    // The optimal decision on the same hand is never mastered: nothing was wrong.
    expect(points.map((point) => point.isMastered)).toStrictEqual([
      true,
      false,
      false,
    ]);
  });

  it("marks nothing mastered without a mastered-key set", () => {
    const points = buildContinuousDecisionPoints(records, 20);

    expect(points.every((point) => !point.isMastered)).toBe(true);
  });

  it("requires both an admitted mistake and a valid hand key for practice eligibility", () => {
    const validHandKey = "5H,6H,7H,8H,9H,10H|Dealer";
    const points = buildContinuousDecisionPoints(
      [
        decisionOf({ expectedPointsLoss: 0.5, handKey: validHandKey }),
        decisionOf({ expectedPointsLoss: 0.5, handKey: "still-open" }),
        decisionOf({
          expectedPointsLoss: 0,
          handKey: validHandKey,
          isOptimal: true,
        }),
      ],
      20,
    );

    expect(points.map((point) => point.isPracticeEligible)).toStrictEqual([
      true,
      false,
      false,
    ]);
  });
});

describe("buildContinuousDecisionPoints within-noise marking (#774)", () => {
  const validHandKey = "5H,6H,7H,8H,9H,10H|Dealer";

  it("handles empty arrays for continuous decision points and rolling skips", () => {
    expect(buildContinuousDecisionPoints([], 20)).toStrictEqual([]);
    expect(countRollingSkips([], 20, [{ at: 1000 }])).toStrictEqual([]);
  });

  it("marks a decision recorded as within noise, never as mastered or to practice", () => {
    const [point] = buildContinuousDecisionPoints(
      [
        decisionOf({
          handKey: validHandKey,
          recordedAdmission: noiseAdmission,
        }),
      ],
      20,
      { masteredHandKeys: masteredKeys(validHandKey) },
    );

    expect(point).toStrictEqual(
      expect.objectContaining({
        isMastered: false,
        isPracticeEligible: false,
        isWithinNoise: true,
      }),
    );
  });

  it("leaves recorded mistakes, legacy, pending and zero-loss decisions outside the noise", () => {
    const points = buildContinuousDecisionPoints(
      [
        decisionOf({
          recordedAdmission: { ...noiseAdmission, eligible: true },
        }),
        decisionOf({ handKey: "legacy" }),
        decisionOf({ handKey: validHandKey, recordedAdmission: "pending" }),
        decisionOf({ expectedPointsLoss: 0, isOptimal: false }),
      ],
      20,
      { masteredHandKeys: masteredKeys(validHandKey) },
    );

    expect(
      points.map(({ isMastered, isPracticeEligible, isWithinNoise }) => ({
        isMastered,
        isPracticeEligible,
        isWithinNoise,
      })),
    ).toStrictEqual(
      Array.from({ length: 4 }, () => ({
        isMastered: false,
        isPracticeEligible: false,
        isWithinNoise: false,
      })),
    );
  });
});

describe("rolling chart range", () => {
  it.each([
    { isRetained: false, truncate: withTruncatedSkipHistory },
    { isRetained: true, truncate: withTruncatedDecisionHistory },
  ])(
    "marks line ordinals as retained only when decision history is truncated ($isRetained)",
    ({ isRetained, truncate }) => {
      const tally = truncate(storedTallyOf(sequentialDecisions(1, "range")));
      const trend = computeDiscardQualityTrend(tally, {
        granularity: "rolling20",
        rollingRange: "all",
      });

      expect(trend.rollingMeans?.[0]).toMatchObject({ isRetained, ordinal: 1 });
    },
  );

  it("keeps the full cap and uses earlier decisions to warm up Last 500", () => {
    const records = sequentialDecisions(MAX_RECORDS, "full").map(
      (record, index) => ({
        ...record,
        expectedPointsLoss: Number(index < MAX_RECORDS - 500),
      }),
    );
    const all = runTrend(records, {
      granularity: "rolling50",
      rollingRange: "all",
    });
    const recent = runTrend(records, {
      granularity: "rolling50",
      rollingRange: "500",
    });

    expect(all.rollingMeans).toHaveLength(MAX_RECORDS);
    expect(recent.rollingMeans).toHaveLength(500);
    expect(recent.rollingMeans?.[0]).toMatchObject({
      ordinal: 9501,
      rollingMeanLoss: 0.98,
    });
    expect(recent.rollingMeans?.at(-1)).toMatchObject({
      ordinal: MAX_RECORDS,
      rollingMeanLoss: 0,
    });
    expect(recent.buckets).toStrictEqual(all.buckets);
  });
});
