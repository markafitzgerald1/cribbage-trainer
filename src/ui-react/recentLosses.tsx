import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import {
  type HandLosses,
  readHandLosses,
  recentOf,
  withHand,
} from "../ui/playLosses";
import {
  formatAccessibleNetLoss,
  formatNetLoss,
} from "../analysis/classifyMistake";
import { useMemo } from "react";
import { withoutFloatResidue } from "../analysis/discardQuality";

export interface RecordedLosses {
  readonly all: readonly HandLosses[];
  readonly recent: readonly HandLosses[];
}

const EMPTY_LOSSES: RecordedLosses = { all: [], recent: [] };

const formatCount = (count: number) => count.toLocaleString("en-US");

export const renderLoss = (loss: number) => (
  <>
    <span aria-hidden="true">{formatNetLoss(loss)}</span>
    <span className={trainerClasses.visuallyHidden}>
      {formatAccessibleNetLoss(loss)} points
    </span>
  </>
);

// The hands to average, always with this one, once it is rated or cannot be.
export const useRecentLosses = (latest: HandLosses | null): RecordedLosses =>
  useMemo(() => {
    if (latest === null) {
      return EMPTY_LOSSES;
    }
    const stored = readHandLosses();
    return stored === null
      ? EMPTY_LOSSES
      : {
          all: withHand(stored, latest),
          recent: recentOf(withHand(recentOf(stored), latest)),
        };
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

const renderSummaryLine = (label: string, hands: readonly HandLosses[]) => {
  const summary = averageLosses(hands);
  return (
    <span className={classes.summaryLine}>
      {" "}
      {label}: {summary.averages}
      {summary.fewerRated === null
        ? null
        : ` (${formatCount(summary.fewerRated)}\u00a0rated)`}
    </span>
  );
};

export const renderRecentSummary = ({ all, recent }: RecordedLosses) => {
  // One hand's losses are shown already, and an average of one says nothing more.
  if (all.length <= 1) {
    return null;
  }
  return (
    <>
      {renderSummaryLine(`Per hand, last ${recent.length}`, recent)}
      {all.length > recent.length
        ? renderSummaryLine(`All ${formatCount(all.length)} still stored`, all)
        : null}
    </>
  );
};

const renderAverageSentence = (span: string, hands: readonly HandLosses[]) => {
  const { averages, fewerRated } = averageLosses(hands);
  return (
    <p>
      {span}, lost per hand: {averages}.
      {fewerRated === null
        ? null
        : ` Pegging counts only hands with every play rated: ${formatCount(fewerRated)}.`}
    </p>
  );
};

// The review nests it under its own headings; before a deal only the title is above.
const renderAverages = (
  { all, recent }: RecordedLosses,
  Heading: "h2" | "h4",
) => (
  <section aria-label="Recent hands against the bot">
    <Heading>Recent hands against the bot</Heading>
    {renderAverageSentence(
      `Over your last ${recent.length === 1 ? "hand" : `${recent.length} hands`}`,
      recent,
    )}
    {all.length > recent.length
      ? renderAverageSentence(
          `Over all ${formatCount(all.length)} hands still stored`,
          all,
        )
      : null}
    <p>
      Pegging is measured against this bot and the discard by the app&rsquo;s
      tables, so take the comparison as a guide.
    </p>
  </section>
);

export const renderRecentLosses = (losses: RecordedLosses) =>
  losses.all.length <= 1 ? null : renderAverages(losses, "h4");

// Before a deal no hand's own losses are on screen, so even one is worth showing.
export const renderStoredLosses = () => {
  const hands = readHandLosses();
  return hands === null || hands.length === 0 ? null : (
    <div className={classes.review}>
      {renderAverages({ all: hands, recent: recentOf(hands) }, "h2")}
    </div>
  );
};
