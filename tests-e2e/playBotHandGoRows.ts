import { GO, type PeggingEvent, RESET, historyKey } from "../src/game/pegging";
import { Rank } from "../src/game/Card";
import type { ShardRowSpec } from "./playBotHandSetup";

export const eightCardGoRows = (): ShardRowSpec[] => {
  const throughReset: PeggingEvent[] = [
    Rank.TEN,
    Rank.KING,
    Rank.FOUR,
    GO,
    Rank.THREE,
    GO,
    Rank.TWO,
    GO,
    GO,
    RESET,
  ];
  // The last three rows are the player's own choices, which only the review reads.
  return [
    {
      history: historyKey([Rank.TEN]),
      pick: Rank.KING,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN, Rank.KING],
    },
    {
      history: historyKey(throughReset),
      pick: Rank.QUEEN,
      ranks: [Rank.EIGHT, Rank.NINE, Rank.QUEEN],
    },
    {
      history: historyKey([...throughReset, Rank.QUEEN, GO]),
      pick: Rank.NINE,
      ranks: [Rank.EIGHT, Rank.NINE],
    },
    {
      history: 0,
      pick: Rank.TEN,
      ranks: [Rank.TWO, Rank.THREE, Rank.FOUR, Rank.TEN],
    },
    {
      history: historyKey([Rank.TEN, Rank.KING]),
      pick: Rank.FOUR,
      ranks: [Rank.TWO, Rank.THREE, Rank.FOUR],
    },
    {
      history: historyKey([Rank.TEN, Rank.KING, Rank.FOUR, GO]),
      pick: Rank.TWO,
      ranks: [Rank.TWO, Rank.THREE],
    },
  ];
};
