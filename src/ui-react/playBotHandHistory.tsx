import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import type { BotHandResult, PlayingBotHand } from "../game/botHand";
import { type Card, Suit, serializeCard } from "../game/Card";
import { DEALER, PONE, type PeggingStep, type Seat } from "../game/pegging";
import { describeScore, scoreEvents } from "../game/pegScoreMarks";
import { CardLabel } from "./CardLabel";
import { PossibleHandCard } from "./PossibleHandCard";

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
export function seatValue<T>(values: readonly [T, T], seat: Seat): T {
  return seat === PONE ? values[0] : values[1];
}

export interface PickedScore {
  readonly play: number;
  readonly total: number;
}

const scoresOf = ({ pegging, plays }: PlayingBotHand | BotHandResult) =>
  scoreEvents(
    pegging.steps,
    plays.map(({ card }) => card.rank),
  );

const describeLatestScore = (hand: BotHandResult): string => {
  const events = scoresOf(hand);
  return events
    .slice(events.length - 1)
    .map((event) => describeScore(event, seatName(event.seat, hand.playerSeat)))
    .join("");
};

const peggingPointsFor = (
  { pegging, playerSeat }: PlayingBotHand | BotHandResult,
  other: boolean,
) => pegging.points[(playerSeat === PONE) === other ? DEALER : PONE];

// One live region lasts from the first lead to the result, so the last score is heard.
export function announceHand(
  screen: { readonly kind: string; readonly busy?: boolean },
  hand: PlayingBotHand | BotHandResult,
): string {
  if (hand.kind === "complete") {
    const mine = seatValue(hand.totals, hand.playerSeat);
    const theirs = seatValue(
      hand.totals,
      hand.playerSeat === PONE ? DEALER : PONE,
    );
    return `Hand complete. ${describeLatestScore(hand)}. Totals: you ${mine}, bot ${theirs}.`;
  }
  if (screen.kind !== "pegging") {
    return "";
  }
  const activity = screen.busy ? "Resolving pegging" : "Your play";
  return `${activity}. Count ${hand.pegging.count}. Pegging: you ${peggingPointsFor(hand, false)}, bot ${peggingPointsFor(hand, true)}.`;
}

const renderStarterRow = ({
  heels,
  playerSeat,
  starter,
}: PlayingBotHand | BotHandResult) => (
  <div className={classes.starterRow}>
    <span className={classes.seatLabel}>Starter</span>
    <div className={classes.starterSpot}>
      <span className={`${classes.mini} ${classes.starter}`}>
        <PossibleHandCard
          rank={starter.rank}
          suit={starter.suit}
        />
      </span>
      {heels === 0 ? null : (
        <span>
          {seatName(DEALER, playerSeat)} heels for {heels}
        </span>
      )}
    </div>
  </div>
);

export function renderHistory(
  hand: PlayingBotHand | BotHandResult,
  picked: PickedScore | null,
  onPick: (next: PickedScore | null) => void,
) {
  const { pegging, plays, playerSeat } = hand;
  let played = 0;
  const events = scoresOf(hand);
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
        {renderStarterRow(hand)}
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
