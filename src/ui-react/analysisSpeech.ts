import { RANK_NAMES, type Rank, Suit } from "../game/Card";
import type { Category } from "./expandedRowCategories";
import { uncertaintySpeech } from "./UncertaintyFigureText";

const SUIT_NAMES = new Map<Suit, string>([
  [Suit.CLUBS, "clubs"],
  [Suit.DIAMONDS, "diamonds"],
  [Suit.HEARTS, "hearts"],
  [Suit.SPADES, "spades"],
]);

export const formatSpokenRanks = (
  ranks: readonly Rank[],
  suits: readonly Suit[],
): string => {
  const rankNames = ranks.map((rank) => RANK_NAMES.at(rank)).join(", ");
  return suits.length > 0
    ? `${rankNames} of ${suits.map((suit) => SUIT_NAMES.get(suit)).join(", ")}`
    : rankNames;
};

export const SCORE_COLUMN_NAMES = {
  crib: "Signed expected crib points",
  hand: "Expected hand points",
  net: "Net expected points",
  play: "Expected pegging-point difference",
  show: "Expected hand plus crib points",
} as const;

const SPOKEN_CATEGORIES = new Map([
  ["15s", "fifteens"],
  ["31s", "thirty-ones"],
  ["Last", "last card"],
]);

const speakCategoryValue = (
  { notApplicable, value }: Category,
  decimalPlaces: number,
) => {
  if (notApplicable) {
    return "not applicable before starter";
  }
  const formatted = value?.toFixed(decimalPlaces);
  if (typeof formatted === "undefined") {
    return "unavailable";
  }
  return Number(formatted) === 0 ? "zero" : formatted.replace(/^-/u, "minus ");
};

export const formatBreakdownValueName = (
  rowName: string,
  category: Category,
  decimalPlaces: number,
): string => {
  const { label, uncertainty } = category;
  const column = SPOKEN_CATEGORIES.get(label) ?? label.toLowerCase();
  const estimate = speakCategoryValue(category, decimalPlaces);
  const error = uncertainty
    ? `, ${uncertaintySpeech(uncertainty, decimalPlaces)}`
    : "";
  return `${rowName}, ${column} ${estimate}${error}.`;
};
