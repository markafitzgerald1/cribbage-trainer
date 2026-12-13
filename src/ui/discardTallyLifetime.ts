import {
  type DecisionTimeTotals,
  readDecisionTimeTotals,
} from "./decisionTime";
import { isObject } from "./isObject";

export interface LifetimeTotals {
  readonly decisionTime?: DecisionTimeTotals;
  readonly decisions: number;
  readonly expectedPointsLossTotal: number;
  readonly optimalDecisions: number;
  readonly skippedHands: number;
}
export const emptyLifetime: LifetimeTotals = {
  decisions: 0,
  expectedPointsLossTotal: 0,
  optimalDecisions: 0,
  skippedHands: 0,
};
interface MaybeLifetime {
  readonly decisionTime?: unknown;
  readonly decisions?: unknown;
  readonly expectedPointsLossTotal?: unknown;
  readonly optimalDecisions?: unknown;
  readonly skippedHands?: unknown;
}

export const parseLifetime = (value: unknown): LifetimeTotals => {
  if (!isObject(value)) {
    return emptyLifetime;
  }
  const { decisionTime, ...otherFields } = value as MaybeLifetime;
  const { decisions, expectedPointsLossTotal, optimalDecisions, skippedHands } =
    otherFields;
  const timing = readDecisionTimeTotals(decisionTime);
  return typeof decisions === "number" &&
    typeof expectedPointsLossTotal === "number" &&
    typeof optimalDecisions === "number"
    ? {
        ...otherFields,
        ...(timing === null ? {} : { decisionTime: timing }),
        decisions,
        expectedPointsLossTotal,
        optimalDecisions,
        // Absent in a tally written before skips were counted, which is a history worth keeping rather than discarding.
        skippedHands: typeof skippedHands === "number" ? skippedHands : 0,
      }
    : emptyLifetime;
};
