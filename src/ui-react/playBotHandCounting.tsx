import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { type Card, serializeCard } from "../game/Card";
import { DEALER, PONE } from "../game/pegging";
import { seatName, seatValue } from "./playBotHandHistory";
import type { BotHandResult } from "../game/botHand";
import { PossibleHandCard } from "./PossibleHandCard";

export const renderMiniCards = (cards: readonly Card[]) =>
  cards.map((card, index) => (
    <span
      className={classes.mini}
      key={serializeCard(card)}
    >
      {index > 0 ? " " : null}
      <PossibleHandCard
        rank={card.rank}
        suit={card.suit}
      />
    </span>
  ));

export function renderCounting(hand: BotHandResult) {
  return (
    <section
      aria-label="Hand complete"
      className={classes.panel}
    >
      <div className={classes.finalRow}>
        <h3>Hand complete</h3>
        <p className={classes.finalScore}>
          <span className={trainerClasses.visuallyHidden}>Hand score: </span>
          <strong className={classes.mine}>
            You {seatValue(hand.totals, hand.playerSeat)}
          </strong>{" "}
          <strong>
            Bot{" "}
            {seatValue(hand.totals, hand.playerSeat === PONE ? DEALER : PONE)}
          </strong>
        </p>
      </div>
      <ul className={`${classes.list} ${classes.counting}`}>
        {([PONE, DEALER] as const).map((seat) => (
          <li
            className={`${classes.item}${seat === hand.playerSeat ? ` ${classes.mine}` : ""}`}
            key={seat}
          >
            {seatName(seat, hand.playerSeat)} (
            {seat === PONE ? "pone" : "dealer"}):{" "}
            {renderMiniCards(seatValue(hand.keeps, seat))} for{" "}
            {seatValue(hand.handScores, seat).total}. Pegging{" "}
            {seatValue(hand.pegging.points, seat)}.
          </li>
        ))}
        <li className={classes.item}>
          Dealer crib: {renderMiniCards(hand.crib)} for {hand.cribScore.total}.
        </li>
        <li className={classes.item}>Dealer heels: {hand.heels}.</li>
      </ul>
    </section>
  );
}
