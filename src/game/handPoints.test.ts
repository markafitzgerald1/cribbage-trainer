import { type Card, CARDS as card, parseCard } from "./Card";
import {
  HAND_POINTS,
  type HandPoints,
  cribPoints,
  handPoints,
  scoreParts,
} from "./handPoints";
import { describe, expect, it } from "@jest/globals";
import { parseCards } from "./parseCards.common";

const {
  PAIR,
  PAIRS_ROYALE,
  DOUBLE_PAIRS_ROYALE,
  FIFTEEN_TWO,
  FIFTEEN_FOUR,
  FIFTEEN_SIX,
  FIFTEEN_EIGHT,
} = HAND_POINTS;

const expectTypePoints = (
  keep: readonly Card[],
  type: keyof HandPoints,
  expectedPoints: number,
) => expect(handPoints(keep)[type]).toBe(expectedPoints);

const parsePhysicalCards = (cards: string): readonly Card[] =>
  cards.split(",").map(parseCard);

const describeParts = (cards: string, crib: boolean) =>
  scoreParts(parsePhysicalCards(cards), crib).map(
    ({ cards: used, points, type }) =>
      `${type} ${points}: ${used.map((part) => `${part.rankLabel}${part.suit}`).join(" ")}`,
  );

describe("scoreParts", () => {
  it.each([
    {
      cards: "3H,4H,5H,8S,3S",
      crib: false,
      expected: [
        "fifteen 2: 3♥ 4♥ 8♠",
        "fifteen 2: 3♥ 4♥ 5♥ 3♠",
        "fifteen 2: 4♥ 8♠ 3♠",
        "pair 2: 3♥ 3♠",
        "run 3: 3♥ 4♥ 5♥",
        "run 3: 3♠ 4♥ 5♥",
      ],
      name: "a double run and the pair",
    },
    {
      cards: "2H,4H,6H,8H,QS",
      crib: false,
      expected: ["flush 4: 2♥ 4♥ 6♥ 8♥"],
      name: "a four-card hand flush without the cut",
    },
    {
      cards: "2H,4H,6H,8H,QS",
      crib: true,
      expected: [],
      name: "no four-card crib flush",
    },
    {
      cards: "2H,4H,6H,8H,QH",
      crib: true,
      expected: ["flush 5: 2♥ 4♥ 6♥ 8♥ Q♥"],
      name: "a five-card flush with the cut",
    },
  ])("lists $name", ({ cards, crib, expected }) => {
    expect(describeParts(cards, crib)).toStrictEqual(expected);
  });

  it("adds up to every type's total in a twenty-nine hand", () => {
    const cards = parsePhysicalCards("5H,5S,5D,JC,5C");
    const parts = scoreParts(cards, false);
    const sum = (type: string) =>
      parts
        .filter((part) => part.type === type)
        .reduce((total, { points }) => total + points, 0);

    expect({
      fifteens: sum("fifteen"),
      flushes: sum("flush"),
      nobs: sum("nobs"),
      pairs: sum("pair"),
      runs: sum("run"),
      total: parts.reduce((total, { points }) => total + points, 0),
    }).toStrictEqual({ ...handPoints(cards), total: 29 });
  });
});

describe("cribPoints", () => {
  it.each([
    { flushes: 0, starter: "6S" },
    { flushes: 5, starter: "6H" },
  ])("scores $flushes flush points with $starter", ({ flushes, starter }) => {
    expect(
      cribPoints(parsePhysicalCards(`AH,2H,3H,4H,${starter}`)),
    ).toMatchObject({
      flushes,
      total: 6 + flushes,
    });
  });
});

