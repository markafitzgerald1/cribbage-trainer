import * as classes from "./PlayBotHand.module.css";
import * as handCardClasses from "./HandCard.module.css";
import * as handClasses from "./Hand.module.css";
import * as practiceClasses from "./PracticeDrillPanel.module.css";
import * as trainerClasses from "./Trainer.module.css";

import { type BotHandDeal, dealBotHand } from "../game/botHandDeal";
import {
  type BotHandResult,
  type BotShardLookup,
  type PlayingBotHand,
  advanceBotHand,
  playBotHandCard,
  startBotHand,
} from "../game/botHand";
import { type Card, serializeCard } from "../game/Card";
import {
  DEALER,
  type Seat,
  THIRTY_ONE,
  legalRanks,
  otherSeat,
} from "../game/pegging";
import { HandReview, type OpenTrainer } from "./HandReview";
import {
  type PickedCard,
  announceHand,
  cardName,
  renderHistory,
  seatValue,
} from "./playBotHandHistory";
import {
  type Screen,
  ignorePlayEvent,
  screenSeat,
  seatAfter,
  seatLabel,
} from "./playBotHandScreen";
import { focusButtonIfFree, handleKeyDown } from "./PlayUnavailable";
import { inOrder, renderCounting } from "./playBotHandCounting";
import { useCallback, useId, useLayoutEffect, useMemo, useState } from "react";
import { CARDS_PER_DISCARD } from "../game/facts";
import { CardLabel } from "./CardLabel";
import type { PlayEvent } from "../ui/trackEvent";
import { SortOrder } from "../ui/SortOrder";
import { SortOrderInput } from "./SortOrderInput";
import { createPolicyShardLoader } from "../game/pegPolicyShardLoader";
import { normalizePlayHandKey } from "../game/expectedPlayPoints";
import { renderFooter } from "./playBotHandFooter";
import { renderRetry } from "./playBotHandRetry";
import { storedLosses } from "./recentLosses";
import { usePickedCard } from "./usePickedCard";
import { usePlayMarks } from "./playMarkers";
import { usePlayOpenedReport } from "./usePlayOpenedReport";
import { usePlayScreenReports } from "./usePlayScreenReports";
import { useSettledStatus } from "./useSettledStatus";
import { useSortOrder } from "./useSortOrder";

interface PlayBotHandProps {
  readonly deal?: typeof dealBotHand;
  readonly headingRef?: ((heading: HTMLHeadingElement | null) => void) | null;
  readonly initialSortOrder?: SortOrder | null;
  readonly isHidden?: boolean;
  readonly lookupShard?: BotShardLookup | null;
  readonly onOpenTrainer?: OpenTrainer | null;
  readonly onReturn?: (() => void) | null;
  readonly onSortOrderChange?: (sortOrder: SortOrder) => void;
  readonly opening?: number;
  readonly playerSeat?: Seat | null;
  readonly reportEvent?: (...event: PlayEvent) => void;
}

const ignoreSortOrder = () => null;
const REMAINING_CARDS = "Your remaining cards";
// Play writes no history entry, so a sort change has nothing to mark.
const markNoHistory = () => null;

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
  const pressedClass = pressed ? ` ${handCardClasses.discarded}` : "";
  return (
    <button
      aria-label={`${action} ${cardName(card)}`}
      aria-pressed={pressed}
      className={`${handCardClasses.handCard} ${classes.card}${pressedClass}`}
      disabled={disabled}
      key={serializeCard(card)}
      onClick={handleChoose}
      onKeyDown={handleKeyDown}
      ref={focus ? focusButtonIfFree : null}
      type="button"
    >
      <CardLabel
        isHandCard
        rank={card.rank}
        suit={card.suit}
      />
    </button>
  );
}

function renderSeatRow(
  screen: Screen,
  sortOrder: SortOrder,
  onSort: (next: SortOrder) => void,
) {
  const seat = screenSeat(screen);
  return (
    seat !== null && (
      <div className={`${classes.row} ${classes.seatRow}`}>
        <p className={`${classes.item} ${classes.mine} ${classes.seat}`}>
          You are {seat === DEALER ? "the dealer" : "the pone"}.
        </p>
        {(screen.kind === "discard" ||
          screen.kind === "pegging" ||
          screen.kind === "complete") && (
          <SortOrderInput
            onChange={onSort}
            sortOrder={sortOrder}
          />
        )}
      </div>
    )
  );
}

