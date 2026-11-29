/* jscpd:ignore-start */
import * as classes from "./DecisionQualityTrendDialog.module.css";
import {
  type CribRoleFilter,
  type DiscardDecisionPoint,
  type DiscardPeriodBucket,
  type DiscardTrendGranularity,
  type RollingTrendRange,
  computeDiscardQualityTrend,
} from "../ui/discardQualityTrend";
import { DIALOG_ROLE_OPTIONS, DialogFilterGroup } from "./DialogFilterGroup";
import {
  DecisionQualityChart,
  LAST_INDEX,
  type PracticeDecisionHandler,
} from "./DecisionQualityChart";
import {
  MAX_RECORDS,
  type StoredTally,
  readTallyForDisplay,
} from "../ui/discardTally";
import {
  formatAccessibleNetLoss,
  formatNetLoss,
} from "../analysis/classifyMistake";
import { useCallback, useMemo, useState } from "react";
import { DialogSummaryCards } from "./DialogSummaryCards";
import Modal from "./Modal";
import { SortOrder } from "../ui/SortOrder";
import type { StartDrillHandler } from "./usePracticeDrill";
import { TREND_HISTORY_HELP } from "../ui/recordedHistory";
import { buildMistakeQueue } from "../ui/mistakeQueue";
import { useCloseOnEscape } from "./useCloseOnEscape";
/* jscpd:ignore-end */

export interface DecisionQualityTrendDialogProps {
  readonly initialGranularity?: DiscardTrendGranularity;
  readonly initialRoleFilter?: CribRoleFilter;
  readonly onClose: () => void;
  // Starts a drill on a chart mistake's hand; null hides the detail panel's practice button.
  readonly onStartDrill?: StartDrillHandler;
  readonly show: boolean;
  // The card order the rest of the app uses, so the detail panel matches the board.
  readonly sortOrder?: SortOrder;
  readonly tally?: StoredTally | null;
}

const GRANULARITY_OPTIONS: {
  readonly label: string;
  readonly value: DiscardTrendGranularity;
}[] = [
  { label: "Rolling 20", value: "rolling20" },
  { label: "Rolling 50", value: "rolling50" },
  { label: "Day", value: "day" },
  { label: "Week", value: "week" },
  { label: "Month", value: "month" },
];

const RANGE_OPTIONS = [
  { label: "Last 100", value: "100" },
  { label: "Last 500", value: "500" },
  { label: "All", value: "all" },
] as const;

const PER_CENT = 100;

const PERCENT_DECIMAL_PLACES = 1;

const formatSkipRate = (decisions: number, skipped: number): string => {
  const handsFaced = decisions + skipped;
  return handsFaced === 0
    ? "—"
    : `${((skipped / handsFaced) * PER_CENT).toFixed(PERCENT_DECIMAL_PLACES)}%`;
};

const formatSkippedHands = (
  decisions: number,
  skipped: number,
  showSkippedHands: boolean,
): string =>
  showSkippedHands ? `${skipped} (${formatSkipRate(decisions, skipped)})` : "—";

const getLossPillClass = (loss: number | null): string => {
  if (loss === null) {
    return classes.lossPillNone;
  }
  if (loss === 0) {
    return classes.lossPillOptimal;
  }
  return "";
};

// Out of the decisions judged either way: one recorded as within simulation noise counts neither way (#774).
const bestChoiceShare = (optimal: number, judged: number): string =>
  judged > 0
    ? `${((optimal / judged) * PER_CENT).toFixed(PERCENT_DECIMAL_PLACES)}%`
    : "—";

