import * as classes from "./Trainer.module.css";
import {
  type AnalysisOrder,
  hasPlayFlag,
  parseUrlAnalysisState,
  serializeUrlAnalysisState,
  sortUrlValue,
} from "../ui/urlAnalysisState";
import { type Card, serializeHand } from "../game/Card";
import { type CribRole, randomCribRole } from "../game/expectedCribPoints";
import { type DealState, useDealHand } from "./useDealHand";
import {
  getHistoryEntryState,
  getRestoredHistoryEntry,
} from "./trainerHistoryEntry";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnalyticsConsentDialog } from "./AnalyticsConsentDialog";
import type { DealtCard } from "../game/DealtCard";
import { DiscardTallyView } from "./DiscardTallyView";
import { EnterCardsDialog } from "./EnterCardsDialog";
import { InteractiveHand } from "./InteractiveHand";
import { LiveRegions } from "./LiveRegions";
import type { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import { ScoredPossibleKeepDiscards } from "./ScoredPossibleKeepDiscards";
import { SortOrder } from "../ui/SortOrder";
import type { TrackEvent } from "../ui/trackEvent";
import { dealHand } from "../game/dealHand";
import { discardIsComplete } from "../game/discardIsComplete";
import { hasTallyToShow } from "../ui/discardTally";
import { isStableDiscardState } from "../game/isStableDiscardState";
import { policyUpdateCopy } from "../ui/analyticsConsent";
import { readOwnHandId } from "../ui/ownHandKey";
import { toDealtCards } from "../game/toDealtCards";
import { toHandKey } from "../ui/handKey";
import { useAnalysisReporting } from "./useAnalysisReporting";
import { useAnalysisSort } from "./useAnalysisSort";
import { useAnalyticsConsent } from "./useAnalyticsConsent";
import { useDiscardLiveRegion } from "./useDiscardLiveRegion";
import { useEnterCardsDialog } from "./useEnterCardsDialog";
import { usePracticeDrill } from "./usePracticeDrill";
import { usePracticeNavigation } from "./usePracticeNavigation";
import { useSortOrder } from "./useSortOrder";

export interface TrainerProps {
  readonly generateRandomNumber: () => number;
  readonly loadGoogleAnalytics: (consented: boolean | null) => void;
  readonly trackEvent: TrackEvent;
  readonly headingRef?: ((heading: HTMLHeadingElement | null) => void) | null;
  readonly onPlayHand?: (() => void) | null;
  // Set while play covers this board, with the order last chosen there.
  readonly playVisit?: {
    readonly isAway: boolean;
    readonly sortOrder: SortOrder | null;
  };
  readonly initialAnalysisOrder?: AnalysisOrder | null;
  readonly initialCards?: Card[] | null;
  readonly initialCribRole?: CribRole | null;
  readonly initialDiscards?: Card[] | null;
  readonly initialOwnHandId?: string | null;
  readonly initialScoreSortKey?: ScoredKeepDiscardSortKey | null;
  readonly initialSortOrder?: SortOrder | null;
  readonly isSeededSession?: boolean;
}

const checkIsResumedOwnHand = ({
  cribRole,
  dealtCards,
  initialCards,
  initialOwnHandId,
}: {
  readonly cribRole: CribRole;
  readonly dealtCards: readonly DealtCard[];
  readonly initialCards: readonly Card[] | null;
  readonly initialOwnHandId: string | null;
}): boolean =>
  initialCards !== null &&
  initialOwnHandId !== null &&
  !discardIsComplete(dealtCards) &&
  readOwnHandId(toHandKey(dealtCards, cribRole)) === initialOwnHandId;

const drillBoardProps = (
  drill: ReturnType<typeof usePracticeDrill>,
  dealtCards: readonly DealtCard[],
) =>
  drill.isActive
    ? {
        canCommit: discardIsComplete(dealtCards),
        hasNextHand: drill.hasNextHand,
        onCommit: drill.onCommit,
        onExit: drill.onExit,
        onNextHand: drill.onNextHand,
        phase: drill.phase,
        recordedDecisionActiveMs: drill.activeItem?.decisionActiveMs ?? null,
        verdict: drill.verdict,
      }
    : null;

const revealedPreviousDiscard = (drill: ReturnType<typeof usePracticeDrill>) =>
  drill.isActive && drill.phase === "revealed"
    ? (drill.verdict?.previousDiscard ?? null)
    : null;

const isAskingConsent = (
  choice: ReturnType<typeof useAnalyticsConsent>["choice"],
) => choice.consented === null || choice.needsPolicyUpdateChoice;

const boardDecisionTime = (
  choice: ReturnType<typeof useAnalyticsConsent>["choice"],
  isDrill: boolean | null,
  decisionActiveMs: number | null,
) =>
  // The open consent prompt needs this room on a landscape phone.
  // A drill hand stays a drill after Exit then Back or a reload, when its panel is gone.
  isAskingConsent(choice) || isDrill !== false ? null : decisionActiveMs;

// Disabled in a drill rather than removed, as removing it would move the board.
const NO_PLAY_VISIT = { isAway: false, sortOrder: null };

const renderPlayEntry = (
  onPlayHand: (() => void) | null,
  isDrilling: boolean,
) =>
  onPlayHand === null ? null : (
    <button
      className={classes.playEntry}
      disabled={isDrilling}
      onClick={onPlayHand}
      type="button"
    >
      Play a hand
    </button>
  );

const consentLayoutClass = (
  choice: ReturnType<typeof useAnalyticsConsent>["choice"],
  isAnalysisVisible: boolean,
) =>
  !isAnalysisVisible && isAskingConsent(choice)
    ? classes.withConsentPrompt
    : "";

export function Trainer({
  generateRandomNumber: generator,
  loadGoogleAnalytics,
  trackEvent,
  headingRef = null,
  onPlayHand = null,
  playVisit = NO_PLAY_VISIT,
  initialAnalysisOrder = null,
  initialCards = null,
  initialCribRole = null,
  initialDiscards = null,
  initialOwnHandId = null,
  initialScoreSortKey = null,
  initialSortOrder = null,
  isSeededSession = false,
}: TrainerProps) {
  const [dealState, setDealState] = useState<DealState>(() => {
    const dealtCards = initialCards
      ? toDealtCards(initialCards, initialDiscards)
      : dealHand(generator);
    return {
      cribRole: initialCribRole ?? randomCribRole(generator),
      dealtCards,
    };
  });
  const { cribRole, dealtCards } = dealState;
  const [isResumedOwnHand, setIsResumedOwnHand] = useState(() =>
    checkIsResumedOwnHand({
      cribRole,
      dealtCards,
      initialCards,
      initialOwnHandId,
    }),
  );
  const {
    allowAdditions,
    allowDecisionQuality,
    choice,
    choosePolicyUpdate,
    policyUpdateUnsaved,
    setConsented,
    wasAnsweredOnFirstRender,
    withdrawalUnsaved,
  } = useAnalyticsConsent(loadGoogleAnalytics);
  const historyFlags = useRef({ isMerging: false, shouldPush: false });
  // Replace transient single-card selections so Back skips them.
  const markHistoryUpdate = useCallback(() => {
    historyFlags.current.shouldPush = isStableDiscardState(dealtCards);
  }, [dealtCards]);
  const { changeSortOrder, setSortOrder, sortOrder } = useSortOrder(
    initialSortOrder,
    markHistoryUpdate,
    playVisit,
  );
  const initialHistoryTelemetry = useMemo(() => {
    const entry = getRestoredHistoryEntry();
    return {
      restoredCompletion:
        // Only a fresh link has no entry at all; older builds left ones naming no hand.
        initialDiscards !== null && getHistoryEntryState() !== null
          ? entry
          : null,
      restoredDrill:
        initialCards === null || entry.handScope === null
          ? false
          : (entry.handScope.isDrill ?? null),
    };
  }, [initialCards, initialDiscards]);
  const {
    completionSortOrder,
    currentCompletionConsent,
    currentHandScope,
    decisionActiveMs,
    heldChoiceScorers,
    reportAnalysisRendered,
    reportAnalysisSorted,
    reportCardToggled,
    reportHandReplaced,
    reportHistoryNavigation,
    tallySummary,
    uncountedReason,
  } = useAnalysisReporting({
    choice,
    cribRole,
    dealtCards,
    isAway: playVisit.isAway,
    isResumedOwnHand,
    isSeededSession,
    resetResumedOwnHand: setIsResumedOwnHand,
    ...initialHistoryTelemetry,
    sortOrder,
    trackEvent,
    wasDeepLinked: initialCards !== null,
  });
  const {
    analysisOrder,
    changeScoreSortKey,
    restoreAnalysisSort,
    scoreSortKey,
  } = useAnalysisSort(
    { key: initialScoreSortKey, order: initialAnalysisOrder },
    markHistoryUpdate,
    reportAnalysisSorted,
  );
  const applyManualHand = useCallback(
    (state: DealState, cause: "drill" | "manual" = "manual") => {
      markHistoryUpdate();
      reportHandReplaced(state.dealtCards, cause, state.cribRole);
      setDealState(state);
    },
    [markHistoryUpdate, reportHandReplaced],
  );
  const {
    deal: dealNewHand,
    dealForDrillExit,
    freshHandNoticeShown,
  } = useDealHand({
    dealtCards,
    generateRandomNumber: generator,
    markHistoryUpdate,
    reportHandReplaced,
    setDealState,
  });
  const drill = usePracticeDrill({
    cribRole,
    dealFreshHand: dealForDrillExit,
    dealtCards,
    generateRandomNumber: generator,
    loadHand: applyManualHand,
    onAnalysisRendered: reportAnalysisRendered,
  });
  const { endDrillForNavigation, showRestoredHandNotice } =
    usePracticeNavigation(dealtCards, drill.isActive, drill.clearDrill);
  const live = useDiscardLiveRegion(dealtCards, drill.isActive, drill.phase);

  useEffect(() => {
    const url = serializeUrlAnalysisState(window.location.search, {
      analysisOrder,
      cribRole,
      dealtCards,
      ownHandId: readOwnHandId(toHandKey(dealtCards, cribRole)),
      scoreSortKey,
      sortOrder,
    });
    const historyState = {
      completionSortOrder:
        completionSortOrder === null ? null : sortUrlValue(completionSortOrder),
      decisionActiveMs,
      ...currentCompletionConsent(),
      handScope: currentHandScope(),
    };
    if (historyFlags.current.shouldPush) {
      window.history.pushState(
        { ...historyState, previousUrl: window.location.search },
        "",
        url,
      );
    } else if (url === getHistoryEntryState()?.previousUrl) {
      // Merging avoids an adjacent duplicate that would make Back a no-op.
      // The abandoned transient entry survives only as a Forward entry.
      historyFlags.current.isMerging = true;
      window.history.back();
    } else {
      // Keep previousUrl so later settles can still detect convergence.
      window.history.replaceState(
        { ...getHistoryEntryState(), ...historyState },
        "",
        url,
      );
    }
    historyFlags.current.shouldPush = false;
  }, [
    analysisOrder,
    completionSortOrder,
    cribRole,
    currentCompletionConsent,
    currentHandScope,
    decisionActiveMs,
    dealtCards,
    scoreSortKey,
    sortOrder,
  ]);

  useEffect(() => {
    const handlePopState = () => {
      // Back to a hand in play: it can carry a hand of its own, which is not this board's.
      if (hasPlayFlag(window.location.search)) {
        return;
      }
      historyFlags.current.shouldPush = false;
      const isInternalMerge = historyFlags.current.isMerging;
      historyFlags.current.isMerging = false;
      const urlState = parseUrlAnalysisState(window.location.search);
      if (urlState.cards) {
        const { cards, discards } = urlState;
        const newDealtCards = toDealtCards(cards, discards);
        if (!isInternalMerge) {
          reportHistoryNavigation(
            newDealtCards,
            getRestoredHistoryEntry(),
            urlState.cribRole,
          );
          endDrillForNavigation(newDealtCards);
        }
        setDealState((previous) => ({
          cribRole: urlState.cribRole ?? previous.cribRole,
          dealtCards: newDealtCards,
        }));
      }
      if (urlState.sortOrder !== null) {
        setSortOrder(urlState.sortOrder);
      }
      restoreAnalysisSort(urlState);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, [
    endDrillForNavigation,
    reportHistoryNavigation,
    restoreAnalysisSort,
    setSortOrder,
  ]);

  const enterCardsDialog = useEnterCardsDialog(
    dealState,
    applyManualHand,
    drill.isActive,
  );
  const toggleKept = useCallback(
    (dealOrderIndex: number) => {
      // Snapshot history intent before mutating the shared card.
      markHistoryUpdate();
      const newDealtCards = [...dealtCards];
      // eslint-disable-next-line security/detect-object-injection, @typescript-eslint/no-non-null-assertion
      const newDealtCard = newDealtCards[dealOrderIndex]!;
      newDealtCard.kept = !newDealtCard.kept;
      reportCardToggled(newDealtCards, newDealtCard.kept);
      setDealState({
        cribRole,
        dealtCards: newDealtCards,
      });
    },
    [cribRole, dealtCards, markHistoryUpdate, reportCardToggled],
  );

  return (
    <div
      className={classes.app}
      hidden={playVisit.isAway}
    >
      <header className={classes.appHeader}>
        <h1
          className={classes.appTitle}
          ref={headingRef}
          tabIndex={-1}
        >
          Cribbage Trainer
        </h1>
        <p className={classes.tagline}>
          Sharpen your cribbage discards with expected-score analysis.
        </p>
        {renderPlayEntry(onPlayHand, drill.isActive)}
      </header>
      <LiveRegions
        alertText={live.liveRegionAlert}
        statusText={live.liveRegionStatus}
      />
      <div
        className={`${classes.dynamicUi} ${hasTallyToShow(tallySummary) ? classes.withTally : ""} ${consentLayoutClass(choice, live.isAnalysisVisible)}`}
      >
        <InteractiveHand
          cribRole={cribRole}
          dealtCards={dealtCards}
          decisionActiveMs={boardDecisionTime(
            choice,
            currentHandScope().isDrill ?? null,
            decisionActiveMs,
          )}
          handId={currentHandScope().handId}
          onCardChange={toggleKept}
          onDeal={dealNewHand}
          onEnterCards={enterCardsDialog.handleOpen}
          onSortOrderChange={changeSortOrder}
          practiceDrill={drillBoardProps(drill, dealtCards)}
          showFreshHandNotice={freshHandNoticeShown}
          showRestoredHandNotice={showRestoredHandNotice}
          sortOrder={sortOrder}
          uncountedReason={uncountedReason}
        />
        <EnterCardsDialog
          initialCards={dealtCards}
          initialCribRole={cribRole}
          key={`${enterCardsDialog.show}-${cribRole}-${serializeHand(dealtCards)}`}
          onClose={enterCardsDialog.handleClose}
          onSubmit={enterCardsDialog.handleSubmit}
          show={enterCardsDialog.show}
          sortOrder={sortOrder}
        />
        {live.isAnalysisVisible ? (
          <ScoredPossibleKeepDiscards
            analysisOrder={analysisOrder}
            cribRole={cribRole}
            dealtCards={dealtCards}
            drillPreviousDiscard={revealedPreviousDiscard(drill)}
            isPracticeDrill={drill.isActive}
            onAnalysisRendered={drill.handleAnalysisRendered}
            onFailureChange={live.handleFailureChange}
            onScoreSortKeyChange={changeScoreSortKey}
            onStatusChange={live.handleStatusChange}
            scoreSortKey={scoreSortKey}
            sortOrder={sortOrder}
          />
        ) : null}
        <DiscardTallyView
          onStartAutoDrill={drill.isActive ? null : drill.handleStartAutoDrill}
          onStartDrill={drill.isActive ? null : drill.handleStartDrill}
          sortOrder={sortOrder}
          summary={tallySummary}
        />
        <AnalyticsConsentDialog
          consent={choice.consented}
          decisionQualityConsented={choice.decisionQualityConsented}
          isPolicyUpdate={choice.needsPolicyUpdateChoice}
          onAllowAdditions={allowAdditions}
          onAllowDecisionQuality={allowDecisionQuality}
          onChange={setConsented}
          onPolicyUpdateChoice={choosePolicyUpdate}
          policyUpdateUnsaved={policyUpdateUnsaved}
          updateText={policyUpdateCopy(choice)}
          wasInitiallyConsented={wasAnsweredOnFirstRender}
          withdrawalUnsaved={withdrawalUnsaved}
        />
        {heldChoiceScorers}
      </div>
    </div>
  );
}

Trainer.defaultProps = {
  headingRef: null,
  initialAnalysisOrder: null,
  initialCards: null,
  initialCribRole: null,
  initialDiscards: null,
  initialOwnHandId: null,
  initialScoreSortKey: null,
  initialSortOrder: null,
  isSeededSession: false,
  onPlayHand: null,
  playVisit: NO_PLAY_VISIT,
};
