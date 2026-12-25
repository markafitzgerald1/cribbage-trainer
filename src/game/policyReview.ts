import type { BotHandResult, BotShardLookup } from "./botHand";
import { type Card, isSamePhysicalCard } from "./Card";
import {
  PONE,
  historyKey,
  isPolicyDecision,
  legalRanks,
  playRank,
  sayGo,
  startPegging,
} from "./pegging";
import type { PolicyShard } from "./pegPolicyShard";
import { normalizePlayHandKey } from "./expectedPlayPoints";

interface PeggingDecision {
  readonly card: Card;
  // The running count the card was played on.
  readonly count: number;
  // What the player still held, including the card played and any over 31.
  readonly held: readonly Card[];
  readonly history: number;
  // Every card played since the last reset, oldest first; they make the count.
  readonly laid: readonly Card[];
  readonly legal: readonly Card["rank"][];
}

export interface PolicyOption {
  // In COSTS_PER_POINT; null when the policy file has no costs.
  readonly cost: number | null;
  // Out of POLICY_DENOMINATOR; null after a play the policy never makes.
  readonly frequency: number | null;
  readonly rank: Card["rank"];
}

export type UnratedReason = "after-never" | "missing" | "unexpected";

export type ReviewedPlay = Omit<PeggingDecision, "history"> &
  (
    | {
        readonly kind: "rated";
        readonly cost: number | null;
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
  return hand.plays.flatMap(({ card, seat }, index) => {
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
            held: playerKeep(hand).filter(
              (kept) =>
                !hand.plays
                  .slice(0, index)
                  .some((earlier) => isSamePhysicalCard(earlier.card, kept)),
            ),
            history: historyKey(before.history),
            laid: hand.plays
              .slice(index - before.sinceReset.length, index)
              .map((play) => play.card),
            legal: legalRanks(before),
          },
        ]
      : [];
  });
};

const valueAt = (values: readonly number[] | null, index: number) =>
  values === null ? null : (values.at(index) as number);

/*
 * Past a play the policy never makes, most stored frequencies are exact even
 * splits (86% of those sampled on #910), which say nothing about the better
 * card. A cost still holds there: it takes the bot's policy as given and the
 * player's best plays from that point on.
 */
const ratePlays = (
  decisions: readonly PeggingDecision[],
  shard: PolicyShard,
): readonly ReviewedPlay[] => {
  let hasLeftPolicy = false;
  return decisions.map(({ history, ...play }): ReviewedPlay => {
    const row = shard.lookup(history);
    if (row === null || row.ranks.join() !== play.legal.join()) {
      return { ...play, kind: "missing" };
    }
    // The opponent's own play cannot reach this row, so nothing in it is evidence.
    if (!row.supported) {
      return { ...play, kind: "unexpected" };
    }
    const { costs, counts, ranks } = row;
    if (hasLeftPolicy && costs === null) {
      return { ...play, kind: "after-never" };
    }
    const played = ranks.indexOf(play.card.rank);
    const isNever = !hasLeftPolicy && counts.at(played) === 0;
    const options = ranks.map((rank, index) => ({
      cost: valueAt(costs, index),
      frequency: valueAt(hasLeftPolicy ? null : counts, index),
      rank,
    }));
    hasLeftPolicy ||= isNever;
    return {
      ...play,
      cost: valueAt(costs, played),
      isNever,
      kind: "rated",
      options,
    };
  });
};

// Null when the policy could not be read: unavailable, never a zero.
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
