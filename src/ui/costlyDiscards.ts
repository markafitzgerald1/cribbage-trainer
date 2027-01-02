import { CARDS_PER_DEALT_HAND, CARDS_PER_DISCARD } from "../game/facts";
import { parseHand, serializeCard } from "../game/Card";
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

type CardFields = "best" | "dealt" | "thrown";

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

const readCards = (value: unknown, count: number): readonly string[] => {
  try {
    const cards =
      typeof value === "string" ? parseHand(value).map(serializeCard) : [];
    return cards.length === count && cards.join(",") === value ? cards : [];
  } catch {
    return [];
  }
};

// Both throws must come from the hand they are filed under.
const isDeal = ({ best, dealt, thrown }: Record<CardFields, unknown>) => {
  const held = readCards(dealt, CARDS_PER_DEALT_HAND);
  return [best, thrown].every((value) => {
    const cards = readCards(value, CARDS_PER_DISCARD);
    return cards.length > 0 && cards.every((card) => held.includes(card));
  });
};

const store = createStoredList<CostlyDiscard>({
  isItem: ({ at, cost, handId, seat, tables, ...cards }) =>
    isDeal(cards) &&
    isFiniteNonNegative(at) &&
    isFiniteNonNegative(cost) &&
    cost !== 0 &&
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
