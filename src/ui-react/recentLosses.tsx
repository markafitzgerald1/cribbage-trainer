import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { type HandLosses, readHandLosses, withHand } from "../ui/playLosses";
import {
  formatAccessibleNetLoss,
  formatNetLoss,
} from "../analysis/classifyMistake";
import { useMemo } from "react";
import { withoutFloatResidue } from "../analysis/discardQuality";

export const renderLoss = (loss: number) => (
  <>
    <span aria-hidden="true">{formatNetLoss(loss)}</span>
    <span className={trainerClasses.visuallyHidden}>
      {formatAccessibleNetLoss(loss)} points
    </span>
  </>
);

// The hands to average, always with this one, once it is rated or cannot be.
export const useRecentLosses = (
  latest: HandLosses | null,
): readonly HandLosses[] =>
  useMemo(() => {
    if (latest === null) {
      return [];
    }
    const stored = readHandLosses();
    return stored === null ? [] : withHand(stored, latest);
  }, [latest]);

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
    // How many hands the pegging average covers, when that is not all of them.
    fewerRated:
      rated.length === 0 || rated.length === hands.length ? null : rated.length,
  };
};

export const renderRecentSummary = (hands: readonly HandLosses[]) => {
  // One hand's losses are shown already, and an average of one says nothing more.
  if (hands.length <= 1) {
    return null;
  }
  const recent = averageLosses(hands);
  return (
    <span className={classes.summaryLine}>
      {" "}
      Per hand, last {hands.length}: {recent.averages}
      {recent.fewerRated === null ? null : ` (${recent.fewerRated}\u00a0rated)`}
    </span>
  );
};

const renderAverages = (hands: readonly HandLosses[]) => {
  const recent = averageLosses(hands);
  return (
    <section aria-label="Recent hands">
      <h4>Recent hands</h4>
      <p>
        Over your last {hands.length === 1 ? "hand" : `${hands.length} hands`},
        lost per hand: {recent.averages}.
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

export const renderRecentLosses = (hands: readonly HandLosses[]) =>
  hands.length <= 1 ? null : renderAverages(hands);

// Before a deal no hand's own losses are on screen, so even one is worth showing.
export const renderStoredLosses = () => {
  const hands = readHandLosses();
  return hands === null || hands.length === 0 ? null : (
    <div className={classes.review}>{renderAverages(hands)}</div>
  );
};
