import { CARDS_PER_DEALT_HAND, CARDS_PER_DISCARD } from "../game/facts";
import {
  type Card,
  isSamePhysicalCard,
  parseHand,
  serializeHand,
} from "../game/Card";
import { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import { SortOrder } from "./SortOrder";

export const HAND_PARAM = "hand";
export const ROLE_PARAM = "role";
export const DISCARD_PARAM = "discard";
export const SORT_PARAM = "sort";
export const ANALYSIS_SORT_PARAM = "analysis-sort";
export const ANALYSIS_ORDER_PARAM = "analysis-order";
export type AnalysisOrder = "ascending" | "descending";

export const SEED_PARAM = "seed";
export const OWN_HAND_PARAM = "own";
const PLAY_PARAM = "play";

export const hasPlayFlag = (search: string): boolean =>
  new URLSearchParams(search).get(PLAY_PARAM) === "1";

export interface UrlAnalysisState {
  readonly analysisOrder: AnalysisOrder | null;
  readonly cards: Card[] | null;
  readonly cribRole: CribRole | null;
  readonly discards: Card[] | null;
  readonly scoreSortKey: ScoredKeepDiscardSortKey | null;
  readonly sortOrder: SortOrder | null;
}

const tryParseHand = (value: string): Card[] | null => {
  try {
    return parseHand(value);
  } catch {
    return null;
  }
};

const parseHandParam = (value: string | null): Card[] | null => {
  const cards = value ? tryParseHand(value) : null;
  return cards && cards.length === CARDS_PER_DEALT_HAND ? cards : null;
};

const parseRoleParam = (value: string | null): CribRole | null => {
  switch (value?.toLowerCase()) {
    case "dealer":
      return CribRole.Dealer;
    case "pone":
      return CribRole.Pone;
    default:
      return null;
  }
};

const parseDiscardParam = (
  value: string | null,
  hand: readonly Card[] | null,
): Card[] | null => {
  if (!value || !hand) {
    return null;
  }
  const discards = tryParseHand(value);
  const isValid =
    discards !== null &&
    discards.length <= CARDS_PER_DISCARD &&
    discards.every((discard) =>
      hand.some((card) => isSamePhysicalCard(card, discard)),
    );
  return isValid ? discards : null;
};

export const parseSortParam = (value: string | null): SortOrder | null => {
  switch (value?.toLowerCase()) {
    case "deal-order":
      return SortOrder.DealOrder;
    case "descending":
      return SortOrder.Descending;
    case "ascending":
      return SortOrder.Ascending;
    default:
      return null;
  }
};

export const sortUrlValue = (sortOrder: SortOrder) => {
  switch (sortOrder) {
    case SortOrder.DealOrder:
      return "deal-order";
    case SortOrder.Ascending:
      return "ascending";
    default:
      return "descending";
  }
};

const parseAnalysisSortParam = (
  value: string | null,
): ScoredKeepDiscardSortKey | null => {
  switch (value?.toLowerCase()) {
    case "hand":
      return ScoredKeepDiscardSortKey.ExpectedHandPoints;
    case "crib":
      return ScoredKeepDiscardSortKey.ExpectedCribPoints;
    case "show":
      return ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints;
    case "play":
      return ScoredKeepDiscardSortKey.ExpectedPlayPoints;
    case "net":
      return ScoredKeepDiscardSortKey.ExpectedNetPoints;
    default:
      return null;
  }
};

export const analysisSortUrlValue = (
  scoreSortKey: ScoredKeepDiscardSortKey,
) => {
  switch (scoreSortKey) {
    case ScoredKeepDiscardSortKey.ExpectedHandPoints:
      return "hand";
    case ScoredKeepDiscardSortKey.ExpectedCribPoints:
      return "crib";
    case ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints:
      return "show";
    case ScoredKeepDiscardSortKey.ExpectedPlayPoints:
      return "play";
    default:
      return "net";
  }
};

export const parseUrlAnalysisState = (search: string): UrlAnalysisState => {
  const params = new URLSearchParams(search);
  const cards = parseHandParam(params.get(HAND_PARAM));
  return {
    analysisOrder:
      params.get(ANALYSIS_ORDER_PARAM) === "ascending" ? "ascending" : null,
    cards,
    cribRole: parseRoleParam(params.get(ROLE_PARAM)),
    discards: parseDiscardParam(params.get(DISCARD_PARAM), cards),
    scoreSortKey: parseAnalysisSortParam(params.get(ANALYSIS_SORT_PARAM)),
    sortOrder: parseSortParam(params.get(SORT_PARAM)),
  };
};

export interface SerializableAnalysisState {
  readonly analysisOrder?: AnalysisOrder;
  readonly cribRole: CribRole;
  readonly dealtCards: readonly DealtCard[];
  readonly ownHandId?: string | null;
  readonly scoreSortKey: ScoredKeepDiscardSortKey;
  readonly sortOrder: SortOrder;
}

const CARD_LIST_PARAMS: readonly string[] = [HAND_PARAM, DISCARD_PARAM];

// Decode commas only in this module's own card-list params for shareable
// URLs. Other params keep URLSearchParams' standard encoding.
const decodeCardListCommas = (query: string): string =>
  query
    .split("&")
    .map((pair) =>
      CARD_LIST_PARAMS.some((param) => pair.startsWith(`${param}=`))
        ? pair.replace(/%2C/gu, ",")
        : pair,
    )
    .join("&");

export const addPlayFlag = (search: string): string => {
  const params = new URLSearchParams(search);
  params.set(PLAY_PARAM, "1");
  return `?${decodeCardListCommas(params.toString())}`;
};

export const removePlayFlag = (search: string): string => {
  const params = new URLSearchParams(search);
  params.delete(PLAY_PARAM);
  return params.size === 0 ? "" : `?${decodeCardListCommas(params.toString())}`;
};

export const serializeUrlAnalysisState = (
  search: string,
  {
    analysisOrder = "descending",
    cribRole,
    dealtCards,
    ownHandId = null,
    scoreSortKey,
    sortOrder,
  }: SerializableAnalysisState,
): string => {
  const params = new URLSearchParams(search);
  const cardsInDealOrder = [...dealtCards].sort(
    (first, second) => first.dealOrder - second.dealOrder,
  );
  params.set(HAND_PARAM, serializeHand(cardsInDealOrder));
  params.set(ROLE_PARAM, cribRole.toLowerCase());
  const discards = cardsInDealOrder.filter((dealtCard) => !dealtCard.kept);
  if (discards.length > 0) {
    params.set(DISCARD_PARAM, serializeHand(discards));
  } else {
    params.delete(DISCARD_PARAM);
  }
  if (ownHandId === null) {
    params.delete(OWN_HAND_PARAM);
  } else {
    params.set(OWN_HAND_PARAM, ownHandId);
  }
  params.set(SORT_PARAM, sortUrlValue(sortOrder));
  params.set(ANALYSIS_SORT_PARAM, analysisSortUrlValue(scoreSortKey));
  if (analysisOrder === "ascending") {
    params.set(ANALYSIS_ORDER_PARAM, analysisOrder);
  } else {
    params.delete(ANALYSIS_ORDER_PARAM);
  }
  return `?${decodeCardListCommas(params.toString())}`;
};
