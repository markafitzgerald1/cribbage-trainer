import { type PeggingState, playRank, sayGo, startPegging } from "./pegging";
import type { Rank } from "./Card";

export const ranks = (...values: number[]): Rank[] => values as Rank[];

// A null play is a go.
export const after = (
  pone: number[],
  dealer: number[],
  plays: (number | null)[],
): PeggingState =>
  plays.reduce<PeggingState>(
    (state, play) =>
      play === null ? sayGo(state) : playRank(state, play as Rank),
    startPegging(ranks(...pone), ranks(...dealer)),
  );