function renderBucketRow(
  bucket: DiscardPeriodBucket,
  showSkippedHands: boolean,
): React.JSX.Element {
  const avgLoss =
    bucket.meanExpectedPointsLoss === null
      ? "—"
      : formatNetLoss(bucket.meanExpectedPointsLoss);
  const optimalPct = bestChoiceShare(
    bucket.optimalDecisions,
    bucket.judgedDecisions,
  );

  return (
    <tr key={bucket.key}>
      <td>{bucket.label}</td>
      <td>{bucket.decisions}</td>
      <td>
        <span
          aria-label={
            bucket.meanExpectedPointsLoss === null
              ? `Recorded loss for ${bucket.label} unavailable`
              : `Recorded loss for ${bucket.label}: ${formatAccessibleNetLoss(bucket.meanExpectedPointsLoss)} points per discard`
          }
          className={`${classes.lossPill} ${getLossPillClass(bucket.meanExpectedPointsLoss)}`}
          role="note"
        >
          {avgLoss}
        </span>
      </td>
      <td>{optimalPct}</td>
      <td>
        {formatSkippedHands(
          bucket.decisions,
          bucket.skippedHands,
          showSkippedHands,
        )}
      </td>
    </tr>
  );
}

function renderBreakdownTable(
  buckets: readonly DiscardPeriodBucket[],
  showSkippedHands: boolean,
): React.JSX.Element {
  return (
    <div className={classes.tableWrapper}>
      <table
        aria-label="Recorded decision history"
        className={classes.table}
      >
        <thead>
          <tr>
            <th>Period / Batch</th>
            <th>Decisions</th>
            <th>Avg recorded loss</th>
            <th>Best choice</th>
            <th>Skipped (rate)</th>
          </tr>
        </thead>
        <tbody>
          {buckets
            .slice()
            .reverse()
            .map((bucket) => renderBucketRow(bucket, showSkippedHands))}
        </tbody>
      </table>
    </div>
  );
}

function renderChartNotes(
  visible: number,
  total: number,
  includesEarlierDecisions: boolean,
): React.JSX.Element {
  return (
    <>
      {visible < total ? (
        <p className={classes.methodology}>
          The chart shows the latest {visible} of {total} decisions.
        </p>
      ) : null}
      {includesEarlierDecisions ? (
        <p className={classes.methodology}>
          The chart includes decisions from before the retained skipped-hand
          history.
        </p>
      ) : null}
    </>
  );
}

