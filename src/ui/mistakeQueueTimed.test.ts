import {
  createMockTally,
  createTestMistakeRecord,
  createTestPracticeRecord,
} from "./mistakeQueue.test.common";
import { describe, expect, it } from "@jest/globals";
import { buildMistakeQueue } from "./mistakeQueue";

describe("mistake queue with timed best choices", () => {
  it("grades only mistakes by loss when timed best choices join the queue", () => {
    const mistakes = ["AH", "2H", "3H", "4H"].map((card, index) =>
      createTestMistakeRecord({
        expectedPointsLoss: index + 1,
        handKey: `${card},7S,8S,9S,10S,JS|Pone`,
      }),
    );
    const optimal = ["QS", "KS", "QD", "KD"].map((card) =>
      createTestMistakeRecord({
        decisionActiveMs: 1,
        expectedPointsLoss: 0,
        handKey: `${card},2C,3C,4C,5C,6C|Pone`,
        isOptimal: true,
      }),
    );
    const records = [...mistakes, ...optimal];
    const quantiles = (includeTimedOptimal: boolean) =>
      Object.fromEntries(
        buildMistakeQueue(
          createMockTally({ records }),
          includeTimedOptimal,
        ).map((item) => [item.handKey, item.lossQuantile]),
      );
    const optimalQuantiles = Object.fromEntries(
      optimal.map(({ handKey }) => [handKey, null]),
    );

    expect(quantiles(true)).toStrictEqual({
      ...quantiles(false),
      ...optimalQuantiles,
    });
  });

  it("keeps a best choice labeled after a wrong practice attempt", () => {
    const record = createTestMistakeRecord({
      decisionActiveMs: 1,
      expectedPointsLoss: 0,
      isOptimal: true,
    });
    const practice = createTestPracticeRecord({
      totalWrongLoss: 1,
      wrong: 1,
    });

    expect(
      buildMistakeQueue(
        createMockTally({ practice: [practice], records: [record] }),
        true,
      ),
    ).toMatchObject([{ isBestChoice: true, wrong: 1 }]);
  });
});
