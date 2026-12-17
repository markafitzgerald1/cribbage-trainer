import { type Card, type CountedCard, Rank, type RankedCard } from "./Card";
import { Combination, PowerSet } from "js-combinatorics";

const CARDS_PER_PAIR = 2;

export const HAND_POINTS = {
  DOUBLE_PAIRS_ROYALE: 12,
  FIFTEEN_EIGHT: 8,
  FIFTEEN_FOUR: 4,
  FIFTEEN_SIX: 6,
  FIFTEEN_TWO: 2,
  FLUSH_PER_CARD: 1,
  NOBS: 1,
  PAIR: 2,
  PAIRS_ROYALE: 6,
  RUN_PER_CARD: 1,
  TWO_PAIRS: 4,
} as const;

// Each finder returns the cards behind every score, so totals and the breakdown cannot disagree.
const pairsFound = <Scored extends RankedCard>(keep: readonly Scored[]) =>
  [...new Combination<Scored>(keep, CARDS_PER_PAIR)].filter(
    ([first, second]) => first?.rank === second?.rank,
  );

const COUNT = {
  FIFTEEN: 15,
} as const;

function fifteensFound<Scored extends CountedCard>(keep: readonly Scored[]) {
  return [...new PowerSet<Scored>(keep)].filter(
    (possibleFifteen) =>
      possibleFifteen
        .map((card) => card.count)
        .reduce((count1, count2) => count1 + count2, 0) === COUNT.FIFTEEN,
  );
}

/* eslint-disable sort-keys */
const RunLength = {
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
} as const;
/* eslint-enable sort-keys */

type RunLength = (typeof RunLength)[keyof typeof RunLength];

function runsOfLength<Scored extends RankedCard>(
  keep: readonly Scored[],
  runLength: RunLength,
) {
  return [...new Combination<Scored>(keep, runLength)]
    .map((combination) =>
      [...combination].sort((card1, card2) => card1.rank - card2.rank),
    )
    .filter((combination) =>
      combination
        .slice(1)
        .map(
          (card, index) => card.rank - (combination.at(index) as Scored).rank,
        )
        .every((diff) => diff === 1),
    );
}

function runsFound<Scored extends RankedCard>(keep: readonly Scored[]) {
  for (const runLength of [RunLength.FIVE, RunLength.FOUR, RunLength.THREE]) {
    const runs = runsOfLength(keep, runLength);
    if (runs.length > 0) {
      return runs;
    }
  }
  return [];
}

const CARDS_PER_HAND = 4;
const CARDS_PER_HAND_WITH_CUT = 5;

const isUnique = (cards: readonly Card[]) =>
  new Set(cards.map((card) => `${card.rank}-${card.suit}`)).size ===
  cards.length;

const getHandAndCut = (keep: readonly Card[]) => {
  const hand = keep.slice(0, CARDS_PER_HAND);
  const [, , , , cutCard] = keep;
  return { cutCard, hand };
};

const flushCards = (keep: readonly Card[], crib: boolean): readonly Card[] => {
  if (keep.length < CARDS_PER_HAND || !isUnique(keep)) {
    return [];
  }
  const { hand } = getHandAndCut(keep);
  const firstSuit = hand[0]?.suit;
  const isHandFlush = hand.every((card) => card.suit === firstSuit);
  if (!isHandFlush) {
    return [];
  }
  const [, , , , fifthCard] = keep;
  if (
    keep.length === CARDS_PER_HAND_WITH_CUT &&
    fifthCard?.suit === firstSuit
  ) {
    return keep;
  }
  return crib ? [] : hand;
};

const nobsCard = (keep: readonly Card[]) => {
  if (keep.length !== CARDS_PER_HAND_WITH_CUT || !isUnique(keep)) {
    return null;
  }
  const { cutCard, hand } = getHandAndCut(keep);
  return (
    hand.find(
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      (card) => card.rank === Rank.JACK && card.suit === cutCard!.suit,
    ) ?? null
  );
};

export interface HandPoints {
  fifteens: number;
  flushes: number;
  nobs: number;
  pairs: number;
  runs: number;
  total: number;
}
const scoreCards = (keep: readonly Card[], crib: boolean): HandPoints => {
  const pairs = pairsFound(keep).length * HAND_POINTS.PAIR;
  const fifteens = fifteensFound(keep).length * HAND_POINTS.FIFTEEN_TWO;
  const runs = runsFound(keep).flat().length * HAND_POINTS.RUN_PER_CARD;
  const flushes = flushCards(keep, crib).length * HAND_POINTS.FLUSH_PER_CARD;
  const nobs = nobsCard(keep) === null ? 0 : HAND_POINTS.NOBS;
  return {
    fifteens,
    flushes,
    nobs,
    pairs,
    runs,
    total: pairs + fifteens + runs + flushes + nobs,
  };
};

export const handPoints = (keep: readonly Card[]): HandPoints =>
  scoreCards(keep, false);

export const cribPoints = (cribWithStarter: readonly Card[]): HandPoints =>
  scoreCards(cribWithStarter, true);

export interface ScorePart {
  readonly cards: readonly Card[];
  readonly points: number;
  readonly type: "fifteen" | "flush" | "nobs" | "pair" | "run";
}

export const scoreParts = (
  keep: readonly Card[],
  crib: boolean,
): ScorePart[] => {
  const flush = flushCards(keep, crib);
  const jack = nobsCard(keep);
  return [
    ...fifteensFound(keep).map((cards) => ({
      cards,
      points: HAND_POINTS.FIFTEEN_TWO,
      type: "fifteen" as const,
    })),
    ...pairsFound(keep).map((cards) => ({
      cards,
      points: HAND_POINTS.PAIR,
      type: "pair" as const,
    })),
    ...runsFound(keep).map((cards) => ({
      cards,
      points: cards.length * HAND_POINTS.RUN_PER_CARD,
      type: "run" as const,
    })),
    ...(flush.length > 0
      ? [
          {
            cards: flush,
            points: flush.length * HAND_POINTS.FLUSH_PER_CARD,
            type: "flush" as const,
          },
        ]
      : []),
    ...(jack === null
      ? []
      : [{ cards: [jack], points: HAND_POINTS.NOBS, type: "nobs" as const }]),
  ];
};
