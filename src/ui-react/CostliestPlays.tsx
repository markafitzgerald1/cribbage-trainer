import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { type Card, serializeHand } from "../game/Card";
import {
  type CostlyPlay,
  areCostlyPlaysUnsaved,
  readCostlyPlays,
} from "../ui/costlyPlays";
import { SAID_GO, type TableRun, positionOf } from "../ui/costlyPlayPosition";
import { type SyntheticEvent, useCallback, useState } from "react";
import { inOrder, renderMiniCards } from "./playBotHandCounting";
import type { SortOrder } from "../ui/SortOrder";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { renderLoss } from "./recentLosses";

const MAX_SHOWN = 20;

interface CostliestPlaysProps {
  readonly sortOrder: SortOrder;
}

// Among equal costs the newest comes first, as its hand is the freshest.
const costliest = (plays: readonly CostlyPlay[]) =>
  [...plays]
    .reverse()
    .sort((first, second) => second.cost - first.cost)
    .slice(0, MAX_SHOWN);

const renderBest = (cards: readonly Card[]) =>
  cards.flatMap((card, index) => [
    index > 0 ? " or " : "",
    renderMiniCards([card]),
  ]);

// Seen only, as a screen reader would name the mark.
const renderMark = (mark: string) => <span aria-hidden="true">{mark}</span>;

// Unique in its list, as it spells out everything up to the run.
const runKey = (runs: readonly TableRun[]) =>
  runs.map((run) => (run === SAID_GO ? run : serializeHand(run))).join(" ");

// The first runs, from counts that have ended, are dimmed.
const renderRuns = (runs: readonly TableRun[], ended: number) =>
  runs.map((run, index) => (
    <span
      className={index < ended ? classes.earlier : ""}
      key={runKey(runs.slice(0, index + 1))}
    >
      {index > 0 ? <> {renderMark("·")} </> : null}
      {run === SAID_GO ? run : renderMiniCards(run)}
      {index === ended - 1 ? (
        // Heard in place of the dimming.
        <span className={trainerClasses.visuallyHidden}> count ended</span>
      ) : null}
    </span>
  ));

const renderCostlyPlay = (play: CostlyPlay, sortOrder: SortOrder) => {
  const { count, earlier, laid, played, ...position } = positionOf(play);
  const held = inOrder(position.held, sortOrder);
  return (
    <li
      className={classes.costly}
      key={`${play.handId} ${play.played}`}
    >
      <strong>
        {renderLoss(play.cost)} lost {renderMark("·")} {play.seat}
      </strong>
      <div>
        {renderRuns([...earlier, ...laid], earlier.length)}{" "}
        {earlier.length + laid.length === 0 ? "Nothing played " : null}
        <span className={classes.pair}>
          {renderMark("→")} count {count}
        </span>
      </div>
      <div>
        <span className={classes.together}>
          {count === 0 ? "You led" : "You played"} {renderMiniCards([played])}{" "}
          from {renderMiniCards(held)}
        </span>{" "}
        <span className={classes.pair}>
          {renderMark("→")} best{" "}
          {renderBest(
            held.filter(({ rankLabel }) => play.best.includes(rankLabel)),
          )}
        </span>
      </div>
      {play.policy === policyFilesId ? null : (
        <p>Measured against another version of the bot.</p>
      )}
    </li>
  );
};

interface Recorded {
  readonly isUnsaved: boolean;
  readonly plays: readonly CostlyPlay[] | null;
}

const renderList = ({ isUnsaved, plays }: Recorded, sortOrder: SortOrder) => {
  if (plays === null) {
    return <p>Your recorded plays cannot be read in this browser.</p>;
  }
  const notice = isUnsaved ? (
    <p>Your latest pegging losses could not be saved in this browser.</p>
  ) : null;
  if (plays.length === 0) {
    return (
      notice ?? (
        <p>
          None yet. When you finish a hand, each pegging play that cost you
          points is added here.
        </p>
      )
    );
  }
  return (
    <>
      {notice}
      <p>
        {plays.length > MAX_SHOWN
          ? `The ${MAX_SHOWN} costliest of ${plays.length} recorded plays. `
          : null}
        Costs are in points, on average against this bot, not a perfect player.
      </p>
      <ol className={classes.parts}>
        {costliest(plays).map((play) => renderCostlyPlay(play, sortOrder))}
      </ol>
    </>
  );
};

export function CostliestPlays({ sortOrder }: CostliestPlaysProps) {
  const [recorded, setRecorded] = useState<Recorded>({
    isUnsaved: false,
    plays: [],
  });
  // Read at each opening, so a hand reviewed since the last one is included.
  const handleToggle = useCallback(
    ({ currentTarget }: SyntheticEvent<HTMLDetailsElement>) => {
      if (currentTarget.open) {
        setRecorded({
          isUnsaved: areCostlyPlaysUnsaved(),
          plays: readCostlyPlays(),
        });
      }
    },
    [],
  );
  // It has no name, as sharing the score rows' own would close the review around it.
  return (
    <details
      className={`${classes.breakdown} ${classes.review}`}
      onToggle={handleToggle}
    >
      <summary>Your costliest pegging plays</summary>
      <div className={classes.parts}>{renderList(recorded, sortOrder)}</div>
    </details>
  );
}