function renderPegging(
  hand: PlayingBotHand,
  {
    busy,
    sortOrder,
  }: { readonly busy: boolean; readonly sortOrder: SortOrder },
  onPlay: (card: Card) => void,
) {
  const { pegging, playerSeat, keeps, plays } = hand;
  const legal = legalRanks(pegging);
  const remaining = inOrder(seatValue(keeps, playerSeat), sortOrder).filter(
    (card) => plays.every((play) => play.card !== card),
  );
  const statusClass = busy ? classes.marker : classes.mine;
  const activity = busy ? "Resolving pegging" : "Your play";
  const mine = seatValue(pegging.points, playerSeat);
  const theirs = pegging.points[otherSeat(playerSeat)];
  return (
    <>
      <div className={`${classes.panel} ${statusClass}`}>
        <div
          aria-hidden="true"
          className={classes.scoreboard}
        >
          <span>{activity}</span>
          <span className={classes.pegScore}>
            You <strong>{mine}</strong>
          </span>
          <span className={classes.pegScore}>
            Bot <strong>{theirs}</strong>
          </span>
        </div>
        <div className={classes.meterRow}>
          <span aria-hidden="true">Count</span>
          <progress
            aria-hidden="true"
            className={classes.meter}
            max={THIRTY_ONE}
            value={pegging.count}
          />
          <span
            aria-hidden="true"
            className={classes.countNumber}
          >
            {pegging.count}
          </span>
        </div>
      </div>
      <div
        aria-label={REMAINING_CARDS}
        className={handClasses.hand}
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

function renderDiscards(
  cards: readonly Card[],
  discards: readonly Card[],
  actions: {
    readonly focusFirst: boolean;
    readonly onToggle: (card: Card) => void;
    readonly handleCut: () => void;
  },
) {
  const canCut = discards.length === CARDS_PER_DISCARD;
  return (
    <>
      <p className={handClasses.cue}>Choose two cards for the crib.</p>
      <div
        aria-label="Your deal"
        className={handClasses.hand}
        role="group"
      >
        {cards.map((card, index) => {
          const selected = discards.includes(card);
          return renderCardButton(card, {
            action: "Discard",
            disabled: canCut && !selected,
            focus: actions.focusFirst && index === 0,
            handleChoose: () => actions.onToggle(card),
            pressed: selected,
          });
        })}
      </div>
      <button
        className={`${practiceClasses.primary} ${classes.action}`}
        disabled={!canCut}
        onClick={actions.handleCut}
        onKeyDown={handleKeyDown}
        type="button"
      >
        Discard and cut
      </button>
    </>
  );
}

const toggled = (card: Card) => (selected: readonly Card[]) =>
  selected.includes(card)
    ? selected.filter((discard) => discard !== card)
    : [...selected, card];

// Null while the bot moves, so a turn is written whole, and while the screen is away, so it is heard.
const newsOf = (screen: Screen, isAway: boolean): string | null => {
  if (isAway) {
    return null;
  }
  if (!("hand" in screen)) {
    return "";
  }
  return screen.kind === "pegging" && screen.busy
    ? null
    : announceHand(screen, screen.hand);
};

// Mounted empty before the cut, as a screen reader can miss the first text of a region added with it.
const renderAnnouncer = (screen: Screen, status: string) =>
  (screen.kind === "discard" || "hand" in screen) && (
    <p
      className={trainerClasses.visuallyHidden}
      role="status"
    >
      {status}
    </p>
  );

export function PlayBotHand({
  deal = dealBotHand,
  headingRef = null,
  initialSortOrder = null,
  isHidden,
  lookupShard = null,
  onOpenTrainer,
  onReturn = null,
  onSortOrderChange = ignoreSortOrder,
  opening = 0,
  playerSeat = null,
  reportEvent = ignorePlayEvent,
}: PlayBotHandProps) {
  const errorId = useId();
  const [screen, setScreen] = useState<Screen>({ kind: "ready" });
  const [averages, setAverages] = useState(storedLosses);
  const [discards, setDiscards] = useState<readonly Card[]>([]);
  const { picked, screenRef, setPicked } = usePickedCard();
  const status = useSettledStatus(newsOf(screen, Boolean(isHidden)));
  const { handleReviewed, marksFor } = usePlayMarks();
  const loadShardsForHand = useMemo(() => createPolicyShardLoader(), []);
  const { changeSortOrder, sortOrder } = useSortOrder(
    initialSortOrder,
    markNoHistory,
    { isAway: Boolean(isHidden), sortOrder: initialSortOrder },
  );
  // Reordering must not pull focus from the sort control to the new first card.
  const [resorted, setResorted] = useState(false);
  usePlayOpenedReport(opening, Boolean(isHidden), reportEvent);
  usePlayScreenReports(screen, reportEvent);

  /*
   * Playing a card removes its button, which drops keyboard focus to the page.
   * A failure's button, or else the first playable card, takes it back.
   */
  useLayoutEffect(() => {
    if (
      document.activeElement === document.body &&
      !(screen.kind === "pegging" && screen.busy)
    ) {
      screenRef.current
        ?.querySelector<HTMLButtonElement>(
          `[role="alert"] + button, [aria-label="${REMAINING_CARDS}"] button:enabled`,
        )
        ?.focus();
    }
  }, [screen, screenRef]);

  const lastSeat = screenSeat(screen);
  const handleDeal = useCallback(() => {
    const tryId = crypto.randomUUID();
    const nextSeat = playerSeat ?? seatAfter(lastSeat);
    const loadDeal = async () =>
      setScreen({
        deal: await deal(nextSeat),
        kind: "discard",
        tryId,
      });
    reportEvent("play_hand_started", {
      seat: seatLabel(nextSeat),
      tryId,
    });
    setAverages(storedLosses());
    setDiscards([]);
    setResorted(false);
    setScreen({ kind: "dealing", playerSeat: nextSeat, tryId });
    loadDeal().catch(() => {
      setScreen({ kind: "deal-error", tryId });
    });
  }, [deal, lastSeat, playerSeat, reportEvent]);

  const continuePegging = (
    hand: PlayingBotHand | BotHandResult,
    lookup: BotShardLookup,
    tryId: string,
  ) => {
    if (hand.kind === "complete") {
      setScreen({ hand, kind: "complete", lookup, tryId });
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

  const handleSort = (next: SortOrder) => {
    setResorted(true);
    changeSortOrder(next);
    onSortOrderChange(next);
  };

  const pickCard = (
    { hand, tryId }: Extract<Screen, { readonly hand: unknown }>,
    next: PickedCard | null,
  ) => {
    setPicked(next);
    if (next !== null) {
      reportEvent("play_count_tapped", {
        seat: seatLabel(hand.playerSeat),
        tryId,
      });
    }
  };

  return (
    <section
      aria-label="Play a hand"
      className={`${classes.screen}${"hand" in screen ? ` ${classes.split}` : ""}`}
      hidden={isHidden}
      ref={screenRef}
    >
      <header className={`${classes.row} ${classes.header}`}>
        <h1
          className={trainerClasses.appTitle}
          ref={headingRef}
          tabIndex={-1}
        >
          Play a hand
        </h1>
        {onReturn !== null && (
          <button
            className={`${practiceClasses.secondary} ${classes.action}`}
            onClick={onReturn}
            type="button"
          >
            Back to discard trainer
          </button>
        )}
      </header>
      {renderSeatRow(screen, sortOrder, handleSort)}
      {screen.kind === "dealing" && <p role="status">Dealing…</p>}
      {screen.kind === "deal-error" &&
        renderRetry(
          errorId,
          { label: "Reload page", message: "Could not deal the hand." },
          () => window.location.reload(),
        )}
      {screen.kind === "discard" &&
        renderDiscards(inOrder(screen.deal.playerCards, sortOrder), discards, {
          focusFirst: !resorted,
          handleCut: () => cut(screen.deal, screen.tryId),
          onToggle: (card) => setDiscards(toggled(card)),
        })}
      {"hand" in screen && (
        <div className={`${classes.panel} ${classes.side}`}>
          {renderHistory(screen.hand, {
            marks: marksFor(screen.tryId),
            onPick: (next) => pickCard(screen, next),
            picked,
          })}
        </div>
      )}
      {renderAnnouncer(screen, status)}
      {screen.kind === "retry-policy" &&
        renderRetry(
          errorId,
          { label: "Try again", message: "Bot pegging policy is unavailable." },
          () => continuePegging(screen.hand, screen.lookup, screen.tryId),
        )}
      {screen.kind === "pegging" &&
        renderPegging(screen.hand, { busy: screen.busy, sortOrder }, (card) =>
          continuePegging(
            playBotHandCard(screen.hand, card),
            screen.lookup,
            screen.tryId,
          ),
        )}
      {screen.kind === "complete" &&
        renderCounting(
          screen.hand,
          sortOrder,
          <HandReview
            hand={screen.hand}
            lookup={screen.lookup}
            onLosses={setAverages}
            onOpenTrainer={onOpenTrainer}
            onReviewed={handleReviewed}
            reportEvent={reportEvent}
            sortOrder={sortOrder}
            tryId={screen.tryId}
          />,
        )}
      {renderFooter(screen.kind, handleDeal, { averages, sortOrder })}
    </section>
  );
}

PlayBotHand.defaultProps = {
  deal: dealBotHand,
  headingRef: null,
  initialSortOrder: null,
  isHidden: false,
  lookupShard: null,
  onOpenTrainer: null,
  onReturn: null,
  onSortOrderChange: ignoreSortOrder,
  opening: 0,
  playerSeat: null,
  reportEvent: ignorePlayEvent,
};
