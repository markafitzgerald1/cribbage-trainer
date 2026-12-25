import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { type Card, serializeCard } from "../game/Card";
import { DEALER, PONE } from "../game/pegging";
import type { ReactNode, ToggleEventHandler } from "react";
import { type ScorePart, scoreParts } from "../game/handPoints";
import { seatName, seatValue } from "./playBotHandHistory";
import type { BotHandResult } from "../game/botHand";
import { PossibleHandCard } from "./PossibleHandCard";
import type { SortOrder } from "../ui/SortOrder";
import { sortCards } from "../ui/sortCards";

// A starter enters without its suit, so it stays after the hand's same rank.
export const inOrder = (
  cards: readonly Card[],
  sortOrder: SortOrder,
  starter: Card | null = null,
) =>
  sortCards(
    cards.map((card, dealOrder) => ({
      card,
      dealOrder,
      rank: card.rank,
      ...(card !== starter && { suit: card.suit }),
    })),
    sortOrder,
  ).map(({ card }) => card);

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

// Text zoom must not part a word from its number.
const renderPair = (text: string) => (
  <span className={classes.pair}>{text}</span>
);

// The count leads, as that is what a player looks at before choosing a card.
export const renderCountBefore = (count: number, laid: readonly Card[]) => (
  <>
    {renderPair(`At count ${count},`)} after {renderMiniCards(laid)},
  </>
);

const PART_LABELS = new Map<ScorePart["type"], string>([
  ["fifteen", "Fifteen"],
  ["flush", "Flush"],
  ["nobs", "Nobs"],
  ["pair", "Pair"],
  ["run", "Run"],
]);

// A run says how long it is, as the pegging scores do.
const partName = ({ cards, points, type }: ScorePart) =>
  `${PART_LABELS.get(type)}${type === "run" ? ` of ${cards.length}` : ""} for ${points}`;

// The mark is seen as a style on the card and heard as words after it.
export const renderMarkedCard = (
  card: Card,
  mark: { readonly className: string; readonly spoken: string } | null,
) =>
  mark === null ? (
    <span key={serializeCard(card)}> {renderMiniCards([card])}</span>
  ) : (
    <span key={serializeCard(card)}>
      {" "}
      <span className={mark.className}>{renderMiniCards([card])}</span>
      <span className={trainerClasses.visuallyHidden}> {mark.spoken}</span>
    </span>
  );

const renderPartCard = (card: Card, starter: Card) =>
  renderMarkedCard(
    card,
    serializeCard(card) === serializeCard(starter)
      ? { className: classes.starter, spoken: "starter" }
      : null,
  );

// Counted as five cards, so the starter takes its sorted place among them.
const renderCounted = (
  cards: readonly Card[],
  { sortOrder, starter }: { sortOrder: SortOrder; starter: Card },
) =>
  inOrder([...cards, starter], sortOrder, starter).map((card) =>
    renderPartCard(card, starter),
  );

const renderStarterKey = (parts: readonly ScorePart[], starter: Card) =>
  parts.some((part) => part.cards.includes(starter)) ? (
    <p className={classes.starterKey}>
      <span
        aria-hidden="true"
        className={classes.swatch}
      />{" "}
      Outlined: the starter, for hands and crib.
    </p>
  ) : null;

// Scores made from the same ranks read best side by side.
const groupByRanks = (
  parts: readonly ScorePart[],
  shown: readonly Card[],
): ScorePart[] => {
  const block = ({ type }: ScorePart) =>
    parts.findIndex((other) => other.type === type);
  const places = (positions: readonly number[]) =>
    [...positions].sort().join("");
  // Ranks decide first, then the cards themselves within the same ranks.
  const place = ({ cards }: ScorePart) =>
    `${places(cards.map(({ rank }) => shown.findIndex((card) => card.rank === rank)))} ${places(cards.map((card) => shown.indexOf(card)))}`;
  return [...parts].sort(
    (first, second) =>
      block(first) - block(second) || place(first).localeCompare(place(second)),
  );
};

// The last of the five cards is the cut, which decides flushes and nobs.
const renderParts = (
  counted: readonly Card[],
  starter: Card,
  { crib, sortOrder }: { crib: boolean; sortOrder: SortOrder },
) => {
  const parts = scoreParts([...counted, starter], crib);
  const shown = inOrder([...counted, starter], sortOrder, starter);
  return parts.length === 0 ? (
    <p>No points from these cards.</p>
  ) : (
    <>
      {renderStarterKey(parts, starter)}
      <ul className={classes.parts}>
        {groupByRanks(parts, shown).map((part) => (
          <li key={`${part.type} ${part.cards.map(serializeCard).join(" ")}`}>
            {partName(part)}:
            {shown
              .filter((card) => part.cards.includes(card))
              .map((card) => renderPartCard(card, starter))}
          </li>
        ))}
      </ul>
    </>
  );
};

// Sharing one name closes the open breakdown when another one opens.
export const renderToggledBreakdown = (
  summary: ReactNode,
  parts: ReactNode,
  {
    extraClass,
    onToggle,
  }: {
    readonly extraClass: string | null;
    readonly onToggle?: ToggleEventHandler<HTMLDetailsElement>;
  },
) => (
  <details
    className={[classes.breakdown, extraClass].filter(Boolean).join(" ")}
    name="hand-score"
    onToggle={onToggle}
  >
    <summary>{summary}</summary>
    {parts}
  </details>
);

export const renderBreakdown = (
  summary: ReactNode,
  parts: ReactNode,
  extraClass: string | null,
) => renderToggledBreakdown(summary, parts, { extraClass });

// Listed in the order the points are scored: heels, the play, then the hands.
export function renderCounting(
  hand: BotHandResult,
  sortOrder: SortOrder,
  review: ReactNode = null,
) {
  const botSeat = hand.playerSeat === PONE ? DEALER : PONE;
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
          <strong>Bot {seatValue(hand.totals, botSeat)}</strong>
        </p>
      </div>
      <ul className={`${classes.list} ${classes.counting}`}>
        {hand.heels === 0 ? null : (
          <li className={classes.item}>
            {seatName(DEALER, hand.playerSeat)}{" "}
            {renderPair(`heels for ${hand.heels}.`)}
          </li>
        )}
        <li className={classes.item}>
          Pegging:{" "}
          {renderPair(
            `You ${seatValue(hand.pegging.points, hand.playerSeat)},`,
          )}{" "}
          {renderPair(`Bot ${seatValue(hand.pegging.points, botSeat)}.`)}
        </li>
        {([PONE, DEALER] as const).map((seat) => (
          <li key={seat}>
            {renderBreakdown(
              <>
                {seatName(seat, hand.playerSeat)} (
                {seat === PONE ? "pone" : "dealer"}):
                {renderCounted(seatValue(hand.keeps, seat), {
                  sortOrder,
                  starter: hand.starter,
                })}{" "}
                {renderPair(`for ${seatValue(hand.handScores, seat).total}.`)}
              </>,
              renderParts(seatValue(hand.keeps, seat), hand.starter, {
                crib: false,
                sortOrder,
              }),
              seat === hand.playerSeat ? classes.mine : null,
            )}
          </li>
        ))}
        <li>
          {renderBreakdown(
            <>
              Dealer crib:
              {renderCounted(hand.crib, {
                sortOrder,
                starter: hand.starter,
              })}{" "}
              {renderPair(`for ${hand.cribScore.total}.`)}
            </>,
            renderParts(hand.crib, hand.starter, { crib: true, sortOrder }),
            null,
          )}
        </li>
      </ul>
      {review}
    </section>
  );
}
