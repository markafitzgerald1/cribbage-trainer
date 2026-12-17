import * as classes from "./Trainer.module.css";
import {
  type AnalysisOrder,
  parseSortParam,
  parseUrlAnalysisState,
  serializeUrlAnalysisState,
  sortUrlValue,
} from "../ui/urlAnalysisState";
import {
  type AnalyticsChoice,
  DECISION_QUALITY_MEASUREMENT,
  readAnalyticsChoice,
  storeAnalyticsChoice,
  storeMeasurementAccepted,
  storePolicyUpdateChoice,
  withdrawAnalyticsConsent,
} from "../ui/analyticsConsent";
import { type Card, serializeHand } from "../game/Card";
import { type CribRole, randomCribRole } from "../game/expectedCribPoints";
import { type DealState, useDealHand } from "./useDealHand";
import { dropPracticeTiming, hasTallyToShow } from "../ui/discardTally";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnalyticsConsentDialog } from "./AnalyticsConsentDialog";
import type { DealtCard } from "../game/DealtCard";
import { DiscardTallyView } from "./DiscardTallyView";
import { EnterCardsDialog } from "./EnterCardsDialog";
import type { HistoryHandScope } from "./useDiscardTelemetry";
import { InteractiveHand } from "./InteractiveHand";
import { LiveRegions } from "./LiveRegions";
import type { RestoredCompletion } from "./discardTelemetryCompletion";
import type { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import { ScoredPossibleKeepDiscards } from "./ScoredPossibleKeepDiscards";
import { SortOrder } from "../ui/SortOrder";
import type { TrackEvent } from "../ui/trackEvent";
import { clearGoogleAnalyticsCookies } from "../ui/clearGoogleAnalyticsCookies";
import { dealHand } from "../game/dealHand";
import { discardIsComplete } from "../game/discardIsComplete";
import { isFiniteNonNegative } from "../ui/isFiniteNonNegative";
import { isStableDiscardState } from "../game/isStableDiscardState";
import { readOwnHandId } from "../ui/ownHandKey";
import { toDealtCards } from "../game/toDealtCards";
import { toHandKey } from "../ui/handKey";
import { updateLoadedAnalyticsConsent } from "../ui/loadGoogleAnalytics";
import { useAnalysisReporting } from "./useAnalysisReporting";
import { useAnalysisSort } from "./useAnalysisSort";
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
  readonly initialAnalysisOrder?: AnalysisOrder | null;
  readonly initialCards?: Card[] | null;
  readonly initialCribRole?: CribRole | null;
  readonly initialDiscards?: Card[] | null;
  readonly initialOwnHandId?: string | null;
  readonly initialScoreSortKey?: ScoredKeepDiscardSortKey | null;
  readonly initialSortOrder?: SortOrder | null;
  readonly isSeededSession?: boolean;
}

interface HistoryEntryState extends Readonly<
  Partial<Record<keyof RestoredCompletion, unknown>>
> {
  readonly analyticsWithdrawalUnsaved?: boolean;
  readonly handScope?: HistoryHandScope;
  readonly previousUrl?: string;
}

const getHistoryEntryState = () =>
  window.history.state as HistoryEntryState | null;

const getRestoredHistoryEntry = () => {
  const entry = getHistoryEntryState();
  const tag = entry?.completionSortOrder;
  const elapsed = entry?.decisionActiveMs;
  return {
    completionSortOrder: typeof tag === "string" ? parseSortParam(tag) : null,
    decisionActiveMs: isFiniteNonNegative(elapsed) ? elapsed : null,
    decisionTimeConsented: entry?.decisionTimeConsented === true,
    discardSortOrderConsented: entry?.discardSortOrderConsented === true,
    handScope: entry?.handScope ?? null,
    trainingConsented: entry?.trainingConsented === true,
  } satisfies RestoredCompletion & { handScope: HistoryHandScope | null };
};

const saveWithdrawalNoticeForReload = (unsaved: boolean) => {
  window.history.replaceState(
    { ...getHistoryEntryState(), analyticsWithdrawalUnsaved: unsaved },
    "",
  );
};

