import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import type { BotHandResult, PlayingBotHand } from "../game/botHand";
import { type Card, Suit, serializeCard } from "../game/Card";
import { DEALER, PONE, type PeggingStep, type Seat } from "../game/pegging";
import { describeScore, statesCount, tallyPlays } from "../game/pegScoreMarks";
import { CardBack } from "./CardBack";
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

export function seatValue<T>(values: readonly [T, T], seat: Seat): T {
  return seat === PONE ? values[0] : values[1];
}

// A tapped card holds the score line until the next play, go or reset.
export interface PickedCard {
  readonly play: number;
  readonly steps: number;
}

const talliesOf = ({ pegging, plays }: PlayingBotHand | BotHandResult) =>
  tallyPlays(
    pegging.steps,
    plays.map(({ card }) => card.rank),
  );

const describeLatestScore = (hand: BotHandResult): string => {
  const { events } = talliesOf(hand);
  return events
    .slice(events.length - 1)
    .map((event) => describeScore(event, seatName(event.seat, hand.playerSeat)))
    .join("");
};

const peggingPointsFor = (
  { pegging, playerSeat }: PlayingBotHand | BotHandResult,
  other: boolean,
) => pegging.points[(playerSeat === PONE) === other ? DEALER : PONE];

// The history also shows these, but nothing reads it out as it grows.
const describeLatestTurns = ({
  pegging,
  plays,
  playerSeat,
}: PlayingBotHand | BotHandResult) => {
  let played = 0;
  let own = "";
  let after: string[] = [];
  for (const { kind, seat } of pegging.steps) {
    if (kind === "play") {
      const { card } = plays.at(played) as (typeof plays)[number];
      played += 1;
      if (seat === playerSeat) {
        // Everything before the player's own card has been said already.
        own = ` You played ${cardName(card)}.`;
        after = [];
      } else {
        after.push(` Bot played ${cardName(card)}.`);
      }
    } else if (kind === "go") {
      after.push(` ${seatName(seat as Seat, playerSeat)} said go.`);
    }
  }
  return { followed: after.length > 0, turns: `${own}${after.join("")}` };
};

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
    const { turns } = describeLatestTurns(hand);
    const ending = `${turns} ${describeLatestScore(hand)}.`;
    return `${ending.trimStart()} Hand complete. Totals: you ${mine}, bot ${theirs}.`;
  }
  const { followed, turns } = describeLatestTurns(hand);
  const summary = `Count ${hand.pegging.count}. Pegging: you ${peggingPointsFor(hand, false)}, bot ${peggingPointsFor(hand, true)}.`;
  // What happened is said before the state it led to.
  const announce = (state: string) => `${turns} ${state}`.trimStart();
  // Keep completed turns unchanged while the same lookup is retried.
  if (screen.kind !== "pegging" || (screen.busy && followed)) {
    return announce(summary);
  }
  return announce(
    `${screen.busy ? "Resolving pegging" : "Your play"}. ${summary}`,
  );
}

const renderStarterRow = ({
  heels,
  playerSeat,
  starter,
}: PlayingBotHand | BotHandResult) => (
  <div className={classes.starterRow}>
    <div className={classes.starterSpot}>
      <span className={classes.starterLabel}>Starter (cut)</span>
      <span className={classes.deck}>
        <CardBack />
      </span>
      <span className={`${classes.mini} ${classes.starter}`}>
        <PossibleHandCard
          rank={starter.rank}
          suit={starter.suit}
        />
      </span>
    </div>
    {heels === 0 ? null : (
      <span className={classes.heels}>
        {seatName(DEALER, playerSeat)} heels for {heels}
      </span>
    )}
  </div>
);

export function renderHistory(
  hand: PlayingBotHand | BotHandResult,
  picked: PickedCard | null,
  onPick: (next: PickedCard | null) => void,
) {
  const { pegging, plays, playerSeat } = hand;
  let played = 0;
  const { counts, events } = talliesOf(hand);
  const pickedPlay =
    picked?.steps === pegging.steps.length ? picked.play : null;
  const describe = (scores: typeof events) =>
    scores
      .map((event) => describeScore(event, seatName(event.seat, playerSeat)))
      .join("; ");
  const mineClass = (seat: Seat) =>
    seat === playerSeat ? ` ${classes.mine}` : "";

  const scoresOf = (play: number) =>
    events.filter((event) => event.play === play);
  const describePlay = (play: number) => {
    const scores = scoresOf(play);
    // Said once, as saying it twice wraps the line on a phone and moves the hand.
    return [
      ...(scores.some(statesCount) ? [] : [`Count ${counts.at(play)}`]),
      ...(scores.length === 0 ? [] : [describe(scores)]),
    ].join("; ");
  };
  const latestPlay = plays.length - 1;
  const latestScore = events.at(events.length - 1);
  // A go point comes after the card's own score, so only the newer one shows.
  const describeLatest = () =>
    latestScore?.play === latestPlay
      ? describe([latestScore])
      : describePlay(latestPlay);
  const shown = plays.at(pickedPlay ?? latestPlay);
  const lineText =
    pickedPlay === null ? describeLatest() : describePlay(pickedPlay);

  const handlePick = (next: PickedCard | null) => () => onPick(next);

  const renderCard = (card: Card, play: number) => {
    const points = scoresOf(play).reduce(
      (total, event) => total + event.points,
      0,
    );
    const pressed = pickedPlay === play;
    return (
      <button
        aria-label={`${cardName(card)}: ${describePlay(play)}`}
        aria-pressed={pressed}
        className={`${classes.playedCard} ${classes.cardButton}`}
        onClick={handlePick(
          pressed ? null : { play, steps: pegging.steps.length },
        )}
        type="button"
      >
        <CardLabel
          cornerIndex
          rank={card.rank}
          suit={card.suit}
        />
        {points === 0 ? null : (
          <span
            aria-hidden="true"
            className={classes.scoreBadge}
          >
            +{points}
          </span>
        )}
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
      {/* Shown as Count 0 before any play too, so a lead due never reads as empty or shifts on play. */}
      <p
        className={`${classes.item} ${classes.scoreLine}${shown ? mineClass(shown.seat) : ""}`}
      >
        {shown ? lineText : "Count 0"}
      </p>
    </>
  );
}
