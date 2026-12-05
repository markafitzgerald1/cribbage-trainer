import * as classes from "./InteractiveHand.module.css";
import {
  CribRole,
  type CribRole as CribRoleType,
} from "../game/expectedCribPoints";
import {
  PracticeDrillPanel,
  type PracticeDrillPanelProps,
} from "./PracticeDrillPanel";
import { useLayoutEffect, useRef } from "react";
import { DealButton } from "./DealButton";
import type { DealtCard } from "../game/DealtCard";
import { Hand } from "./Hand";
import { SortOrder } from "../ui/SortOrder";
import { SortOrderInput } from "./SortOrderInput";
import type { UncountedReason } from "./uncountedReason";
import { formatDecisionTime } from "../ui/decisionTime";

export type InteractiveHandDrill = Omit<PracticeDrillPanelProps, "sortOrder">;

const UNCOUNTED_NOTE_TEXT: Readonly<Record<UncountedReason, string>> = {
  decided: "Not counted: you already decided this hand.",
  drill: "Not counted: this hand is from your practice queue.",
  entered: "Not counted: you entered these cards.",
  linked: "Not counted: this hand was opened from its web address.",
  restored: "Not counted: this hand was restored from history.",
  revised: "Your first discard counted. Changes now are practice.",
  seeded: "Not counted: hands from a seeded link are practice.",
};

const uncountedNoteText = (reason: UncountedReason): string =>
  Reflect.get(UNCOUNTED_NOTE_TEXT, reason);

const renderDrillPanel = (
  {
    canCommit,
    hasNextHand,
    onCommit,
    onExit,
    onLocateEarlierChoice,
    onNextHand,
    phase,
    recordedDecisionActiveMs,
    verdict,
  }: InteractiveHandDrill,
  sortOrder: SortOrder,
): React.JSX.Element => (
  <PracticeDrillPanel
    canCommit={canCommit}
    hasNextHand={hasNextHand}
    onCommit={onCommit}
    onExit={onExit}
    onLocateEarlierChoice={onLocateEarlierChoice}
    onNextHand={onNextHand}
    phase={phase}
    recordedDecisionActiveMs={recordedDecisionActiveMs}
    sortOrder={sortOrder}
    verdict={verdict}
  />
);

interface InteractiveHandProps {
  readonly cribRole: CribRoleType;
  // Visible time to this hand's first completed discard; null when it was not timed.
  readonly decisionActiveMs?: number | null;
  readonly dealtCards: readonly DealtCard[];
  readonly handId?: string | null | undefined;
  readonly onCardChange: (dealOrderIndex: number) => void;
  readonly sortOrder: SortOrder;
  readonly onSortOrderChange: (sortOrder: SortOrder) => void;
  readonly onDeal: () => void;
  readonly onEnterCards: () => void;
  readonly practiceDrill?: InteractiveHandDrill | null;
  // Why the board's current selection is not counted; null on a hand that counts while unchanged.
  readonly uncountedReason?: UncountedReason | null;
  // Briefly true after "Exit drill" so the board can say it dealt a fresh hand.
  readonly showFreshHandNotice?: boolean;
  readonly showRestoredHandNotice?: boolean;
}

const renderDealActions = (
  onEnterCards: (() => void) | null,
  onDeal: (() => void) | null,
) => (
  <div
    aria-hidden={onDeal === null}
    className={classes.dealActions}
    key={onDeal === null ? "sizing" : "actions"}
  >
    {onEnterCards === null ? (
      <button
        className={classes.enterCards}
        disabled
        type="button"
      >
        Enter cards
      </button>
    ) : (
      <button
        className={classes.enterCards}
        onClick={onEnterCards}
        type="button"
      >
        Enter cards
      </button>
    )}
    <DealButton onDeal={onDeal} />
  </div>
);

export function InteractiveHand({
  cribRole,
  dealtCards,
  decisionActiveMs = null,
  handId = null,
  onCardChange,
  sortOrder,
  onSortOrderChange,
  onDeal,
  onEnterCards,
  practiceDrill,
  showFreshHandNotice,
  showRestoredHandNotice,
  uncountedReason = null,
}: InteractiveHandProps) {
  const roleName = cribRole === CribRole.Dealer ? "Dealer" : "Pone";
  const roleContext =
    cribRole === CribRole.Dealer ? "your crib" : "opponent crib";
  // Once a drill choice is checked, the analysis is scored against it; disabling the card inputs keeps a late toggle from scoring an uncommitted selection and stops the frozen state reading as editable.
  const cardsLocked = practiceDrill?.phase === "revealed";
  const isDrillActive = Boolean(practiceDrill);
  const board = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (isDrillActive) {
      board.current
        ?.querySelector<HTMLInputElement>("input[type='checkbox']")
        ?.focus({ preventScroll: true });
    }
  }, [isDrillActive]);

  return (
    <div
      className={classes.interactiveHand}
      ref={board}
    >
      <div className={classes.controls}>
        <SortOrderInput
          onChange={onSortOrderChange}
          sortOrder={sortOrder}
        />
        <div className={classes.roleLabel}>
          <span className={classes.roleName}>{roleName}</span>
          <span className={classes.roleContext}>{roleContext}</span>
        </div>
        {isDrillActive
          ? renderDealActions(null, null)
          : renderDealActions(onEnterCards, onDeal)}
      </div>
      <Hand
        dealtCards={dealtCards}
        handId={handId}
        locked={cardsLocked}
        onChange={onCardChange}
        sortOrder={sortOrder}
      />
      <div aria-live="polite">
        {uncountedReason !== null && !practiceDrill ? (
          <p
            className={classes.uncountedNote}
            role="note"
          >
            {uncountedNoteText(uncountedReason)}
          </p>
        ) : null}
        {decisionActiveMs !== null && !practiceDrill ? (
          <p className={classes.decisionTimeNote}>
            Decided in {formatDecisionTime(decisionActiveMs)}
          </p>
        ) : null}
      </div>
      {practiceDrill ? renderDrillPanel(practiceDrill, sortOrder) : null}
      {(showFreshHandNotice || showRestoredHandNotice) && !practiceDrill ? (
        <p
          className={classes.freshHandNotice}
          role="status"
        >
          {showFreshHandNotice
            ? "Practice ended — fresh hand dealt."
            : "Practice ended — showing this hand."}
        </p>
      ) : null}
    </div>
  );
}

InteractiveHand.defaultProps = {
  decisionActiveMs: null,
  handId: null,
  practiceDrill: null,
  showFreshHandNotice: false,
  showRestoredHandNotice: false,
  uncountedReason: null,
};
