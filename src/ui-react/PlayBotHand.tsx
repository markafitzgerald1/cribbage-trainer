import * as classes from "./PlayBotHand.module.css";
import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import {
  type BotHandResult,
  type BotShardLookup,
  type PlayingBotHand,
  advanceBotHand,
  playBotHandCard,
  startBotHand,
} from "../game/botHand";
import { type Card, Suit, serializeCard } from "../game/Card";
import { CribRole, randomCribRole } from "../game/expectedCribPoints";
import {
  DEALER,
  GO,
  PONE,
  RESET,
  type Seat,
  legalRanks,
} from "../game/pegging";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CARDS_PER_DISCARD } from "../game/facts";
import type { PlayEvent } from "../ui/trackEvent";
import { createPolicyShardLoader } from "../game/pegPolicyShardLoader";
import { normalizePlayHandKey } from "../game/expectedPlayPoints";

interface PlayBotHandProps {
  readonly deal?: typeof dealBotHand;
  readonly lookupShard?: BotShardLookup | null;
  readonly onReturn?: (() => void) | null;
  readonly playerSeat?: Seat | null;
  readonly reportEvent?: (...event: PlayEvent) => void;
}

const ignorePlayEvent = () => null;
const seatLabel = (seat: Seat) => (seat === DEALER ? "dealer" : "pone");

type AttemptScreen =
  | { readonly kind: "dealing"; readonly playerSeat: Seat }
  | { readonly kind: "deal-error" }
  | { readonly kind: "discard"; readonly deal: BotHandDeal }
  | {
      readonly kind: "pegging";
      readonly hand: PlayingBotHand;
      readonly busy: boolean;
      readonly lookup: BotShardLookup;
    }
  | { readonly kind: "complete"; readonly hand: BotHandResult }
  | {
      readonly kind: "retry-policy";
      readonly hand: PlayingBotHand;
      readonly lookup: BotShardLookup;
    };

type Screen =
  { readonly kind: "ready" } | (AttemptScreen & { readonly tryId: string });

const suitNames: Record<Suit, string> = {
  [Suit.CLUBS]: "clubs",
  [Suit.DIAMONDS]: "diamonds",
  [Suit.HEARTS]: "hearts",
  [Suit.SPADES]: "spades",
};
const cardName = (card: Card) => `${card.rankLabel} of ${suitNames[card.suit]}`;
const cardFace = (card: Card) => `${card.rankLabel}${card.suit}`;
function seatValue<T>(values: readonly [T, T], seat: Seat): T {
  return seat === PONE ? values[0] : values[1];
}

const seatName = (seat: Seat, player: Seat) =>
  seat === player ? "You" : "Bot";

function screenSeat(screen: Screen): Seat | null {
  switch (screen.kind) {
    case "dealing":
      return screen.playerSeat;
    case "discard":
      return screen.deal.playerSeat;
    case "pegging":
    case "retry-policy":
    case "complete":
      return screen.hand.playerSeat;
    default:
      return null;
  }
}

const focusButton = (button: HTMLButtonElement | null) => {
  button?.focus();
};

function renderHistory({
  pegging,
  plays,
  playerSeat,
}: PlayingBotHand | BotHandResult) {
  const played = plays.values();
  return (
    <ol
      aria-label="Pegging history"
      className={classes.row}
    >
      {pegging.history.map((event, index) => {
        // A rank event and its physical card are appended together by the engine.
        if (event === GO || event === RESET) {
          // The history only grows, so a marker keeps its original position.
          const markerKey = `marker-${index}`;
          return <li key={markerKey}>{event === GO ? "Go" : "Reset"}</li>;
        }
        const { card, seat } = played.next().value as (typeof plays)[number];
        return (
          <li key={serializeCard(card)}>
            {seatName(seat, playerSeat)} played {cardFace(card)}
          </li>
        );
      })}
    </ol>
  );
}

function renderCounting(hand: BotHandResult) {
  return (
    <section aria-label="Hand complete">
      <h3>Hand complete</h3>
      <ul>
        {([PONE, DEALER] as const).map((seat) => (
          <li key={seat}>
            {seatName(seat, hand.playerSeat)} (
            {seat === PONE ? "pone" : "dealer"}):{" "}
            {seatValue(hand.keeps, seat).map(cardFace).join(" ")} for{" "}
            {seatValue(hand.handScores, seat).total}. Pegging{" "}
            {seatValue(hand.pegging.points, seat)}. Total{" "}
            {seatValue(hand.totals, seat)}.
          </li>
        ))}
        <li>
          Dealer crib: {hand.crib.map(cardFace).join(" ")} for{" "}
          {hand.cribScore.total}.
        </li>
        <li>Dealer heels: {hand.heels}.</li>
      </ul>
    </section>
  );
}

