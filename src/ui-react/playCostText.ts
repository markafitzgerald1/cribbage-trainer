import { CARD_LABELS } from "../game/Card";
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
const alternatives = new Intl.ListFormat("en", { type: "disjunction" });

export type RatedPlay = Extract<ReviewedPlay, { readonly kind: "rated" }>;

export const formatCost = (cost: number): string =>
  (cost / COSTS_PER_POINT).toFixed(FRACTION_DIGITS);

// Two cards at 0 may still differ by less than a file can store.
export const hasSharedBest = (options: RatedPlay["options"]) =>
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
 * A cost that shows as 0.00 beside "never" reads as a contradiction, so that
 * case names what the bot plays. The policy can also prefer a dearer card.
 */
export const describeNever = ({ cost, count, options }: RatedPlay): string => {
  if (cost !== 0) {
    return "The bot never makes this play.";
  }
  const chosen = options
    .filter(({ frequency }) => Number(frequency) > 0)
    .sort(
      (first, second) => Number(second.frequency) - Number(first.frequency),
    );
  const names = alternatives.format(
    chosen.map(({ rank }) => String(CARD_LABELS.at(rank))),
  );
  const start = `The bot ${count === 0 ? "leads" : "plays"} ${names} instead`;
  const dearest = Math.max(...chosen.map((option) => Number(option.cost)));
  if (dearest === 0) {
    return `${start}; any cost difference is too small to show.`;
  }
  return chosen.length === 1
    ? `${start}, which costs ${formatCost(dearest)} by this measure.`
    : `${start}, at the costs shown.`;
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

// In points, or null unless every play has a cost: a floor would understate an average.
export const totalPeggingLoss = (
  plays: readonly ReviewedPlay[],
): number | null => {
  const total = plays.reduce<number | null>(
    (sum, play) =>
      sum === null || play.kind !== "rated" || play.cost === null
        ? null
        : sum + play.cost,
    0,
  );
  return total === null ? null : total / COSTS_PER_POINT;
};
