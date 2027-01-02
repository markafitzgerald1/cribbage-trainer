import * as classes from "./PlayBotHand.module.css";
import * as trainerClasses from "./Trainer.module.css";
import { type Card, serializeCard } from "../game/Card";
import { DEALER, PONE, type Seat } from "../game/pegging";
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

interface PlayerScore {
  readonly crib: number | null;
  readonly hand: number;
  readonly heels: number;
  readonly isMine: boolean;
  readonly name: string;
  readonly pegging: number;
  readonly role: "dealer" | "pone";
  readonly total: number;
}

const playerScore = (hand: BotHandResult, seat: Seat): PlayerScore => ({
  crib: seat === DEALER ? hand.cribScore.total : null,
  hand: seatValue(hand.handScores, seat).total,
  heels: seat === DEALER ? hand.heels : 0,
  isMine: seat === hand.playerSeat,
  name: seatName(seat, hand.playerSeat),
  pegging: seatValue(hand.pegging.points, seat),
  role: seat === DEALER ? "dealer" : "pone",
  total: seatValue(hand.totals, seat),
});

// In the order scored, and heels come before the first card is played.
const scorePartsOf = ({ crib, hand, heels, pegging }: PlayerScore) => [
  ...(heels === 0 ? [] : ([["Heels", heels]] as const)),
  ["Pegging", pegging] as const,
  ["Hand", hand] as const,
  ...(crib === null ? [] : ([["Crib", crib]] as const)),
];

const hiddenText = (text: string) => (
  <span className={trainerClasses.visuallyHidden}>{text}</span>
);

const renderScoreBox = (
  {
    baseClass,
    isMine,
    key,
  }: {
    readonly baseClass: string;
    readonly isMine: boolean;
    readonly key: string;
  },
  content: ReactNode,
) => (
  <div
    className={`${baseClass}${isMine ? ` ${classes.mine}` : ""}`}
    key={key}
  >
    {content}
    {hiddenText(".")}
  </div>
);

const renderTotalCard = ({ isMine, name, role, total }: PlayerScore) =>
  renderScoreBox(
    { baseClass: classes.scoreTotal, isMine, key: `${name}-total` },
    <>
      <span className={classes.scorePlayer}>
        {name} ({role}){hiddenText(": ")}
      </span>
      <strong className={classes.scoreValue}>{total}</strong>
    </>,
  );

const renderPartsCard = (summary: PlayerScore) =>
  renderScoreBox(
    {
      baseClass: classes.scoreParts,
      isMine: summary.isMine,
      key: `${summary.name}-parts`,
    },
    <>
      {hiddenText(`${summary.isMine ? "Your" : "Bot"} points: `)}
      {scorePartsOf(summary).map(([label, points], index) => (
        <span
          className={classes.scorePart}
          key={label}
        >
          {index === 0 ? null : hiddenText(", ")}
          {label} <strong>{points}</strong>
        </span>
      ))}
    </>,
  );

const renderScoreGrid = (hand: BotHandResult) => {
  const botSeat = hand.playerSeat === PONE ? DEALER : PONE;
  const players = [
    playerScore(hand, hand.playerSeat),
    playerScore(hand, botSeat),
  ];
  // Totals come before breakdowns in DOM order so screen readers announce both totals first.
  return (
    <div className={classes.scoreGrid}>
      {players.map(renderTotalCard)}
      {players.map(renderPartsCard)}
    </div>
  );
};

const renderCardsBreakdown = (
  label: ReactNode,
  counted: readonly Card[],
  {
    crib,
    extraClass,
    sortOrder,
    starter,
  }: {
    readonly crib: boolean;
    readonly extraClass: string | null;
    readonly sortOrder: SortOrder;
    readonly starter: Card;
  },
) =>
  renderBreakdown(
    <>
      {label}
      {renderCounted(counted, { sortOrder, starter })}
    </>,
    renderParts(counted, starter, { crib, sortOrder }),
    extraClass,
  );

// Listed after the totals in the order the cards are scored: hands, then crib.
export function renderCounting(
  hand: BotHandResult,
  sortOrder: SortOrder,
  review: ReactNode = null,
) {
  return (
    <section
      aria-label="Hand complete"
      className={classes.panel}
    >
      {/* The totals show the hand is over, and a phone has no room for both. */}
      <h3 className={trainerClasses.visuallyHidden}>Hand complete</h3>
      {renderScoreGrid(hand)}
      <ul className={`${classes.list} ${classes.counting}`}>
        {([PONE, DEALER] as const).map((seat) => (
          <li key={seat}>
            {renderCardsBreakdown(
              <>
                {seatName(seat, hand.playerSeat)} (
                {seat === PONE ? "pone" : "dealer"}):
              </>,
              seatValue(hand.keeps, seat),
              {
                crib: false,
                extraClass: seat === hand.playerSeat ? classes.mine : null,
                sortOrder,
                starter: hand.starter,
              },
            )}
          </li>
        ))}
        <li>
          {renderCardsBreakdown("Dealer crib:", hand.crib, {
            crib: true,
            extraClass: null,
            sortOrder,
            starter: hand.starter,
          })}
        </li>
      </ul>
      {review}
    </section>
  );
}