interface CardAction {
  readonly action: "Discard" | "Play";
  readonly disabled: boolean;
  readonly focus: boolean;
  readonly pressed?: boolean;
  readonly handleChoose: () => void;
}

function renderCardButton(
  card: Card,
  { action, disabled, focus, handleChoose, pressed }: CardAction,
) {
  return (
    <button
      aria-label={`${action} ${cardName(card)}`}
      aria-pressed={pressed}
      className={classes.card}
      disabled={disabled}
      key={serializeCard(card)}
      onClick={handleChoose}
      ref={focus ? focusButton : null}
      type="button"
    >
      {cardFace(card)}
    </button>
  );
}

function renderPegging(
  hand: PlayingBotHand,
  busy: boolean,
  onPlay: (card: Card) => void,
) {
  const { pegging, playerSeat, keeps, plays } = hand;
  const legal = legalRanks(pegging);
  const remaining = seatValue(keeps, playerSeat).filter((card) =>
    plays.every((play) => play.card !== card),
  );
  return (
    <>
      <p role="status">
        {busy ? "Resolving pegging." : "Your play."} Count {pegging.count}.{" "}
        Pegging: you {seatValue(pegging.points, playerSeat)}, bot{" "}
        {pegging.points[playerSeat === PONE ? DEALER : PONE]}.
      </p>
      <div
        aria-label="Your remaining cards"
        className={classes.row}
        role="group"
      >
        {remaining.map((card) =>
          renderCardButton(card, {
            action: "Play",
            disabled: busy || !legal.includes(card.rank),
            focus: false,
            handleChoose: () => onPlay(card),
          }),
        )}
      </div>
    </>
  );
}

function renderRetry(message: string, label: string, onClick: () => void) {
  return (
    <>
      <p role="alert">{message}</p>
      <button
        onClick={onClick}
        type="button"
      >
        {label}
      </button>
    </>
  );
}

function renderDiscards(
  cards: readonly Card[],
  discards: readonly Card[],
  actions: {
    readonly onToggle: (card: Card) => void;
    readonly handleCut: () => void;
  },
) {
  const canCut = discards.length === CARDS_PER_DISCARD;
  return (
    <>
      <p>Choose two cards for the crib.</p>
      <div
        aria-label="Your deal"
        className={classes.row}
        role="group"
      >
        {cards.map((card, index) => {
          const selected = discards.includes(card);
          return renderCardButton(card, {
            action: "Discard",
            disabled: canCut && !selected,
            focus: index === 0,
            handleChoose: () => actions.onToggle(card),
            pressed: selected,
          });
        })}
      </div>
      <button
        disabled={!canCut}
        onClick={actions.handleCut}
        type="button"
      >
        Discard and cut
      </button>
    </>
  );
}

