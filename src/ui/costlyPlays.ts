import {
  CARD_LABELS,
  isSamePhysicalCard,
  parseHand,
  serializeCard,
  serializeHand,
} from "../game/Card";
import { type ReviewedPlay, playerKeep } from "../game/policyReview";
import type { BotHandResult } from "../game/botHand";
import { COSTS_PER_POINT } from "../game/pegPolicyShard";
import { DEALER } from "../game/pegging";
import { createStoredList } from "./storedList";
import { isFiniteNonNegative } from "./isFiniteNonNegative";

export const costlyPlaysKey = `costlyPlays${import.meta.env.BASE_URL}`;
const MAX_COSTLY_PLAYS = 500;
const KEEP_SIZE = 4;

// One play that gave up points. Cards are written as in a game link, such as "KC,9C".
export interface CostlyPlay {
  readonly at: number;
  // Every card played before it in the hand, by either player, oldest first.
  readonly before: string;
  // The rank or ranks that cost nothing there.
  readonly best: readonly string[];
  // In points, against best play from there on.
  readonly cost: number;
  readonly handId: string;
  readonly keep: string;
  readonly played: string;
  // Names the policy files that measured the cost, as another set may not agree.
  readonly policy: string;
  readonly seat: "dealer" | "pone";
}

type PositionFields = Readonly<Record<"before" | "keep" | "played", unknown>>;

const readCards = (value: unknown): readonly string[] => {
  try {
    return typeof value === "string" ? parseHand(value).map(serializeCard) : [];
  } catch {
    return [];
  }
};

const isPosition = ({ before, keep, played }: PositionFields) => {
  const kept = readCards(keep);
  return (
    kept.length === KEEP_SIZE &&
    kept.includes(played as string) &&
    (before === "" || readCards(before).length > 0)
  );
};

const store = createStoredList<CostlyPlay>({
  isItem: ({ at, best, cost, handId, policy, seat, ...position }) =>
    isPosition(position) &&
    isFiniteNonNegative(at) &&
    Array.isArray(best) &&
    best.length > 0 &&
    best.every((label) => CARD_LABELS.includes(label as string)) &&
    isFiniteNonNegative(cost) &&
    typeof handId === "string" &&
    typeof policy === "string" &&
    (seat === "dealer" || seat === "pone"),
  key: costlyPlaysKey,
  limit: MAX_COSTLY_PLAYS,
});

export const readCostlyPlays = store.read;
export const areCostlyPlaysUnsaved = store.wasRefused;

export const findCostlyPlays = (
  hand: BotHandResult,
  review: readonly ReviewedPlay[],
  origin: Pick<CostlyPlay, "at" | "handId" | "policy">,
): readonly CostlyPlay[] =>
  review.flatMap((play) => {
    if (play.kind !== "rated" || play.cost === null || play.cost === 0) {
      return [];
    }
    const index = hand.plays.findIndex(({ card }) =>
      isSamePhysicalCard(card, play.card),
    );
    return [
      {
        ...origin,
        before: serializeHand(
          hand.plays.slice(0, index).map(({ card }) => card),
        ),
        best: play.options
          .filter(({ cost }) => cost === 0)
          .map(({ rank }) => String(CARD_LABELS.at(rank))),
        cost: play.cost / COSTS_PER_POINT,
        keep: serializeHand(playerKeep(hand)),
        played: serializeCard(play.card),
        seat: hand.playerSeat === DEALER ? "dealer" : "pone",
      },
    ];
  });

// Replaces what the same hand stored before, so a retried review counts once.
export const recordCostlyPlays = (
  handId: string,
  plays: readonly CostlyPlay[],
): void => {
  store.update((stored) => {
    const others = stored.filter((play) => play.handId !== handId);
    return plays.length === 0 && others.length === stored.length
      ? stored
      : [...others, ...plays];
  });
};
