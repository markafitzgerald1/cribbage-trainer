import type { DiscardDecisionRecord } from "./discardDecisionRecord";
import { isFiniteNonNegative } from "./isFiniteNonNegative";
import { isObject } from "./isObject";

export interface DecisionTimeTotals {
  readonly count: number;
  readonly totalMs: number;
}

export const readDecisionTimeTotals = (
  value: unknown,
): DecisionTimeTotals | null => {
  if (!isObject(value)) {
    return null;
  }
  const { count, totalMs } = value as Partial<DecisionTimeTotals>;
  return isFiniteNonNegative(count) &&
    Number.isSafeInteger(count) &&
    count > 0 &&
    isFiniteNonNegative(totalMs)
    ? { ...value, count, totalMs }
    : null;
};

export const MILLISECONDS_PER_SECOND = 1000;

export const formatDecisionTime = (elapsedMs: number): string =>
  `${(elapsedMs / MILLISECONDS_PER_SECOND).toFixed(1)} s`;

export const isTimedOptimalDecision = (
  record: DiscardDecisionRecord,
): boolean =>
  !record.isPractice &&
  record.isOptimal &&
  isFiniteNonNegative(record.decisionActiveMs);

export const summarizeDecisionTime = (
  lifetime: DecisionTimeTotals | undefined,
  records: readonly DiscardDecisionRecord[],
  today: readonly DiscardDecisionRecord[],
) => {
  const timedToday = today.flatMap(({ decisionActiveMs }) =>
    isFiniteNonNegative(decisionActiveMs) ? [decisionActiveMs] : [],
  );
  const totalToday = timedToday.reduce((total, elapsed) => total + elapsed, 0);
  return {
    ...(lifetime
      ? { meanDecisionActiveMs: lifetime.totalMs / lifetime.count }
      : {}),
    ...(timedToday.length === 0
      ? {}
      : { todayMeanDecisionActiveMs: totalToday / timedToday.length }),
    ...(records.some(isTimedOptimalDecision)
      ? { hasTimedOptimalDecisions: true }
      : {}),
  };
};
