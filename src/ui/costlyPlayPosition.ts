import { type Card, isSamePhysicalCard, parseHand } from "../game/Card";
import {
  DEALER,
  PONE,
  type Seat,
  THIRTY_ONE,
  countValue,
  otherSeat,
} from "../game/pegging";
import type { CostlyPlay } from "./costlyPlays";

export const SAID_GO = "go";
// Cards laid one after another, or one go.
export type TableRun = readonly Card[] | typeof SAID_GO;

interface CostlyPlayPosition {
  // The count the play was made at.
  readonly count: number;
  // What happened in counts that had already ended.
  readonly earlier: readonly TableRun[];
  readonly held: readonly Card[];
  // The four cards the player kept, which tells their cards from the bot's.
  readonly kept: readonly Card[];
  readonly laid: readonly TableRun[];
  readonly played: Card;
}

const addCard = (runs: TableRun[], card: Card): void => {
  const last = [...runs].pop();
  if (Array.isArray(last)) {
    runs[runs.length - 1] = [...(last as readonly Card[]), card];
  } else {
    runs.push([card]);
  }
};

/*
 * The cards and who held them settle every go. A seat says go whenever its turn
 * comes and the next card is not its own. A count ends at 31, or with a go from
 * each seat before a card that would have passed 31.
 */
export const positionOf = ({
  before,
  keep,
  played,
  seat,
}: Pick<
  CostlyPlay,
  "before" | "keep" | "played" | "seat"
>): CostlyPlayPosition => {
  const [card] = parseHand(played) as [Card];
  const past = before === "" ? [] : parseHand(before);
  const kept = parseHand(keep);
  const player = seat === "dealer" ? DEALER : PONE;
  const earlier: TableRun[] = [];
  let laid: TableRun[] = [];
  let count = 0;
  let turn: Seat = PONE;
  const endCount = () => {
    earlier.push(...laid);
    laid = [];
    count = 0;
  };
  [...past, card].forEach((next, index) => {
    const owner = kept.some((mine) => isSamePhysicalCard(mine, next))
      ? player
      : otherSeat(player);
    if (count + countValue(next.rank) > THIRTY_ONE) {
      laid.push(SAID_GO, SAID_GO);
      endCount();
    }
    if (turn !== owner) {
      laid.push(SAID_GO);
    }
    turn = otherSeat(owner);
    if (index < past.length) {
      addCard(laid, next);
      count += countValue(next.rank);
      if (count === THIRTY_ONE) {
        endCount();
      }
    }
  });
  return {
    count,
    earlier,
    held: kept.filter(
      (mine) => !past.some((other) => isSamePhysicalCard(other, mine)),
    ),
    kept,
    laid,
    played: card,
  };
};
