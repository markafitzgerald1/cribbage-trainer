import * as classes from "./DiscardTallyView.module.css";
import {
  type DiscardTallySummary,
  type StoredTally,
  readTallyForDisplay,
} from "../ui/discardTally";
import {
  HISTORY_UNSAVED_NOTICE,
  TALLY_HISTORY_HELP,
} from "../ui/recordedHistory";
import { type MistakeQueueItem, buildMistakeQueue } from "../ui/mistakeQueue";
import {
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  StartAutoDrillHandler,
  StartDrillHandler,
} from "./usePracticeDrill";
import {
  formatAccessibleNetLoss,
  formatNetLoss,
} from "../analysis/classifyMistake";
import { hasTallyToShow, hasUnsavedNotice } from "../ui/hasTallyToShow";
import { DecisionQualityTrendDialog } from "./DecisionQualityTrendDialog";
import type { DrillSource } from "../ui/trackEvent";
import { MistakeQueueDialog } from "./MistakeQueueDialog";
import { SortOrder } from "../ui/SortOrder";
import { dismissNotice } from "../ui/tallySaving";
import { formatDecisionTime } from "../ui/decisionTime";
import { reportTraining } from "../ui/trainingTelemetry";

const SHARE_FRACTION_DIGITS = 1;
const PER_CENT = 100;

/*
 * One decimal at every count rather than a whole number for some and a
 * fraction for others, so two shares on the same row stay comparable at a
 * glance.
 */
const shareOf = (part: number, whole: number) =>
  `${((part / whole) * PER_CENT).toFixed(SHARE_FRACTION_DIGITS)}%`;

/*
 * The count is the figure; the parenthesized share is a second span the
 * stylesheet can drop on its own. Stacked (portrait) mode hides `.share`
 * so only the raw count — from which the share is derivable anyway — has
 * to fit a phone-width three-column row.
 */
const countAndShare = (part: number, whole: number): ReactNode => (
  <>
    {`${part}/${whole}`}
    <span className={classes.share}>{` (${shareOf(part, whole)})`}</span>
  </>
);

// An empty cell holds the column open; omitting it would shift every figure to its left.
const blankWhen = (hasToday: boolean) => (hasToday ? "" : null);

// The button goes with the notice, so focus moves to the tally rather than the page body, and not to a control a second key press would act on.
const handleDismiss = (event: MouseEvent<HTMLButtonElement>) => {
  const tally = event.currentTarget.closest("[tabindex]") as HTMLElement;
  dismissNotice();
  tally.focus();
};

// Announced from Trainer, whose live region is in the page before this appears.
const renderUnsavedNotice = (summary: DiscardTallySummary) =>
  hasUnsavedNotice(summary) ? (
    <p className={classes.unsaved}>
      {/* The button shares the sign's column, so it adds no line to the box. */}
      <span className={classes.unsavedControls}>
        {/* The selector keeps phones from drawing the sign as an emoji. */}
        <span
          aria-hidden="true"
          className={classes.unsavedSign}
        >
          {"\u26A0\uFE0E"}
        </span>
        <button
          aria-label="Dismiss"
          className={classes.dismiss}
          onClick={handleDismiss}
          type="button"
        >
          {"\u2715"}
        </button>
      </span>
      <span>{HISTORY_UNSAVED_NOTICE}</span>
    </p>
  ) : null;

// Alone when no figures exist yet, rather than over an empty table.
const renderNoticeAlone = (summary: DiscardTallySummary) =>
  summary.isUnsaved === true ? (
    <div
      className={hasUnsavedNotice(summary) ? classes.tally : classes.emptied}
      tabIndex={-1}
    >
      {renderUnsavedNotice(summary)}
    </div>
  ) : null;

interface DiscardTallyViewProps {
  readonly onStartAutoDrill?: StartAutoDrillHandler;
  readonly onStartDrill?: StartDrillHandler;
  readonly sortOrder?: SortOrder;
  readonly summary: DiscardTallySummary;
  readonly tally?: StoredTally | null;
}

const renderMeasure = (
  measure: string,
  today: ReactNode,
  allTime: ReactNode,
) => (
  <>
    <span className={classes.label}>{measure}</span>
    {today === null ? null : <span className={classes.figure}>{today}</span>}
    <span className={classes.figure}>{allTime}</span>
  </>
);

