import { Rank, SUITS, Suit } from "../game/Card";
import { SORT_ORDER_NAMES, getSortOrderName } from "./SortOrderName";
import { SortOrder } from "./SortOrder";

export interface ComparableCard {
  dealOrder: number;
  rank: Rank;
  suit?: Suit | undefined;
}

// Cribbage does not rank suits, so equal ranks borrow bridge order to stay put.
const compareSuits = (low: ComparableCard, high: ComparableCard): number =>
  low.suit && high.suit
    ? SUITS.indexOf(low.suit) - SUITS.indexOf(high.suit)
    : 0;

const createCompare =
  (sortOrder: SortOrder) =>
  (first: ComparableCard, second: ComparableCard): number => {
    const tieBreak = () => first.dealOrder - second.dealOrder;
    switch (sortOrder) {
      case SortOrder.DealOrder:
        return tieBreak();
      case SortOrder.Ascending:
        return (
          first.rank - second.rank || compareSuits(first, second) || tieBreak()
        );
      case SortOrder.Descending:
      default:
        return (
          second.rank - first.rank || compareSuits(second, first) || tieBreak()
        );
    }
  };

const compare = Object.fromEntries(
  // eslint-disable-next-line security/detect-object-injection
  SORT_ORDER_NAMES.map((key) => [key, createCompare(SortOrder[key])]),
);

export const toComparableCards = (
  cards: readonly { readonly rank: Rank; readonly suit?: Suit | undefined }[],
): ComparableCard[] =>
  cards.map((card, dealOrder) => {
    if (typeof card.suit !== "undefined") {
      return {
        dealOrder,
        rank: card.rank,
        suit: card.suit,
      };
    }
    return {
      dealOrder,
      rank: card.rank,
    };
  });

export const sortCards = <T extends ComparableCard>(
  dealtCards: readonly T[],
  sortOrder: SortOrder,
) => {
  const sortOrderName = getSortOrderName(sortOrder);
  if (!sortOrderName) {
    throw new Error(`Invalid sortOrder: ${sortOrder}`);
  }
  // eslint-disable-next-line security/detect-object-injection
  return [...dealtCards].sort(compare[sortOrderName]);
};
