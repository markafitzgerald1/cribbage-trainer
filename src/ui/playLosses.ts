import { createStoredList } from "./storedList";
import { isFiniteNonNegative } from "./isFiniteNonNegative";

export interface HandLosses {
  // Epoch milliseconds. Absent on hands stored before dates were kept.
  readonly at?: number;
  readonly discard: number;
  // Lets a later rating find its own hand rather than count it twice.
  readonly id: string;
  // Null when any play was not rated, which is unknown and not a zero.
  readonly pegging: number | null;
}

// Older hands are kept for averages over a longer span, which cannot be rebuilt.
export const STORED_HANDS = 1000;
const RECENT_HANDS = 20;

// Scoped to its deployment, so a PR preview cannot write into the real figures.
export const playLossesKey = `playLosses${import.meta.env.BASE_URL}`;

const store = createStoredList<HandLosses>({
  isItem: ({ discard, id, pegging }) =>
    typeof id === "string" &&
    isFiniteNonNegative(discard) &&
    (pegging === null || isFiniteNonNegative(pegging)),
  key: playLossesKey,
  limit: STORED_HANDS,
  // An older build would cut the list back to the 20 it kept.
  version: 2,
});

export const readHandLosses = store.read;

export const recentOf = (hands: readonly HandLosses[]) =>
  hands.slice(-RECENT_HANDS);

const hasHand = (hands: readonly HandLosses[], id: string) =>
  hands.some((hand) => hand.id === id);

// A hand already there keeps its place, as newer ones may have been stored since.
export const withHand = (
  hands: readonly HandLosses[],
  latest: HandLosses,
): readonly HandLosses[] =>
  hasHand(hands, latest.id)
    ? hands.map((hand) =>
        hand.id === latest.id ? { ...hand, ...latest } : hand,
      )
    : store.newest([...hands, latest]);

// Stored when the hand ends, as its pegging may be rated much later or never.
export const recordDiscardLoss = (id: string, discard: number): void => {
  store.update((hands) =>
    hasHand(hands, id)
      ? hands
      : [...hands, { at: Date.now(), discard, id, pegging: null }],
  );
};

// A hand that newer ones have pushed out by now does not come back.
export const recordPeggingLoss = (id: string, pegging: number | null): void => {
  store.update((hands) =>
    hasHand(hands, id)
      ? hands.map((hand) => (hand.id === id ? { ...hand, pegging } : hand))
      : hands,
  );
};
