import { type Card, isSamePhysicalCard, parseHand } from "../game/Card";
import { THIRTY_ONE, countValue } from "../game/pegging";
import type { CostlyPlay } from "./costlyPlays";

interface CostlyPlayPosition {
  // The count the play was made at.
  readonly count: number;
  // Cards from counts that had already ended.
  readonly earlier: readonly Card[];
  readonly held: readonly Card[];
  readonly laid: readonly Card[];
  readonly played: Card;
}

/*
 * The cards alone settle where each count ended. It ends at 31, or once neither
 * seat can play, and then the next card played is one that would have passed 31.
 */
export const positionOf = ({
  before,
  keep,
  played,
}: Pick<CostlyPlay, "before" | "keep" | "played">): CostlyPlayPosition => {
  const [card] = parseHand(played) as [Card];
  const past = before === "" ? [] : parseHand(before);
  let count = 0;
  let start = 0;
  [...past, card].forEach(({ rank }, index) => {
    if (count + countValue(rank) > THIRTY_ONE) {
      count = 0;
      start = index;
    }
    count += countValue(rank);
  });
  return {
    count: count - countValue(card.rank),
    earlier: past.slice(0, start),
    held: parseHand(keep).filter(
      (kept) => !past.some((other) => isSamePhysicalCard(other, kept)),
    ),
    laid: past.slice(start),
    played: card,
  };
};
