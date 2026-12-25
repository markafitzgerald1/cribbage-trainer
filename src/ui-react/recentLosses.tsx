import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import {
  type HandLosses,
  readHandLosses,
  recordHandLosses,
  withHand,
} from "../ui/playLosses";
import {
  formatAccessibleNetLoss,
  formatNetLoss,
} from "../analysis/classifyMistake";
import { useEffect, useMemo } from "react";
import { withoutFloatResidue } from "../analysis/discardQuality";

export const renderLoss = (loss: number) => (
  <>
    <span aria-hidden="true">{formatNetLoss(loss)}</span>
    <span className={trainerClasses.visuallyHidden}>
      {formatAccessibleNetLoss(loss)} points
    </span>
  </>
);

// The hands to average, ending with this one, once it has a loss to add.
export const useRecentLosses = (
  latest: HandLosses | null,
): readonly HandLosses[] => {
  const earlier = useMemo(() => readHandLosses(), []);
  useEffect(() => {
    if (latest !== null) {
      recordHandLosses(latest);
    }
  }, [latest]);
  return earlier === null || latest === null ? [] : withHand(earlier, latest);
};

const mean = (losses: readonly number[]) =>
  withoutFloatResidue(
    losses.reduce((sum, loss) => sum + loss, 0) / losses.length,
  );

const averageLosses = (hands: readonly HandLosses[]) => {
  const rated = hands.flatMap(({ pegging }) =>
    pegging === null ? [] : [pegging],
  );
  return {
    averages: (
      <>
        discard {renderLoss(mean(hands.map(({ discard }) => discard)))}, pegging{" "}
        {rated.length === 0 ? "not rated" : renderLoss(mean(rated))}
      </>
    ),
    ratedCount: rated.length,
  };
};

// One hand's losses are shown already, and an average of one says nothing more.
const hasAverage = (hands: readonly HandLosses[]) => hands.length > 1;

export const renderRecentSummary = (hands: readonly HandLosses[]) =>
  hasAverage(hands) ? (
    <span className={classes.summaryLine}>
      {" "}
      Last {hands.length} hands: {averageLosses(hands).averages}
    </span>
  ) : null;

export const renderRecentLosses = (hands: readonly HandLosses[]) => {
  if (!hasAverage(hands)) {
    return null;
  }
  const { averages, ratedCount } = averageLosses(hands);
  return (
    <section aria-label="Recent hands">
      <h4>Recent hands</h4>
      <p>
        Over your last {hands.length} hands, lost per hand: {averages}.
        {ratedCount === hands.length || ratedCount === 0
          ? null
          : ` Pegging counts only hands with every play rated: ${ratedCount}.`}
      </p>
      <p>
        Pegging is measured against this bot and the discard by the app&rsquo;s
        tables, so take the comparison as a guide.
      </p>
    </section>
  );
};
