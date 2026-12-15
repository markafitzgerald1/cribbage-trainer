import { Rank, CARDS as card, parseHand } from "../game/Card";
import { describe, expect, it } from "@jest/globals";
import { sortCards, toComparableCards } from "./sortCards";
import type { HandCard } from "../game/HandCard";
import { SortOrder } from "./SortOrder";
const INVALID_SORT_ORDER = -1 as SortOrder;

describe("sortCards", () => {
  describe("hand", () => {
    const handCards: readonly HandCard[] = [
      card.KING,
      card.ACE,
      card.SEVEN,
      card.FOUR,
      card.QUEEN,
      card.NINE,
    ].map((handCard, index) => ({
      ...handCard,
      dealOrder: index,
    }));

    const expectSort = (sortOrder: SortOrder) => {
      expect(sortCards([...handCards], sortOrder)).toStrictEqual(
        [...handCards].sort((first, second) => {
          switch (sortOrder) {
            case SortOrder.Ascending:
              return first.rank - second.rank;
            case SortOrder.DealOrder:
              return first.dealOrder - second.dealOrder;
            case SortOrder.Descending:
            default:
              return second.rank - first.rank;
          }
        }),
      );
    };

    it("sorts ascending", () => {
      expectSort(SortOrder.Ascending);
    });

    it("sorts descending", () => {
      expectSort(SortOrder.Descending);
    });

    it("sorts in deal order", () => {
      expectSort(SortOrder.DealOrder);
    });
  });

  describe("cards of equal rank", () => {
    const tied = parseHand("5D,5S,KC,5C,5H").map((tiedCard, dealOrder) => ({
      ...tiedCard,
      dealOrder,
    }));

    it.each([
      {
        expected: "K♣ 5♠ 5♥ 5♦ 5♣",
        name: "spades first high to low",
        sortOrder: SortOrder.Descending,
      },
      {
        expected: "5♣ 5♦ 5♥ 5♠ K♣",
        name: "clubs first low to high",
        sortOrder: SortOrder.Ascending,
      },
      {
        expected: "5♦ 5♠ K♣ 5♣ 5♥",
        name: "as dealt in deal order",
        sortOrder: SortOrder.DealOrder,
      },
    ])("lists them $name", ({ expected, sortOrder }) => {
      expect(
        sortCards(tied, sortOrder)
          .map(({ rankLabel, suit }) => `${rankLabel}${suit}`)
          .join(" "),
      ).toBe(expected);
    });
  });

  describe("edge cases and error handling", () => {
    it("keeps equal ranks without suits as dealt", () => {
      const cards = toComparableCards([{ rank: Rank.ACE }, { rank: Rank.ACE }]);

      expect(sortCards(cards, SortOrder.Descending)).toStrictEqual(cards);
    });

    it("returns empty array when input is empty", () => {
      expect(sortCards([], SortOrder.Ascending)).toStrictEqual([]);
    });

    it("returns the same array when input has one card", () => {
      const single = [{ dealOrder: 0, rank: Rank.ACE }];

      expect(sortCards(single, SortOrder.Ascending)).toStrictEqual(single);
    });

    it("throws for invalid sortOrder", () => {
      expect(() => sortCards([], INVALID_SORT_ORDER)).toThrow(
        "Invalid sortOrder: -1",
      );
    });

    it("converts cards to comparable cards preserving indices as dealOrder", () => {
      const cards = [{ rank: Rank.ACE }, { rank: Rank.KING }];

      expect(toComparableCards(cards)).toStrictEqual([
        { dealOrder: 0, rank: Rank.ACE },
        { dealOrder: 1, rank: Rank.KING },
      ]);
    });
  });
});
