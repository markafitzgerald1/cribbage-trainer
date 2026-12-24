import { MAXIMUM_CARD_COUNTING_VALUE, type Rank } from "./Card";

export const PONE = 0;
export const DEALER = 1;
export type Seat = typeof PONE | typeof DEALER;

export const GO = -1;
export const RESET = -2;
export type PeggingEvent = Rank | typeof GO | typeof RESET;

export const THIRTY_ONE = 31;
const FIFTEEN = 15;
const COUNT_SCORE = 2;
const PAIR_SCORE = 2;
const TRIPS_SCORE = 6;
const QUADS_SCORE = 12;
const LAST_CARD_SCORE = 1;
const GO_SCORE = 1;
const MINIMUM_RUN = 3;
const HISTORY_KEY_EVENTS = 13;
const NIBBLE = 16;
const NOT_FOUND = -1;
const GO_TOKEN = 14;
const RESET_TOKEN = 15;

export interface PeggingScore {
  readonly points: number;
  readonly reasons: readonly string[];
  readonly seat: Seat;
}

export interface PeggingStep {
  readonly kind: "go" | "play" | "reset";
  readonly score: PeggingScore | null;
  readonly seat: Seat | null;
}

export interface PeggingState {
  readonly hands: readonly [readonly Rank[], readonly Rank[]];
  readonly next: Seat;
  readonly count: number;
  readonly passed: readonly [boolean, boolean];
  readonly lastPlayer: Seat | null;
  readonly sinceReset: readonly Rank[];
  readonly history: readonly PeggingEvent[];
  readonly points: readonly [number, number];
  readonly steps: readonly PeggingStep[];
  readonly finished: boolean;
}

export const countValue = (rank: Rank): number =>
  Math.min(rank + 1, MAXIMUM_CARD_COUNTING_VALUE);

export const otherSeat = (seat: Seat): Seat => (seat === PONE ? DEALER : PONE);

const ascending = (ranks: readonly Rank[]): Rank[] =>
  [...ranks].sort((left, right) => left - right);

export const startPegging = (
  pone: readonly Rank[],
  dealer: readonly Rank[],
): PeggingState => ({
  count: 0,
  finished: false,
  hands: [ascending(pone), ascending(dealer)],
  history: [],
  lastPlayer: null,
  next: PONE,
  passed: [false, false],
  points: [0, 0],
  sinceReset: [],
  steps: [],
});

const handOf = (state: PeggingState, seat: Seat): readonly Rank[] =>
  seat === PONE ? state.hands[0] : state.hands[1];

export const legalRanks = (state: PeggingState): Rank[] =>
  [...new Set(handOf(state, state.next))].filter(
    (rank) => state.count + countValue(rank) <= THIRTY_ONE,
  );

const isRun = (tail: readonly Rank[]): boolean =>
  new Set(tail).size === tail.length &&
  Math.max(...tail) - Math.min(...tail) === tail.length - 1;

export const runLength = (sinceReset: readonly Rank[], rank: Rank): number => {
  const cards = [...sinceReset, rank];
  const lengths = cards
    .map((_, start) => cards.slice(start))
    .filter((tail) => tail.length >= MINIMUM_RUN && isRun(tail))
    .map((tail) => tail.length);
  return Math.max(0, ...lengths);
};

export const pairScore = (sinceReset: readonly Rank[], rank: Rank): number => {
  const firstOther = [...sinceReset]
    .reverse()
    .findIndex((earlier) => earlier !== rank);
  const matching = firstOther === NOT_FOUND ? sinceReset.length : firstOther;
  // One pair scores 2, three of a kind 6 and four 12: n(n + 1) for n matches.
  return matching * (matching + 1);
};

function withSeat<T>(
  pair: readonly [T, T],
  seat: Seat,
  value: T,
): readonly [T, T] {
  return seat === PONE ? [value, pair[1]] : [pair[0], value];
}

const addPoints = (
  points: readonly [number, number],
  seat: Seat,
  score: number,
): readonly [number, number] =>
  withSeat(points, seat, (seat === PONE ? points[0] : points[1]) + score);

const PAIR_REASONS = new Map<number, string>([
  [PAIR_SCORE, "pair"],
  [TRIPS_SCORE, "three of a kind"],
  [QUADS_SCORE, "four of a kind"],
]);

