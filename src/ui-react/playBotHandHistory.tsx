import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import type { BotHandResult, PlayingBotHand } from "../game/botHand";
import { type Card, Suit, serializeCard } from "../game/Card";
import type { PeggingStep, Seat } from "../game/pegging";
import { describeScore, scoreEvents } from "../game/pegScoreMarks";
import { CardLabel } from "./CardLabel";

export const seatName = (seat: Seat, player: Seat): string =>
  seat === player ? "You" : "Bot";

const suitNames: Record<Suit, string> = {
  [Suit.CLUBS]: "clubs",
  [Suit.DIAMONDS]: "diamonds",
  [Suit.HEARTS]: "hearts",
  [Suit.SPADES]: "spades",
};
export const cardName = (card: Card) =>
  `${card.rankLabel} of ${suitNames[card.suit]}`;

// A tapped card stays on the score line only until the next score.
export interface PickedScore {
  readonly play: number;
  readonly total: number;
}

export function renderHistory(
  hand: PlayingBotHand | BotHandResult,
  picked: PickedScore | null,
  onPick: (next: PickedScore | null) => void,
) {
  const { pegging, plays, playerSeat } = hand;
  let played = 0;
  const events = scoreEvents(
    pegging.steps,
    plays.map(({ card }) => card.rank),
  );
  const pickedPlay = picked?.total === events.length ? picked.play : null;
  const shown =
    pickedPlay === null
      ? events.slice(events.length - 1)
      : events.filter(({ play }) => play === pickedPlay);
  const [firstShown] = shown;
  const describe = (scores: typeof events) =>
    scores
      .map((event) => describeScore(event, seatName(event.seat, playerSeat)))
      .join("; ");
  const mineClass = (seat: Seat) =>
    seat === playerSeat ? ` ${classes.mine}` : "";

  const handlePick = (next: PickedScore | null) => () => onPick(next);

  const renderCard = (card: Card, play: number) => {
    const scores = events.filter((event) => event.play === play);
    const face = (
      <CardLabel
        cornerIndex
        rank={card.rank}
        suit={card.suit}
      />
    );
    if (scores.length === 0) {
      return <span className={classes.playedCard}>{face}</span>;
    }
    const points = scores.reduce((total, event) => total + event.points, 0);
    const pressed = pickedPlay === play;
    return (
      <button
        aria-label={`${cardName(card)}: ${describe(scores)}`}
        aria-pressed={pressed}
        className={`${classes.playedCard} ${classes.scoredCard}`}
        onClick={handlePick(pressed ? null : { play, total: events.length })}
        type="button"
      >
        {face}
        <span
          aria-hidden="true"
          className={classes.scoreBadge}
        >
          +{points}
        </span>
      </button>
    );
  };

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
    const play = played;
    const card = isPlay
      ? (plays.at(play) as (typeof plays)[number]).card
      : null;
    played += isPlay ? 1 : 0;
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
          renderCard(card, play)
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
      {firstShown ? (
        <p
          className={`${classes.item} ${classes.scoreLine}${mineClass(firstShown.seat)}`}
        >
          {describe(shown)}
        </p>
      ) : null}
    </>
  );
}