describe("handPoints", () => {
  describe("pairs", () => {
    const expectPairsPoints = (keep: readonly Card[], expectedPoints: number) =>
      expectTypePoints(keep, "pairs", expectedPoints);

    it("empty hand", () => {
      expectPairsPoints(parseCards(""), 0);
    });

    it("single card hand", () => {
      expectPairsPoints(parseCards("7"), 0);
    });

    describe("two card hand", () => {
      it("two equal rank cards", () => {
        expectPairsPoints(parseCards("Q,Q"), PAIR);
      });

      it("two unequal rank cards", () => {
        expectPairsPoints(parseCards("7,8"), 0);
      });

      it("same count unequal rank cards", () => {
        expectPairsPoints(parseCards("10,J"), 0);
      });
    });

    describe("three card hand", () => {
      it("three unequal rank cards", () => {
        expectPairsPoints(parseCards("2,3,K"), 0);
      });

      it("two equal rank cards", () => {
        expectPairsPoints(parseCards("4,8,4"), PAIR);
      });

      it("three equal rank cards", () => {
        expectPairsPoints(parseCards("6,6,6"), PAIRS_ROYALE);
      });
    });

    describe("four card hand", () => {
      it("four unequal rank cards", () => {
        expectPairsPoints(parseCards("8,A,J,4"), 0);
      });

      it("one pair", () => {
        expectPairsPoints(parseCards("5,2,9,5"), PAIR);
      });

      it("two distinct pairs", () => {
        const PAIR_COUNT = 2;
        expectPairsPoints(parseCards("Q,4,Q,4"), PAIR_COUNT * PAIR);
      });

      it("three of a kind", () => {
        expectPairsPoints(parseCards("8,8,10,8"), PAIRS_ROYALE);
      });

      it("four of a kind", () => {
        expectPairsPoints(parseCards("A,A,A,A"), DOUBLE_PAIRS_ROYALE);
      });
    });
  });

  describe("fifteens", () => {
    const expectFifteensPoints = (
      keep: readonly Card[],
      expectedPoints: number,
    ) => expectTypePoints(keep, "fifteens", expectedPoints);

    it("empty hand", () => {
      expectFifteensPoints(parseCards(""), 0);
    });

    it("single card hand", () => {
      expectFifteensPoints(parseCards("9"), 0);
    });

    describe("two card hand", () => {
      it("with equal card ranks", () => {
        expectFifteensPoints(parseCards("8,8"), 0);
      });

      it("with base one ranks that add up to 15", () => {
        expectFifteensPoints(parseCards("3,Q"), 0);
      });

      it("with counts that add up to 15", () => {
        expectFifteensPoints(parseCards("9,6"), FIFTEEN_TWO);
      });

      it("with counts but not ranks that add up to 15", () => {
        expectFifteensPoints(parseCards("5,K"), FIFTEEN_TWO);
      });
    });

    describe("three card hand", () => {
      it("with no fifteens", () => {
        expectFifteensPoints(parseCards("4,7,9"), 0);
      });

      it("with a two-card fifteen", () => {
        expectFifteensPoints(parseCards("7,8,A"), FIFTEEN_TWO);
      });

      it("with a three-card fifteen", () => {
        expectFifteensPoints(parseCards("4,Q,A"), FIFTEEN_TWO);
      });

      it("with two fifteens", () => {
        expectFifteensPoints(parseCards("6,9,6"), FIFTEEN_FOUR);
      });
    });

    describe("four card hand", () => {
      it("with no fifteens", () => {
        expectFifteensPoints(parseCards("2,4,6,8"), 0);
      });

      it("with one two-card fifteen", () => {
        expectFifteensPoints(parseCards("7,6,8,10"), FIFTEEN_TWO);
      });

      it("with one three-card fifteen", () => {
        expectFifteensPoints(parseCards("7,6,A,2"), FIFTEEN_TWO);
      });

      it("with one four-card fifteen", () => {
        expectFifteensPoints(parseCards("7,6,A,A"), FIFTEEN_TWO);
      });

      it("with two distinct fifteens", () => {
        expectFifteensPoints(parseCards("Q,5,9,6"), FIFTEEN_FOUR);
      });

      it("with two distinct overlapping two-card fifteens", () => {
        expectFifteensPoints(parseCards("K,5,5,4"), FIFTEEN_FOUR);
      });

      it("with two distinct overlapping three-card fifteens", () => {
        expectFifteensPoints(parseCards("Q,J,4,A"), FIFTEEN_FOUR);
      });

      it("with three distinct two-card fifteens", () => {
        expect(handPoints(parseCards("K,J,10,5")).fifteens).toBe(FIFTEEN_SIX);
      });

      it("with three distinct three-card fifteens", () => {
        expect(handPoints(parseCards("7,4,4,4")).fifteens).toBe(FIFTEEN_SIX);
      });

      it("with four distinct two-card fifteens", () => {
        expect(handPoints(parseCards("8,8,7,7")).fifteens).toBe(FIFTEEN_EIGHT);
      });

      it("with four distinct three-card fifteens", () => {
        expect(handPoints(parseCards("J,5,5,5")).fifteens).toBe(FIFTEEN_EIGHT);
      });

      it("with four fives", () => {
        expect(handPoints(parseCards("5,5,5,5")).fifteens).toBe(FIFTEEN_EIGHT);
      });
    });
  });

  const RUN = 3;

  describe("runs", () => {
    const expectRunsPoints = (keep: readonly Card[], expectedPoints: number) =>
      expectTypePoints(keep, "runs", expectedPoints);

    it("empty hand", () => {
      expectRunsPoints([], 0);
    });

    it("single card hand", () => {
      expectRunsPoints([card.EIGHT], 0);
    });

    describe("two card hand", () => {
      it("two cards with adjacent ranks", () => {
        expectRunsPoints(parseCards("5,4"), 0);
      });

      it("two cards with non-adjacent ranks", () => {
        expectRunsPoints(parseCards("A,8"), 0);
      });
    });

    describe("three card hand", () => {
      it("with no adjacent ranked cards", () => {
        expectRunsPoints(parseCards("6,A,J"), 0);
      });

      it("with two adjacent ranked cards", () => {
        expectRunsPoints(parseCards("6,7,J"), 0);
      });

      it("with three adjacent ranked cards", () => {
        expectRunsPoints(parseCards("7,6,5"), RUN);
      });

      it("with three adjacent count but not rank cards", () => {
        expectRunsPoints(parseCards("8,9,J"), 0);
      });

      it("with three adjacent ascending ranked cards", () => {
        expectRunsPoints(parseCards("A,2,3"), RUN);
      });

      it("with three adjacent descending ranked cards", () => {
        expectRunsPoints(parseCards("K,Q,J"), RUN);
      });
    });

    const LONG_RUN = 4;

    describe("four card hand", () => {
      it("with no adjacent ranked cards", () => {
        expectRunsPoints(parseCards("2,5,9,K"), 0);
      });

      it("with two adjacent ranked cards", () => {
        expectRunsPoints(parseCards("2,5,6,K"), 0);
      });

      it("with three adjacent ranked cards", () => {
        expectRunsPoints(parseCards("4,5,6,K"), RUN);
      });

      it("with four adjacent ranked cards", () => {
        expectRunsPoints(parseCards("4,5,6,7"), LONG_RUN);
      });

      it("with two overlapping sets of three adjacent ranked cards", () => {
        const RUN_COUNT = 2;
        expectRunsPoints(parseCards("A,3,2,3"), RUN_COUNT * RUN);
      });
    });

    const DOUBLE_LONG_RUN = 5;

    describe("four card hand with starter", () => {
      it("with five adjacent ranked cards", () => {
        expectRunsPoints(parseCards("9,K,10,J,Q"), DOUBLE_LONG_RUN);
      });
    });
  });

  describe("total", () => {
    const expectTotalPoints = (keep: readonly Card[], expectedPoints: number) =>
      expectTypePoints(keep, "total", expectedPoints);

    it("fifteen and a run", () => {
      expectTotalPoints(parseCards("8,9,7"), FIFTEEN_TWO + RUN);
    });

    it("fifteen and a pair", () => {
      expectTotalPoints(parseCards("7,4,4"), FIFTEEN_TWO + PAIR);
    });

    it("pair and two runs", () => {
      const expectedRunCount = 2;
      expectTotalPoints(parseCards("J,J,K,Q"), PAIR + expectedRunCount * RUN);
    });

    it("two fifteens, one pair and two runs", () => {
      const expectedRunCount = 2;
      expectTotalPoints(
        parseCards("6,7,8,8"),
        FIFTEEN_FOUR + PAIR + expectedRunCount * RUN,
      );
    });

    it("four fifteens and two pairs", () => {
      const expectedPairCount = 2;
      expectTotalPoints(
        parseCards("10,10,5,5"),
        FIFTEEN_EIGHT + expectedPairCount * PAIR,
      );
    });

    it("two fifteens and a pair", () => {
      expectTotalPoints(parseCards("Q,Q,3,2"), FIFTEEN_FOUR + PAIR);
    });
  });

  describe("nobs", () => {
    it("no jack in hand", () => {
      expect(handPoints(parseCards("A,2,3,4,7")).nobs).toBe(0);
    });

    it("jack in hand but wrong suit for cut card", () => {
      const handWithHeartJackAndClubCut = parsePhysicalCards("JH,2C,3D,4S,5C");

      expect(handPoints(handWithHeartJackAndClubCut).nobs).toBe(0);
    });

    it("jack in hand with matching suit for cut card", () => {
      const handWithHeartJackAndHeartCut = parsePhysicalCards("JH,2C,3D,4S,7H");
      const threeCardRunPoints = 3 * HAND_POINTS.RUN_PER_CARD;
      const expectedTotal =
        HAND_POINTS.FIFTEEN_TWO + threeCardRunPoints + HAND_POINTS.NOBS;

      const points = handPoints(handWithHeartJackAndHeartCut);

      expect(points.nobs).toBe(HAND_POINTS.NOBS);
      expect(points.total).toBe(expectedTotal);
    });
  });
});
