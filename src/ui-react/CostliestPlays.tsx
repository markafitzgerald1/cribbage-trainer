import * as classes from "./PlayBotHand.module.css";
import {
  type CostlyPlay,
  areCostlyPlaysUnsaved,
  readCostlyPlays,
} from "../ui/costlyPlays";
import { type SyntheticEvent, useCallback, useState } from "react";
import { inOrder, renderMiniCards } from "./playBotHandCounting";
import { renderChoice, renderTable } from "./playPosition";
import type { SortOrder } from "../ui/SortOrder";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { positionOf } from "../ui/costlyPlayPosition";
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

const renderCostlyPlay = (play: CostlyPlay, sortOrder: SortOrder) => {
  const { count, earlier, laid, played, ...position } = positionOf(play);
  const held = inOrder(position.held, sortOrder);
  return (
    <li
      className={classes.costly}
      key={`${play.handId} ${play.played}`}
    >
      <details>
        <summary>
          <strong>
            {renderLoss(play.cost)} lost <span aria-hidden="true">·</span>{" "}
            {play.seat} <span aria-hidden="true">·</span> you{" "}
            {count === 0 ? "led" : "played"}
          </strong>{" "}
          {renderMiniCards([played])}
        </summary>
        <div className={classes.parts}>
          {renderTable({ count, earlier, laid })}
          {renderChoice({
            best: held.filter(({ rankLabel }) => play.best.includes(rankLabel)),
            count,
            held: <> {renderMiniCards(held)}</>,
            played,
          })}
          {play.policy === policyFilesId ? null : (
            <p>Measured against another version of the bot.</p>
          )}
        </div>
      </details>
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
  const shown = costliest(plays);
  return (
    <>
      {notice}
      <p>
        {plays.length > MAX_SHOWN
          ? `The ${MAX_SHOWN} costliest of ${plays.length} recorded plays. `
          : null}
        Costs are in points, on average against this bot, not a perfect player.
        {shown.some(({ policy }) => policy !== policyFilesId)
          ? " Some were measured against another version of the bot."
          : null}
      </p>
      <ol className={classes.parts}>
        {shown.map((play) => renderCostlyPlay(play, sortOrder))}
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
    ({ currentTarget, target }: SyntheticEvent<HTMLDetailsElement>) => {
      // Opening a mistake inside bubbles here, and must not reorder the list.
      if (target === currentTarget && currentTarget.open) {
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
