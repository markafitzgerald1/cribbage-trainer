import type { BotHandResult, BotShardLookup } from "./botHand";
import {
  PONE,
  historyKey,
  isPolicyDecision,
  legalRanks,
  playRank,
  sayGo,
  startPegging,
} from "./pegging";
import type { Card } from "./Card";
import type { PolicyShard } from "./pegPolicyShard";
import { normalizePlayHandKey } from "./expectedPlayPoints";

interface PeggingDecision {
  readonly card: Card;
  // The running count the card was played on.
  readonly count: number;
  readonly history: number;
  readonly legal: readonly Card["rank"][];
}

interface PolicyOption {
  // Out of POLICY_DENOMINATOR.
  readonly frequency: number;
  readonly rank: Card["rank"];
}

export type UnratedReason = "after-never" | "missing" | "unexpected";

export type ReviewedPlay = Pick<PeggingDecision, "card" | "count"> &
  (
    | {
        readonly kind: "rated";
        readonly isNever: boolean;
        readonly options: readonly PolicyOption[];
      }
    | { readonly kind: UnratedReason }
  );

export const playerKeep = ({ keeps, playerSeat }: BotHandResult) =>
  playerSeat === PONE ? keeps[0] : keeps[1];

const peggingDecisions = (hand: BotHandResult): readonly PeggingDecision[] => {
  const [pone, dealer] = hand.keeps;
  let state = startPegging(
    pone.map(({ rank }) => rank),
    dealer.map(({ rank }) => rank),
  );
  return hand.plays.flatMap(({ card, seat }) => {
    while (legalRanks(state).length === 0) {
      state = sayGo(state);
    }
    const before = state;
    state = playRank(before, card.rank);
    return seat === hand.playerSeat && isPolicyDecision(before)
      ? [
          {
            card,
            count: before.count,
            history: historyKey(before.history),
            legal: legalRanks(before),
          },
        ]
      : [];
  });
};

/*
 * Past a play the policy never makes, most stored rows are exact even splits
 * (86% of those sampled on #910), which say nothing about the better card.
 * Rows the opponent's own play cannot reach are the same, so neither is rated.
 */
const ratePlays = (
  decisions: readonly PeggingDecision[],
  shard: PolicyShard,
): readonly ReviewedPlay[] => {
  let hasLeftPolicy = false;
  return decisions.map(({ card, count, history, legal }): ReviewedPlay => {
    if (hasLeftPolicy) {
      return { card, count, kind: "after-never" };
    }
    const row = shard.lookup(history);
    if (row === null || row.ranks.join() !== legal.join()) {
      return { card, count, kind: "missing" };
    }
    if (!row.supported) {
      return { card, count, kind: "unexpected" };
    }
    const options = row.ranks.map((rank, index) => ({
      frequency: row.counts.at(index) as number,
      rank,
    }));
    const isNever = options.some(
      ({ frequency, rank }) => rank === card.rank && frequency === 0,
    );
    hasLeftPolicy = isNever;
    return { card, count, isNever, kind: "rated", options };
  });
};

// Null when the policy could not be read: unavailable, never a frequency of zero.
export const reviewPegging = async (
  hand: BotHandResult,
  lookup: BotShardLookup,
): Promise<readonly ReviewedPlay[] | null> => {
  const decisions = peggingDecisions(hand);
  if (decisions.length === 0) {
    return [];
  }
  const shard = await lookup(
    hand.playerSeat,
    normalizePlayHandKey(playerKeep(hand)),
  );
  return shard === null ? null : ratePlays(decisions, shard);
};