const renderDecisionTime = (
  { meanDecisionActiveMs, todayMeanDecisionActiveMs }: DiscardTallySummary,
  hasToday: boolean,
) =>
  typeof meanDecisionActiveMs === "number"
    ? renderMeasure(
        "Avg decision time",
        typeof todayMeanDecisionActiveMs === "number"
          ? formatDecisionTime(todayMeanDecisionActiveMs)
          : blankWhen(hasToday),
        formatDecisionTime(meanDecisionActiveMs),
      )
    : null;

const recordedLossFigure = (
  period: "all time" | "today",
  loss: number,
): ReactNode => (
  <span
    aria-label={`Recorded loss ${period}: ${formatAccessibleNetLoss(loss)} points per discard`}
    role="note"
  >
    {formatNetLoss(loss)}
  </span>
);

const useTallyShown = (summary: DiscardTallySummary) => {
  const tallyVisible = hasTallyToShow(summary);
  const wasVisible = useRef(false);
  const { decisions, skippedHands } = summary;
  useEffect(() => {
    if (tallyVisible && !wasVisible.current)
      reportTraining("tally_shown", { decisions, skippedHands });
    wasVisible.current = tallyVisible;
  }, [decisions, skippedHands, tallyVisible]);

  return [tallyVisible, decisions - summary.withinNoiseDecisions] as const;
};

/*
 * What a player's own discards have given up against the best available one,
 * across every session on this browser. Named for the quantity rather than
 * the idea — "cost" alone left a reader asking what was being spent — and
 * phrased per discard because a total only says how much has been played.
 *
 * A grid of measures against periods, rather than sentences that wrap. Each
 * period is named once in a heading and every figure sits in its column, so
 * a reader can compare down as well as across. The sentence form put a label
 * and two figures on one line and let them wrap wherever they ran out of
 * room, which on a phone turned two rows into four ragged ones.
 */
