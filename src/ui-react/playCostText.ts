import { COSTS_PER_POINT } from "../game/pegPolicyShard";
import type { ReviewedPlay } from "../game/policyReview";

/*
 * The bands are Mark's (simulate-cribbage-games#260). Costs are exact for the
 * average hand, not for the exact cards held: conditioning on those often
 * reorders cards under a tenth of a point apart, and seldom ones over a quarter.
 */
const CLOSE_CALL_BELOW = 10;
const PROBABLY_WORSE_BELOW = 25;
const FRACTION_DIGITS = 2;

type RatedPlay = Extract<ReviewedPlay, { readonly kind: "rated" }>;

export const formatCost = (cost: number): string =>
  (cost / COSTS_PER_POINT).toFixed(FRACTION_DIGITS);

// Two cards at 0 may still differ by less than a file can store.
const hasSharedBest = (options: RatedPlay["options"]) =>
  options.filter(({ cost }) => cost === 0).length > 1;

export const describeCost = (
  cost: number,
  options: RatedPlay["options"],
): string => {
  const shown = formatCost(cost);
  if (cost === 0) {
    return `${hasSharedBest(options) ? "Level with the best" : "Best play"} (${shown})`;
  }
  if (cost < CLOSE_CALL_BELOW) {
    return `Close call (${shown})`;
  }
  return cost < PROBABLY_WORSE_BELOW
    ? `Probably worse (${shown})`
    : `Costs ${shown}`;
};

/*
 * Costs add up without counting a loss twice, because each is measured against
 * best play from that point on. Without a cost for every play, the sum is only
 * a floor. Null when no play has a cost, so the caller falls back to frequencies.
 */
export const summarizeCosts = (
  plays: readonly ReviewedPlay[],
): string | null => {
  const costed = plays.flatMap((play) =>
    play.kind === "rated" && play.cost !== null
      ? [{ cost: play.cost, options: play.options }]
      : [],
  );
  const costs = costed.map(({ cost }) => cost);
  if (costs.length === 0) {
    return null;
  }
  const total = costs.reduce((sum, cost) => sum + cost, 0);
  const isPartial = costs.length < plays.length;
  if (total === 0) {
    const isShared = costed.some(({ options }) => hasSharedBest(options));
    const whole = isShared ? "pegging level with the best" : "best pegging";
    return isPartial ? "some plays not rated" : whole;
  }
  return isPartial
    ? `pegging lost at least ${formatCost(total)}, some plays not rated`
    : `pegging lost ${formatCost(total)}`;
};
