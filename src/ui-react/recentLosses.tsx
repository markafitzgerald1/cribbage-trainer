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

// One hand's losses are shown already, and an average of one says nothing more.
const averageLosses = (hands: readonly HandLosses[]) => {
  if (hands.length <= 1) {
    return null;
  }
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
    // How many hands the pegging average covers, when that is not all of them.
    fewerRated:
      rated.length === 0 || rated.length === hands.length ? null : rated.length,
  };
};

export const renderRecentSummary = (hands: readonly HandLosses[]) => {
  const recent = averageLosses(hands);
  return recent === null ? null : (
    <span className={classes.summaryLine}>
      {" "}
      Per hand, last {hands.length}: {recent.averages}
      {recent.fewerRated === null ? null : ` (${recent.fewerRated}\u00a0rated)`}
    </span>
  );
};

export const renderRecentLosses = (hands: readonly HandLosses[]) => {
  const recent = averageLosses(hands);
  if (recent === null) {
    return null;
  }
  return (
    <section aria-label="Recent hands">
      <h4>Recent hands</h4>
      <p>
        Over your last {hands.length} hands, lost per hand: {recent.averages}.
        {recent.fewerRated === null
          ? null
          : ` Pegging counts only hands with every play rated: ${recent.fewerRated}.`}
      </p>
      <p>
        Pegging is measured against this bot and the discard by the app&rsquo;s
        tables, so take the comparison as a guide.
      </p>
    </section>
  );
};