const scorePlay = (
  sinceReset: readonly Rank[],
  rank: Rank,
  count: number,
): [string, number][] => {
  const pair = pairScore(sinceReset, rank);
  const run = runLength(sinceReset, rank);
  const raw: [string, number][] = [
    ["fifteen", count === FIFTEEN ? COUNT_SCORE : 0],
    ["thirty-one", count === THIRTY_ONE ? COUNT_SCORE : 0],
    [PAIR_REASONS.get(pair) ?? "", pair],
    [`run of ${run}`, run],
  ];
  return raw.filter(([, points]) => points > 0);
};

const reset = (state: PeggingState, toAct: Seat): PeggingState => ({
  ...state,
  count: 0,
  history: [...state.history, RESET],
  lastPlayer: null,
  next: toAct,
  passed: [false, false],
  sinceReset: [],
  steps: [...state.steps, { kind: "reset", score: null, seat: null }],
});

export const sayGo = (state: PeggingState): PeggingState => {
  if (state.finished || legalRanks(state).length > 0) {
    throw new Error("A go is only legal with no playable card");
  }
  const player = state.next;
  const other = otherSeat(player);
  const otherPassed = other === PONE ? state.passed[0] : state.passed[1];
  const score: PeggingScore | null =
    otherPassed && state.lastPlayer !== null
      ? { points: GO_SCORE, reasons: ["go"], seat: state.lastPlayer }
      : null;
  const said: PeggingState = {
    ...state,
    history: [...state.history, GO],
    steps: [...state.steps, { kind: "go", score, seat: player }],
  };
  if (otherPassed) {
    if (state.lastPlayer === null) {
      throw new Error("A go pair needs a card played since the reset");
    }
    return reset(
      { ...said, points: addPoints(state.points, state.lastPlayer, GO_SCORE) },
      otherSeat(state.lastPlayer),
    );
  }
  return { ...said, next: other, passed: withSeat(state.passed, player, true) };
};

const removeOne = (hand: readonly Rank[], rank: Rank): Rank[] => {
  const position = hand.indexOf(rank);
  return [...hand.slice(0, position), ...hand.slice(position + 1)];
};

export const playRank = (state: PeggingState, rank: Rank): PeggingState => {
  if (state.finished || !legalRanks(state).includes(rank)) {
    throw new Error("That rank is not a legal play");
  }
  const player = state.next;
  const count = state.count + countValue(rank);
  const hand = removeOne(handOf(state, player), rank);
  const hands = withSeat(state.hands, player, hand);
  const finished = hands[0].length === 0 && hands[1].length === 0;
  const entries = scorePlay(state.sinceReset, rank, count);
  if (finished && count !== THIRTY_ONE) {
    entries.push(["last card", LAST_CARD_SCORE]);
  }
  const points = entries.reduce((total, [, amount]) => total + amount, 0);
  const score: PeggingScore | null =
    points > 0
      ? { points, reasons: entries.map(([reason]) => reason), seat: player }
      : null;
  const played: PeggingState = {
    ...state,
    count,
    finished,
    hands,
    history: [...state.history, rank],
    lastPlayer: player,
    // The solver leaves the turn with the last player once the hand ends.
    next: finished ? player : otherSeat(player),
    points: addPoints(state.points, player, points),
    sinceReset: [...state.sinceReset, rank],
    steps: [...state.steps, { kind: "play", score, seat: player }],
  };
  return count === THIRTY_ONE && !finished
    ? reset(played, otherSeat(player))
    : played;
};

const historyToken = (event: PeggingEvent): number => {
  if (event === GO) {
    return GO_TOKEN;
  }
  if (event === RESET) {
    return RESET_TOKEN;
  }
  return event + 1;
};

export const historyKey = (history: readonly PeggingEvent[]): number => {
  if (history.length > HISTORY_KEY_EVENTS) {
    throw new Error("Policy histories hold at most 13 events");
  }
  return history.reduceRight<number>(
    (key, event) => key * NIBBLE + historyToken(event),
    0,
  );
};

// The solver also limits choices to a seat's first three cards.
// Two legal ranks already imply that, so it needs no separate check.
export const isPolicyDecision = (state: PeggingState): boolean =>
  legalRanks(state).length > 1;
