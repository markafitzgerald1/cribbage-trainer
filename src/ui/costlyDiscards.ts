import { CARDS_PER_DEALT_HAND, CARDS_PER_DISCARD } from "../game/facts";
import { parseHand, serializeHand } from "../game/Card";
import { createStoredList } from "./storedList";
import { isFiniteNonNegative } from "./isFiniteNonNegative";
import { shippedTableIdentity } from "../game/tableIdentity";

export const costlyDiscardsKey = `costlyDiscards${import.meta.env.BASE_URL}`;
const MAX_COSTLY_DISCARDS = 500;
const DIGEST_LENGTH = 12;

export const costlyTablesId = [
  shippedTableIdentity.crib,
  shippedTableIdentity.play,
]
  .map(({ means_sha256: digest }) => digest.slice(0, DIGEST_LENGTH))
  .join("-");

// One throw that gave up points. Cards are written as in a game link, such as "KC,9C".
export interface CostlyDiscard {
  readonly at: number;
  readonly best: string;
  // In expected points, against the best throw.
  readonly cost: number;
  // All six cards, in the order dealt.
  readonly dealt: string;
  readonly handId: string;
  readonly seat: "dealer" | "pone";
  // Names the tables that measured the cost, as other tables may not agree.
  readonly tables: string;
  readonly thrown: string;
}

const readCards = (value: unknown, count: number): boolean => {
  try {
    return (
      typeof value === "string" &&
      serializeHand(parseHand(value)) === value &&
      parseHand(value).length === count
    );
  } catch {
    return false;
  }
};

const store = createStoredList<CostlyDiscard>({
  isItem: ({ at, best, cost, dealt, handId, seat, tables, thrown }) =>
    readCards(dealt, CARDS_PER_DEALT_HAND) &&
    readCards(best, CARDS_PER_DISCARD) &&
    readCards(thrown, CARDS_PER_DISCARD) &&
    isFiniteNonNegative(at) &&
    isFiniteNonNegative(cost) &&
    typeof handId === "string" &&
    typeof tables === "string" &&
    (seat === "dealer" || seat === "pone"),
  key: costlyDiscardsKey,
  limit: MAX_COSTLY_DISCARDS,
});

export const readCostlyDiscards = store.read;
export const areCostlyDiscardsUnsaved = store.wasRefused;

// A hand already there stays as it was, so a review shown again counts once.
export const recordCostlyDiscard = (discard: CostlyDiscard): void => {
  store.update((stored) =>
    stored.some(({ handId }) => handId === discard.handId)
      ? stored
      : [...stored, discard],
  );
};
