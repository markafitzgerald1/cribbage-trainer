import * as classes from "./PlayBotHand.module.css";
import {
  type CostlyPlay,
  areCostlyPlaysUnsaved,
  readCostlyPlays,
} from "../ui/costlyPlays";
import { inOrder, renderMiniCards } from "./playBotHandCounting";
import { renderChoice, renderTable } from "./playPosition";
import type { SortOrder } from "../ui/SortOrder";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { positionOf } from "../ui/costlyPlayPosition";
import { renderLoss } from "./recentLosses";
import { useCostliestList } from "./useCostliestList";

interface CostliestPlaysProps {
  readonly sortOrder: SortOrder;
}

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

export function CostliestPlays({ sortOrder }: CostliestPlaysProps) {
  return useCostliestList<CostlyPlay>({
    empty:
      "None yet. When you finish a hand, each pegging play that cost you points is added here.",
    isRefused: areCostlyPlaysUnsaved,
    note: (shown) =>
      shown.some(({ policy }) => policy !== policyFilesId)
        ? " Some were measured against another version of the bot."
        : null,
    noun: "plays",
    read: readCostlyPlays,
    renderItem: (play) => renderCostlyPlay(play, sortOrder),
    scale:
      "Costs are in points, on average against this bot, not a perfect player.",
    title: "Your costliest pegging plays",
    unsaved: "Your latest pegging losses could not be saved in this browser.",
  });
}
