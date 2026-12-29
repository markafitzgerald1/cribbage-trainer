import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { type Card, serializeHand } from "../game/Card";
import { SAID_GO, type TableRun } from "../ui/costlyPlayPosition";
import type { ReactNode } from "react";
import { renderMiniCards } from "./playBotHandCounting";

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

export const renderTable = ({
  count,
  earlier,
  laid,
}: {
  readonly count: number;
  readonly earlier: readonly TableRun[];
  readonly laid: readonly TableRun[];
}) => (
  <span className={classes.line}>
    {renderRuns([...earlier, ...laid], earlier.length)}{" "}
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
