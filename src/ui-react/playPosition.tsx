import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import {
  type Card,
  isSamePhysicalCard,
  serializeCard,
  serializeHand,
} from "../game/Card";
import { Fragment, type ReactNode } from "react";
import { SAID_GO, type TableRun } from "../ui/costlyPlayPosition";
import { renderMiniCards } from "./playBotHandCounting";

// Seen only, as a screen reader would name the mark.
const renderMark = (mark: string) => <span aria-hidden="true">{mark}</span>;

// Unique in its list, as it spells out everything up to the run.
const runKey = (runs: readonly TableRun[]) =>
  runs.map((run) => (run === SAID_GO ? run : serializeHand(run))).join(" ");

// The player's cards sit low and the bot's high, as they do during play.
const renderSeated = (run: readonly Card[], kept: readonly Card[]) =>
  run.map((card, index) => {
    const isMine = kept.some((mine) => isSamePhysicalCard(mine, card));
    return (
      <Fragment key={serializeCard(card)}>
        {index > 0 ? " " : null}
        <span className={isMine ? classes.laidByYou : classes.laidByBot}>
          <span className={trainerClasses.visuallyHidden}>
            {isMine ? "you " : "bot "}
          </span>
          {renderMiniCards([card])}
        </span>
      </Fragment>
    );
  });

// The first runs, from counts that have ended, are dimmed.
const renderRuns = (
  runs: readonly TableRun[],
  { ended, kept }: { readonly ended: number; readonly kept: readonly Card[] },
) =>
  runs.map((run, index) => (
    <span
      className={index < ended ? classes.earlier : ""}
      key={runKey(runs.slice(0, index + 1))}
    >
      {index > 0 ? <> {renderMark("·")} </> : null}
      {run === SAID_GO ? run : renderSeated(run, kept)}
      {index === ended - 1 ? (
        // Heard in place of the dimming.
        <span className={trainerClasses.visuallyHidden}> count ended</span>
      ) : null}
    </span>
  ));

export const renderTable = ({
  count,
  earlier,
  kept,
  laid,
}: {
  readonly count: number;
  readonly earlier: readonly TableRun[];
  readonly kept: readonly Card[];
  readonly laid: readonly TableRun[];
}) => (
  <span className={classes.line}>
    {renderRuns([...earlier, ...laid], { ended: earlier.length, kept })}{" "}
    {earlier.length + laid.length === 0 ? "Nothing played " : null}
    <span className={classes.pair}>
      {renderMark("→")} count {count}
    </span>
  </span>
);

const renderBest = (cards: readonly Card[]) =>
  cards.flatMap((card, index) => [
    index > 0 ? " or " : "",
    renderMiniCards([card]),
  ]);

export const renderBestPlay = (best: readonly Card[]) => (
  <span className={classes.together}>
    {renderMark("→")} best {renderBest(best)}
  </span>
);

export const renderChoice = ({
  best,
  count,
  held,
  played,
}: {
  // Empty when the play cost nothing, or has no cost.
  readonly best: readonly Card[];
  readonly count: number;
  readonly held: ReactNode;
  readonly played: Card;
}) => (
  <span className={classes.line}>
    <span className={classes.together}>
      {count === 0 ? "You led" : "You played"} {renderMiniCards([played])} from
      {held}
    </span>
    {best.length === 0 ? null : <> {renderBestPlay(best)}</>}
  </span>
);