export function PlayBotHand({
  deal = dealBotHand,
  lookupShard = null,
  onReturn = null,
  playerSeat = null,
  reportEvent = ignorePlayEvent,
}: PlayBotHandProps) {
  const [screen, setScreen] = useState<Screen>({ kind: "ready" });
  const [discards, setDiscards] = useState<readonly Card[]>([]);
  const loadShardsForHand = useMemo(() => createPolicyShardLoader(), []);
  const seat = screenSeat(screen);
  const reportedScreen = useRef<Screen | null>(null);

  useLayoutEffect(() => {
    if (reportedScreen.current === screen) {
      return;
    }
    reportedScreen.current = screen;
    switch (screen.kind) {
      case "ready":
        reportEvent("play_opened", {
          source: "url",
          tryId: crypto.randomUUID(),
        });
        break;
      case "deal-error":
        reportEvent("play_error", { stage: "deal", tryId: screen.tryId });
        break;
      case "retry-policy":
        reportEvent("play_error", { stage: "bot_policy", tryId: screen.tryId });
        break;
      case "complete": {
        const { pegging, playerSeat: completedSeat } = screen.hand;
        reportEvent("play_hand_completed", {
          botPeggingPoints: seatValue(
            pegging.points,
            completedSeat === PONE ? DEALER : PONE,
          ),
          playerPeggingPoints: seatValue(pegging.points, completedSeat),
          seat: seatLabel(completedSeat),
          tryId: screen.tryId,
        });
        break;
      }
      default:
        break;
    }
  }, [reportEvent, screen]);

  const handleDeal = useCallback(() => {
    const tryId = crypto.randomUUID();
    const nextSeat =
      playerSeat ??
      (randomCribRole(Math.random) === CribRole.Dealer ? DEALER : PONE);
    const loadDeal = async () =>
      setScreen({ deal: await deal(nextSeat), kind: "discard", tryId });
    reportEvent("play_hand_started", {
      seat: seatLabel(nextSeat),
      tryId,
    });
    setDiscards([]);
    setScreen({ kind: "dealing", playerSeat: nextSeat, tryId });
    loadDeal().catch(() => {
      setScreen({ kind: "deal-error", tryId });
    });
  }, [deal, playerSeat, reportEvent]);

  const continuePegging = (
    hand: PlayingBotHand | BotHandResult,
    lookup: BotShardLookup,
    tryId: string,
  ) => {
    if (hand.kind === "complete") {
      setScreen({ hand, kind: "complete", tryId });
      return;
    }
    if (
      hand.pegging.next === hand.playerSeat &&
      legalRanks(hand.pegging).length > 0
    ) {
      setScreen({ busy: false, hand, kind: "pegging", lookup, tryId });
      return;
    }
    setScreen({ busy: true, hand, kind: "pegging", lookup, tryId });
    const retryTurn = () => {
      setScreen({ hand, kind: "retry-policy", lookup, tryId });
    };
    advanceBotHand(hand, lookup).then((next) => {
      if (next.kind === "missing-policy") {
        retryTurn();
        return;
      }
      continuePegging(next, lookup, tryId);
    }, retryTurn);
  };

  const cut = (handDeal: BotHandDeal, tryId: string) => {
    const hand = startBotHand(handDeal, discards);
    reportEvent("play_discarded", {
      seat: seatLabel(hand.playerSeat),
      tryId,
    });
    const [pone, dealer] = hand.keeps;
    const lookup =
      lookupShard ??
      loadShardsForHand(
        normalizePlayHandKey(pone),
        normalizePlayHandKey(dealer),
      );
    continuePegging(hand, lookup, tryId);
  };

  const onToggle = (card: Card) => {
    setDiscards((selected) =>
      selected.includes(card)
        ? selected.filter((discard) => discard !== card)
        : [...selected, card],
    );
  };

  return (
    <section
      aria-label="Play a hand"
      className={classes.screen}
    >
      <h2>Play a hand</h2>
      {onReturn !== null && (
        <button
          onClick={onReturn}
          type="button"
        >
          Back to trainer
        </button>
      )}
      {seat !== null && (
        <p>You are {seat === DEALER ? "the dealer" : "the pone"}.</p>
      )}
      {screen.kind === "dealing" && <p role="status">Dealing…</p>}
      {screen.kind === "deal-error" &&
        renderRetry("Could not deal the hand.", "Reload page", () =>
          window.location.reload(),
        )}
      {screen.kind === "discard" &&
        renderDiscards(screen.deal.playerCards, discards, {
          handleCut: () => cut(screen.deal, screen.tryId),
          onToggle,
        })}
      {(screen.kind === "pegging" ||
        screen.kind === "retry-policy" ||
        screen.kind === "complete") && (
        <>
          <p>
            Starter: {cardFace(screen.hand.starter)}. Heels: {screen.hand.heels}
            .
          </p>
          {renderHistory(screen.hand)}
        </>
      )}
      {screen.kind === "retry-policy" &&
        renderRetry("Bot pegging policy is unavailable.", "Try again", () =>
          continuePegging(screen.hand, screen.lookup, screen.tryId),
        )}
      {screen.kind === "pegging" &&
        renderPegging(screen.hand, screen.busy, (card) =>
          continuePegging(
            playBotHandCard(screen.hand, card),
            screen.lookup,
            screen.tryId,
          ),
        )}
      {screen.kind === "complete" && renderCounting(screen.hand)}
      {(screen.kind === "ready" || screen.kind === "complete") && (
        <button
          onClick={handleDeal}
          ref={focusButton}
          type="button"
        >
          Deal
        </button>
      )}
    </section>
  );
}

PlayBotHand.defaultProps = {
  deal: dealBotHand,
  lookupShard: null,
  onReturn: null,
  playerSeat: null,
  reportEvent: ignorePlayEvent,
};
