import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import {
  type HandLosses,
  STORED_HANDS,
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

const renderAverageRow = (label: string, hands: readonly HandLosses[]) => {
  const rated = hands.flatMap(({ pegging }) =>
    pegging === null ? [] : [pegging],
  );
  return (
    <tr>
      <th scope="row">
        {label} {formatCount(hands.length)}
      </th>
      <td>{renderLoss(mean(hands.map(({ discard }) => discard)))}</td>
      <td>
        {rated.length === 0 ? "not rated" : renderLoss(mean(rated))}
        {rated.length > 0 && rated.length < hands.length
          ? ` (${formatCount(rated.length)}\u00a0rated)`
          : null}
      </td>
    </tr>
  );
};

export const renderRecentLosses = ({ all, recent }: RecordedLosses) =>
  all.length === 0 ? null : (
    <section
      aria-label="Recent hands against the bot"
      className={classes.averages}
    >
      <table>
        {/* Named for screen readers only, as a title row would scroll a phone. */}
        <caption className={trainerClasses.visuallyHidden}>
          Points lost per hand (a guide)
        </caption>
        <thead>
          <tr>
            <th scope="col">Lost per hand</th>
            <th scope="col">Discard</th>
            <th scope="col">Pegging</th>
          </tr>
        </thead>
        <tbody>
          {all.length > recent.length ? renderAverageRow("Last", recent) : null}
          {/* At the storage limit older hands may be gone, so it may not be all. */}
          {renderAverageRow(all.length < STORED_HANDS ? "All" : "Last", all)}
        </tbody>
      </table>
    </section>
  );

export const storedLosses = (): RecordedLosses => {
  const all = readHandLosses() ?? [];
  return { all, recent: recentOf(all) };
};