const useAnalyticsConsent = (
  loadGoogleAnalytics: (consented: boolean | null) => void,
) => {
  const choiceOnFirstRender = useMemo(() => readAnalyticsChoice(), []);
  const [choice, setChoice] = useState<AnalyticsChoice>(choiceOnFirstRender);
  const analyticsConsented = choice.consented;
  const [withdrawalUnsaved, setWithdrawalUnsaved] = useState(
    () =>
      choiceOnFirstRender.consented === null &&
      getHistoryEntryState()?.analyticsWithdrawalUnsaved === true,
  );
  const setConsented = useCallback(
    (value: boolean) => {
      if (value) {
        const granted = storeAnalyticsChoice(true);
        setChoice(granted);
        if (granted.consented === true) {
          updateLoadedAnalyticsConsent(true);
          setWithdrawalUnsaved(false);
          saveWithdrawalNoticeForReload(false);
        }
        return;
      }
      const withdrawal = withdrawAnalyticsConsent();
      setChoice(withdrawal.choice);
      updateLoadedAnalyticsConsent(false);
      clearGoogleAnalyticsCookies();
      const unsaved = withdrawal.result !== "saved";
      setWithdrawalUnsaved(unsaved);
      const reload = analyticsConsented && withdrawal.result !== "in-memory";
      if (!unsaved || reload) {
        saveWithdrawalNoticeForReload(unsaved);
      }
      if (reload) {
        window.location.reload();
      }
    },
    [analyticsConsented],
  );
  const choosePolicyUpdate = (accepted: boolean) => {
    setChoice(storePolicyUpdateChoice(accepted, choice));
  };
  const allowDecisionQuality = useCallback(() => {
    setChoice(storeMeasurementAccepted(DECISION_QUALITY_MEASUREMENT));
  }, []);
  useEffect(() => {
    if (analyticsConsented === false) {
      clearGoogleAnalyticsCookies();
    }
  }, [analyticsConsented]);
  useEffect(dropPracticeTiming, [choice]);
  useEffect(() => {
    loadGoogleAnalytics(analyticsConsented);
  }, [analyticsConsented, loadGoogleAnalytics]);
  return {
    allowDecisionQuality,
    choice,
    choosePolicyUpdate,
    setConsented,
    wasAnsweredOnFirstRender: choiceOnFirstRender.consented !== null,
    withdrawalUnsaved,
  };
};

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

export function Trainer({
  generateRandomNumber: generator,
  loadGoogleAnalytics,
  trackEvent,
  headingRef = null,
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
    allowDecisionQuality,
    choice,
    choosePolicyUpdate,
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
  );
  const initialHistoryEntry = useMemo(() => {
    const entry = getRestoredHistoryEntry();
    return initialDiscards !== null && entry.handScope !== null ? entry : null;
  }, [initialDiscards]);
  const {
    completionSortOrder,
    currentCompletionConsent,
    currentHandScope,
    decisionActiveMs,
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
    isResumedOwnHand,
    isSeededSession,
    resetResumedOwnHand: setIsResumedOwnHand,
    restoredCompletion: initialHistoryEntry,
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
    <div className={classes.app}>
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
      </header>
      <LiveRegions
        alertText={live.liveRegionAlert}
        statusText={live.liveRegionStatus}
      />
      <div
        className={`${classes.dynamicUi} ${hasTallyToShow(tallySummary) ? classes.withTally : ""}`}
      >
        <InteractiveHand
          cribRole={cribRole}
          dealtCards={dealtCards}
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
            drillPreviousDiscard={
              drill.isActive && drill.phase === "revealed"
                ? (drill.verdict?.previousDiscard ?? null)
                : null
            }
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
          onAllowDecisionQuality={allowDecisionQuality}
          onChange={setConsented}
          onPolicyUpdateChoice={choosePolicyUpdate}
          wasInitiallyConsented={wasAnsweredOnFirstRender}
          withdrawalUnsaved={withdrawalUnsaved}
        />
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
};