export function DiscardTallyView({
  onStartAutoDrill = null,
  onStartDrill = null,
  sortOrder = SortOrder.Descending,
  summary,
  tally: injectedTally = null,
}: DiscardTallyViewProps): ReactNode {
  const [showTrend, setShowTrend] = useState(false);
  const [showQueue, setShowQueue] = useState(false);

  const [isVisible, judged] = useTallyShown(summary);
  const hasMistakes = judged > summary.optimalDecisions;
  const handleOpenTrend = useCallback(() => {
    setShowTrend(true);
    reportTraining("trend_opened", {
      cribRoleFilter: "all",
      decisions: summary.decisions,
    });
  }, [summary.decisions]);
  const handleCloseTrend = useCallback(() => {
    setShowTrend(false);
  }, []);

  const handleOpenQueue = useCallback(() => {
    setShowQueue(true);
    const queue = buildMistakeQueue(
      injectedTally ?? readTallyForDisplay(),
      !hasMistakes,
    );
    reportTraining("mistake_queue_opened", {
      masteredCount: queue.filter((item) => item.isMastered).length,
      queueSize: queue.length,
    });
  }, [hasMistakes, injectedTally]);
  const handleCloseQueue = useCallback(() => {
    setShowQueue(false);
  }, []);

  /*
   * Close the open dialog before the board changes under it, so the drill
   * starts on a clean screen. Each wrapper is null when its upstream
   * handler is — the dialog gates "Start drill" / "Practice this" on a null
   * handler, and a non-null pass-through wrapper would defeat that and show
   * buttons that then only close the dialog.
   */
  const startDrillClosing = useCallback(
    (closeDialog: () => void, source?: DrillSource): StartDrillHandler =>
      onStartDrill === null
        ? null
        : (
            item: MistakeQueueItem,
            origin?: DrillSource,
            queueSize?: number,
          ) => {
            closeDialog();
            onStartDrill(item, source ?? origin, queueSize);
          },
    [onStartDrill],
  );
  const handleStartDrill = useMemo(
    () => startDrillClosing(handleCloseQueue),
    [handleCloseQueue, startDrillClosing],
  );
  const handleStartDrillFromTrend = useMemo(
    () => startDrillClosing(handleCloseTrend, "chart"),
    [handleCloseTrend, startDrillClosing],
  );
  const handleStartAutoDrill: StartAutoDrillHandler = useMemo(
    () =>
      onStartAutoDrill === null
        ? null
        : () => {
            setShowQueue(false);
            onStartAutoDrill();
          },
    [onStartAutoDrill],
  );

  /*
   * Nothing is shown until a hand has been either played or walked away from.
   * Skips alone are enough: a player who has only avoided hands is exactly
   * who this row was added for, and hiding it until they complete a discard
   * would keep it from the one person it has something to say to.
   */
  if (!isVisible) {
    return renderNoticeAlone(summary);
  }
  const faced = summary.decisions + summary.skippedHands;
  const facedToday = summary.todayDecisions + summary.todaySkippedHands;
  const hasToday = facedToday > 0;
  const columns = hasToday ? classes.withToday : classes.allTimeOnly;
  // Recorded noise cannot establish whether the choice was best, so it must not change the share.
  const judgedToday =
    summary.todayDecisions - summary.todayWithinNoiseDecisions;

  return (
    <div
      className={`${classes.tally} ${columns}`}
      tabIndex={-1}
    >
      {renderUnsavedNotice(summary)}
      <details className={classes.historyHelp}>
        <summary>Discards</summary>
        <p>{TALLY_HISTORY_HELP}</p>
      </details>
      <span />
      {hasToday ? <span className={classes.period}>today</span> : null}
      <span className={classes.period}>all time</span>
      {/*
       * The decision measures are blank rather than absent when nothing has
       * been scored, so the skip row below keeps its columns and a reader
       * sees which figures exist rather than a table that changes shape.
       */}
      {/* Guarded on the mean rather than the count, which says the same thing and leaves no branch that cannot run. */}
      {summary.meanExpectedPointsLoss === null
        ? null
        : renderMeasure(
            "Avg recorded loss",
            summary.todayMeanExpectedPointsLoss === null
              ? blankWhen(hasToday)
              : recordedLossFigure(
                  "today",
                  summary.todayMeanExpectedPointsLoss,
                ),
            recordedLossFigure("all time", summary.meanExpectedPointsLoss),
          )}
      {renderDecisionTime(summary, hasToday)}
      {judged === 0
        ? null
        : renderMeasure(
            "Best choice",
            judgedToday === 0
              ? blankWhen(hasToday)
              : countAndShare(summary.todayOptimalDecisions, judgedToday),
            countAndShare(summary.optimalDecisions, judged),
          )}
      {/*
       * Only once a hand has been abandoned, so an untouched row never implies
       * a habit nobody has. The share is of the hands actually faced — those
       * played plus those left — because that is the question it answers: how
       * often a hand gets walked away from rather than decided.
       */}
      {summary.skippedHands === 0
        ? null
        : renderMeasure(
            "Hands skipped",
            hasToday
              ? countAndShare(summary.todaySkippedHands, facedToday)
              : null,
            countAndShare(summary.skippedHands, faced),
          )}
      <div className={classes.actionsRow}>
        <button
          className={classes.trendButton}
          onClick={handleOpenTrend}
          type="button"
        >
          Quality trend
        </button>
        {hasMistakes || summary.hasTimedOptimalDecisions === true ? (
          <button
            className={classes.trendButton}
            onClick={handleOpenQueue}
            type="button"
          >
            Practice queue
          </button>
        ) : null}
      </div>
      {showTrend ? (
        <DecisionQualityTrendDialog
          onClose={handleCloseTrend}
          onStartDrill={handleStartDrillFromTrend}
          show={showTrend}
          sortOrder={sortOrder}
          tally={injectedTally}
        />
      ) : null}
      {showQueue ? (
        <MistakeQueueDialog
          initialSortOrder={hasMistakes ? "priority" : "longestTime"}
          onClose={handleCloseQueue}
          onStartAutoDrill={handleStartAutoDrill}
          onStartDrill={handleStartDrill}
          show={showQueue}
          sortOrder={sortOrder}
          tally={injectedTally}
        />
      ) : null}
    </div>
  );
}

DiscardTallyView.defaultProps = {
  onStartAutoDrill: null,
  onStartDrill: null,
  sortOrder: SortOrder.Descending,
  tally: null,
};
