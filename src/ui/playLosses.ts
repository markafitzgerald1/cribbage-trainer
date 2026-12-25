import { isFiniteNonNegative } from "./isFiniteNonNegative";
import { isObject } from "./isObject";

// Scoped to its deployment, so a PR preview cannot write into the real figures.
export const playLossesKey = `playLosses${import.meta.env.BASE_URL}`;
export const RECENT_HANDS = 20;
const VERSION = 1;

export interface HandLosses {
  readonly discard: number;
  // Lets a retried review replace its own hand rather than count it twice.
  readonly id: string;
  // Null when any play was not rated, which is unknown and not a zero.
  readonly pegging: number | null;
}

const isHandLosses = (value: unknown): value is HandLosses => {
  if (!isObject(value)) {
    return false;
  }
  const { discard, id, pegging } = value as Record<string, unknown>;
  return (
    typeof id === "string" &&
    isFiniteNonNegative(discard) &&
    (pegging === null || isFiniteNonNegative(pegging))
  );
};

const parseJson = (stored: string): unknown => {
  try {
    return JSON.parse(stored) as unknown;
  } catch {
    return null;
  }
};

const parseHands = (stored: string | null): readonly HandLosses[] | null => {
  const parsed = stored === null ? null : parseJson(stored);
  if (!isObject(parsed)) {
    return [];
  }
  const { items, version } = parsed as Record<string, unknown>;
  // A newer build's figures are left as they are for that build to read.
  if (typeof version === "number" && version > VERSION) {
    return null;
  }
  return version === VERSION && Array.isArray(items)
    ? items.filter(isHandLosses)
    : [];
};

// Null when nothing here may be written: storage is blocked, or holds data this build cannot read.
export const readHandLosses = (): readonly HandLosses[] | null => {
  try {
    return parseHands(localStorage.getItem(playLossesKey));
  } catch {
    return null;
  }
};

export const withHand = (
  hands: readonly HandLosses[],
  latest: HandLosses,
): readonly HandLosses[] =>
  [...hands.filter(({ id }) => id !== latest.id), latest].slice(-RECENT_HANDS);

export const recordHandLosses = (latest: HandLosses): void => {
  const hands = readHandLosses();
  if (hands === null) {
    return;
  }
  try {
    localStorage.setItem(
      playLossesKey,
      JSON.stringify({ items: withHand(hands, latest), version: VERSION }),
    );
  } catch {
    // Full storage costs this hand its place in the average, never the review.
  }
};