export function DecisionQualityTrendDialog({
  initialGranularity = "rolling20",
  initialRoleFilter = "all",
  onClose,
  onStartDrill = null,
  show,
  sortOrder = SortOrder.DealOrder,
  tally = null,
}: DecisionQualityTrendDialogProps): React.JSX.Element | null {
  const [granularity, setGranularity] =
    useState<DiscardTrendGranularity>(initialGranularity);
  const [roleFilter, setRoleFilter] =
    useState<CribRoleFilter>(initialRoleFilter);
  const [rollingRange, setRollingRange] = useState<RollingTrendRange>("100");

  useCloseOnEscape(show, onClose);

  /*
   * Null unless a drill can be started, so the chart hides its practice
   * button rather than rendering a dead one. The queue is rebuilt on click,
   * not every render: a tapped chart mistake resolves to its whole
   * MistakeQueueItem (the drill needs more than the hand key), and the
   * current tally is the freshest source for that.
   */
  const startDrillOnDecision = useMemo<PracticeDecisionHandler>(
    () =>
      onStartDrill === null
        ? null
        : (point: DiscardDecisionPoint) => {
            const item = buildMistakeQueue(tally ?? readTallyForDisplay()).find(
              (queueItem) => queueItem.handKey === point.handKey,
            );
            // A MistakeQueueItem is always an object, so a plain truthy check is safe.
            if (item) {
              onStartDrill(item);
            }
          },
    [onStartDrill, tally],
  );

  const changeGranularity = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setGranularity(event.currentTarget.value as DiscardTrendGranularity);
    },
    [],
  );

  const changeRoleFilter = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setRoleFilter(event.currentTarget.value as CribRoleFilter);
    },
    [],
  );

  const changeRange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      setRollingRange(event.currentTarget.value as RollingTrendRange);
    },
    [],
  );

  if (!show) {
    return null;
  }

  const trend = computeDiscardQualityTrend(tally ?? readTallyForDisplay(), {
    granularity,
    roleFilter,
    rollingRange,
  });

  const totalDecisions = trend.totalAuthenticDecisions;
  const shares = trend.buckets.reduce(
    (totals, bucket) => ({
      judged: totals.judged + bucket.judgedDecisions,
      optimal: totals.optimal + bucket.optimalDecisions,
    }),
    { judged: 0, optimal: 0 },
  );
  const totalLoss = trend.buckets.reduce(
    (sum, bucket) =>
      sum + (bucket.meanExpectedPointsLoss ?? 0) * bucket.decisions,
    0,
  );
  const overallAvgLoss =
    totalDecisions > 0 ? formatNetLoss(totalLoss / totalDecisions) : "—";
  const isRolling = granularity === "rolling20" || granularity === "rolling50";
  const chartDecisionCount = (trend.rollingMeans ?? trend.decisionPoints)
    .length;
  const chartTotal =
    trend.rollingMeans?.at(LAST_INDEX)?.ordinal ?? totalDecisions;
  const showSkippedHands = roleFilter === "all";

  return (
    <Modal
      onClose={onClose}
      show={show}
    >
      <section
        aria-label="Decision quality over time"
        className={classes.dialog}
      >
        <h2 className={classes.title}>Decision quality over time</h2>
        <div className={classes.controls}>
          <DialogFilterGroup
            classes={classes}
            currentValue={granularity}
            groupName="trend-granularity"
            legendText="Granularity"
            onChange={changeGranularity}
            options={GRANULARITY_OPTIONS}
          />
          <DialogFilterGroup
            classes={classes}
            currentValue={roleFilter}
            groupName="trend-role-filter"
            legendText="Crib role"
            onChange={changeRoleFilter}
            options={DIALOG_ROLE_OPTIONS}
          />
          {isRolling ? (
            <label className={classes.rangeFilter}>
              <span>Range</span>
              <select
                className={classes.option}
                onChange={changeRange}
                value={rollingRange}
              >
                {RANGE_OPTIONS.map(({ label, value }) => (
                  <option
                    key={value}
                    value={value}
                  >
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {trend.isAtRecordCap ? (
          <div
            className={classes.horizonNotice}
            role="status"
          >
            Decision and skipped-hand history each retain up to{" "}
            {MAX_RECORDS.toLocaleString("en-US")} entries. This view may not
            include earlier play.
          </div>
        ) : null}

        <details className={classes.methodology}>
          <summary>About these figures</summary>
          <p>
            {TREND_HISTORY_HELP} Rolling batches smooth small-sample swings; use
            each calendar period&apos;s decision count to judge its signal. The
            rolling chart line shows the trailing average.
          </p>
        </details>

        {showSkippedHands ? null : (
          <p className={classes.methodology}>
            Skipped hands have no crib role and are excluded from this view.
          </p>
        )}

        <DialogSummaryCards
          classes={classes}
          metrics={[
            { label: "Decisions", value: totalDecisions },
            {
              accessibleValue:
                totalDecisions > 0
                  ? `Recorded loss overall: ${formatAccessibleNetLoss(totalLoss / totalDecisions)} points per discard`
                  : "Recorded loss overall unavailable",
              label: "Avg recorded loss",
              value: overallAvgLoss,
            },
            {
              label: "Best choice",
              value: bestChoiceShare(shares.optimal, shares.judged),
            },
            {
              label: "Skipped",
              value: formatSkippedHands(
                totalDecisions,
                trend.totalSkippedHands,
                showSkippedHands,
              ),
            },
          ]}
        />

        <DecisionQualityChart
          buckets={trend.buckets}
          decisionPoints={trend.decisionPoints}
          granularity={granularity}
          onPracticeDecision={startDrillOnDecision}
          rollingMeans={trend.rollingMeans}
          sortOrder={sortOrder}
          totalDecisions={chartTotal}
        />

        {isRolling
          ? renderChartNotes(
              chartDecisionCount,
              chartTotal,
              trend.chartIncludesEarlierDecisions,
            )
          : null}

        {renderBreakdownTable(trend.buckets, showSkippedHands)}
      </section>
    </Modal>
  );
}

DecisionQualityTrendDialog.defaultProps = {
  initialGranularity: "rolling20",
  initialRoleFilter: "all",
  onStartDrill: null,
  sortOrder: SortOrder.DealOrder,
  tally: null,
};
