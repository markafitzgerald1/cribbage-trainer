import * as classes from "./PlayBotHand.module.css";
import { type Card, parseHand, serializeCard } from "../game/Card";
import { type CostlyPlay, readCostlyPlays } from "../ui/costlyPlays";
import { type SyntheticEvent, useCallback, useState } from "react";
import { inOrder, renderMiniCards } from "./playBotHandCounting";
import type { SortOrder } from "../ui/SortOrder";
import { policyFilesId } from "../game/pegPolicyShardLoader";
import { positionOf } from "../ui/costlyPlayPosition";
import { renderLoss } from "./recentLosses";

const MAX_SHOWN = 20;
const alternatives = new Intl.ListFormat("en", { type: "disjunction" });

interface CostliestPlaysProps {
  readonly sortOrder: SortOrder;
}

// Among equal costs the newest comes first, as its hand is the freshest.
const costliest = (plays: readonly CostlyPlay[]) =>
  [...plays]
    .reverse()
    .sort((first, second) => second.cost - first.cost)
    .slice(0, MAX_SHOWN);

// Joins the cards as a sentence would, such as "6♠ or 6♣".
const renderAlternatives = (cards: readonly Card[]) =>
  alternatives
    .formatToParts(cards.map(serializeCard))
    .map(({ type, value }) =>
      type === "element" ? renderMiniCards(parseHand(value)) : value,
    );

const renderCostlyPlay = (play: CostlyPlay, sortOrder: SortOrder) => {
  const { count, earlier, laid, played, ...position } = positionOf(play);
  const held = inOrder(position.held, sortOrder);
  return (
    <li key={`${play.handId} ${play.played}`}>
      <strong>Cost {renderLoss(play.cost)}</strong>
      <div>
        <span className={classes.together}>
          As {play.seat}, holding {renderMiniCards(held)}
        </span>
      </div>
      {earlier.length === 0 ? null : (
        <div>Earlier plays: {renderMiniCards(earlier)}</div>
      )}
      <div>
        {laid.length === 0 ? null : (
          <>
            At {renderMiniCards(laid)}{" "}
            <span className={classes.pair}>(count {count}),</span>{" "}
          </>
        )}
        <span className={classes.pair}>
          {laid.length === 0 ? "You led" : "you played"}{" "}
          {renderMiniCards([played])}
        </span>
      </div>
      <div>
        Best:{" "}
        {renderAlternatives(
          held.filter(({ rankLabel }) => play.best.includes(rankLabel)),
        )}
      </div>
      {play.policy === policyFilesId ? null : (
        <p>Measured against another version of the bot.</p>
      )}
    </li>
  );
};

const renderList = (
  plays: readonly CostlyPlay[] | null,
  sortOrder: SortOrder,
) => {
  if (plays === null) {
    return <p>Your recorded plays cannot be read in this browser.</p>;
  }
  if (plays.length === 0) {
    return (
      <p>
        None yet. When you finish a hand, each pegging play that cost you points
        is added here.
      </p>
    );
  }
  return (
    <>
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
  const [plays, setPlays] = useState<readonly CostlyPlay[] | null>([]);
  // Read at each opening, so a hand reviewed since the last one is included.
  const handleToggle = useCallback(
    ({ currentTarget }: SyntheticEvent<HTMLDetailsElement>) => {
      if (currentTarget.open) {
        setPlays(readCostlyPlays());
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
      <div className={classes.parts}>{renderList(plays, sortOrder)}</div>
    </details>
  );
}
