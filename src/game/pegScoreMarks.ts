import { type PeggingStep, type Seat, countValue } from "./pegging";
import type { Rank } from "./Card";

export interface ScoreEvent {
  readonly count: number;
  // Position of the scoring card among the cards played this hand.
  readonly play: number;
  readonly points: number;
  readonly reasons: readonly string[];
  readonly seat: Seat;
}

interface Tally {
  readonly count: number;
  // The running count after each card played.
  readonly counts: readonly number[];
  readonly events: readonly ScoreEvent[];
  readonly play: number;
}

export const tallyPlays = (
  steps: readonly PeggingStep[],
  playedRanks: readonly Rank[],
): Pick<Tally, "counts" | "events"> =>
  steps.reduce<Tally>(
    ({ count, counts, events, play }, { kind, score }) => {
      if (kind === "reset") {
        return { count: 0, counts, events, play };
      }
      const nextPlay = kind === "play" ? play + 1 : play;
      const nextCount =
        kind === "play"
          ? count + countValue(playedRanks.at(nextPlay) as Rank)
          : count;
      // A go point has no card of its own, so it joins the last card played.
      return {
        count: nextCount,
        counts: kind === "play" ? [...counts, nextCount] : counts,
        events:
          score === null
            ? events
            : [...events, { ...score, count: nextCount, play: nextPlay }],
        play: nextPlay,
      };
    },
    { count: 0, counts: [], events: [], play: -1 },
  );

const UNCOUNTED_REASONS = new Set(["go", "last card"]);
const COUNT_REASONS = new Set(["fifteen", "thirty-one"]);

export const statesCount = ({ reasons }: Pick<ScoreEvent, "reasons">) =>
  !UNCOUNTED_REASONS.has(reasons.join(", "));

export const describeScore = (
  { count, points, reasons }: Pick<ScoreEvent, "count" | "points" | "reasons">,
  who: string,
): string => {
  const reason = reasons.join(", ");
  if (!statesCount({ reasons })) {
    return `${who} ${reason} for ${points}`;
  }
  const scored = `${who} ${count} for ${points}`;
  return COUNT_REASONS.has(reason) ? scored : `${scored} (${reason})`;
};
