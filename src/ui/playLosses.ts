import { createStoredList } from "./storedList";
import { isFiniteNonNegative } from "./isFiniteNonNegative";

export interface HandLosses {
  readonly discard: number;
  // Lets a retried review replace its own hand rather than count it twice.
  readonly id: string;
  // Null when any play was not rated, which is unknown and not a zero.
  readonly pegging: number | null;
}

export const RECENT_HANDS = 20;

// Scoped to its deployment, so a PR preview cannot write into the real figures.
export const playLossesKey = `playLosses${import.meta.env.BASE_URL}`;

const store = createStoredList<HandLosses>({
  isItem: ({ discard, id, pegging }) =>
    typeof id === "string" &&
    isFiniteNonNegative(discard) &&
    (pegging === null || isFiniteNonNegative(pegging)),
  key: playLossesKey,
  limit: RECENT_HANDS,
});

export const readHandLosses = store.read;

export const withHand = (
  hands: readonly HandLosses[],
  latest: HandLosses,
): readonly HandLosses[] =>
  store.newest([...hands.filter(({ id }) => id !== latest.id), latest]);

export const recordHandLosses = (latest: HandLosses): void => {
  store.update((hands) => withHand(hands, latest));
};
