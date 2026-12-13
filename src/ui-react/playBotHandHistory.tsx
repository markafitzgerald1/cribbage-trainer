import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import type { BotHandResult, PlayingBotHand } from "../game/botHand";
import type { PeggingStep, Seat } from "../game/pegging";
import { CardLabel } from "./CardLabel";
import { serializeCard } from "../game/Card";

export const seatName = (seat: Seat, player: Seat): string =>
  seat === player ? "You" : "Bot";

export function renderHistory(hand: PlayingBotHand | BotHandResult) {
  const { pegging, plays, playerSeat } = hand;
  const played = plays.values();
  const scores = pegging.steps.flatMap((step, index) =>
    step.score === null ? [] : [{ ...step.score, key: index }],
  );
  const mineClass = (seat: Seat) =>
    seat === playerSeat ? ` ${classes.mine}` : "";

  const renderStep = (step: PeggingStep, index: number) => {
    if (step.kind === "reset") {
      return (
        <li
          className={classes.resetItem}
          key={`reset-${index}`}
        >
          <span className={trainerClasses.visuallyHidden}>Reset</span>
        </li>
      );
    }
    const isPlay = step.kind === "play";
    const card = isPlay
      ? (played.next().value as (typeof plays)[number]).card
      : null;
    const seat = step.seat as Seat;
    const row = seat === playerSeat ? classes.youRow : classes.botRow;
    return (
      <li
        className={`${isPlay ? classes.cardItem : classes.goItem} ${row}`}
        key={card === null ? `go-${index}` : serializeCard(card)}
      >
        <span className={trainerClasses.visuallyHidden}>
          {seatName(seat, playerSeat)} {isPlay ? "played" : "said"}{" "}
        </span>
        {card === null ? (
          <span className={`${classes.goBadge}${mineClass(seat)}`}>go</span>
        ) : (
          <span className={classes.playedCard}>
            <CardLabel
              cornerIndex
              rank={card.rank}
              suit={card.suit}
            />
          </span>
        )}
      </li>
    );
  };

  return (
    <>
      <div className={classes.playTable}>
        <div
          aria-hidden="true"
          className={classes.seatLabels}
        >
          <span className={classes.seatLabel}>Bot</span>
          <span className={`${classes.seatLabel} ${classes.mine}`}>You</span>
        </div>
        <ol
          aria-label="Pegging history"
          className={classes.timeline}
        >
          {pegging.steps.map(renderStep)}
        </ol>
      </div>
      {scores.length > 0 && (
        <ul
          aria-label="Pegging scores"
          className={classes.list}
        >
          {scores.map(({ key, points, reasons, seat }) => (
            <li
              className={`${classes.item}${mineClass(seat)}`}
              key={key}
            >
              {`${seatName(seat, playerSeat)} +${points}, ${reasons.join(" + ")}`}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
