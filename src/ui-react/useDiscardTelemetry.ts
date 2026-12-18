import {
  type AnalysisOrder,
  analysisSortUrlValue,
  sortUrlValue,
} from "../ui/urlAnalysisState";
import {
  type AnalysisSource,
  DISCARD_SCORED_SCHEMA_VERSION,
  type HandStartSource,
  type TrackEvent,
} from "../ui/trackEvent";
import {
  type AnalyticsChoice,
  hasCurrentDecisionTimeConsent,
  hasCurrentTrainingConsent,
  isQualityGranted,
  readDecisionTimeConsent,
} from "../ui/analyticsConsent";
import {
  type CompletionConsent,
  NO_COMPLETION_CONSENT,
  type RestoredCompletion,
  captureCompletionConsent,
  restoreCompletionConsent,
} from "./discardTelemetryCompletion";
import { useCallback, useEffect, useMemo, useRef } from "react";
import type { CribRole } from "../game/expectedCribPoints";
import { type DealtCard } from "../game/DealtCard";
import type { DiscardQuality } from "../analysis/discardQuality";
import type { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";
import type { SortOrder } from "../ui/SortOrder";
import { captureExposureCards } from "./discardCardsExposure";
import { discardIsComplete } from "../game/discardIsComplete";
import { serializeHand } from "../game/Card";
import { useEventEmitter } from "./useEventEmitter";

export type HandReplacementCause = "deal" | "drill" | "manual";

// What a history entry has to store for a restore to know which hand it is returning to.
// Cards cannot serve as that identity: one seeded deal and a later hand-entry of the same six cards are two hands under one key.
export interface HistoryHandScope {
  readonly generatedFromSeed: boolean;
  readonly handId: string;
}

// One telemetry hand is identified globally, not merely within a browser session, so warehouse analysis may treat the value as a key.
// The seeded deal generator must not be consumed here: that would change which hands seeded links deal.
const createDealNonce = () => crypto.randomUUID();

interface ShownAnalysis {
  readonly analysisIndex: number;
  readonly cards: ReturnType<typeof captureExposureCards>;
  readonly consentedSortOrder: SortOrder | null;
  readonly decisionActiveMs: number | null;
  readonly discardKey: string;
  // Stamped from the exposure rather than read again when the answers render, because rendering them is what ends first-instinct status.
  readonly isFirstAnalysis: boolean;
  /*
   * Stamped when the exposure opens, not read when its score arrives: the
   * decision was made under this answer, and consent is not retroactive.
   * Reading it later would also make collection depend on how long the tables
   * took to load, and could ship a score for an exposure Google Analytics
   * never saw begin — the same pairing analysis_unshown keeps.
   */
  readonly qualityConsented: boolean;
  readonly trainingConsented: boolean;
  qualityReported: boolean;
  // Stamped like the flag above, because the hand's source can change after this exposure opens: a history move onto the same discard keeps the exposure while making the state history-sourced, and the score must not disagree with the analysis_shown it belongs to.
  readonly source: AnalysisSource;
  // An exposure that consent kept off the wire must also close silently.
  // Otherwise Google Analytics receives an unshown whose shown it never saw.
  readonly reported: boolean;
}

// What the analysis component saw on screen: the role it scored against, and what the discard gave up, which is absent until two cards are discarded.
export interface RenderedAnalysis {
  readonly cribRole: CribRole;
  /*
   * What the same discard would have cost under the reversed crib role
   * (#824). Null when no discard is complete, or before the expected-points
   * tables have loaded; null means unknown and is never recorded as zero,
   * because zero is a real value here. A points figure rather than card
   * data, so it may travel inside the type telemetry consumes. A caller
   * that never computed it is as uninformative as one that could not, and
   * both must stay distinguishable from a measured zero.
   */
  readonly oppositeRoleExpectedPointsLoss?: number | null;
  readonly quality: DiscardQuality | null;
}

// Provenance is fixed when the hand is created, because the URL at emit time no longer says where the cards came from.
interface HandScope {
  readonly generatedFromSeed: boolean;
  readonly handStartSource: HandStartSource;
  readonly source: AnalysisSource;
}

interface DealTelemetryState {
  analysisCount: number;
  completionConsent: CompletionConsent;
  // Read as the hand appears, which is when its decision clock starts.
  readonly decisionTimeGrantedAtStart: boolean;
  readonly dealNonce: string;
  readonly generatedFromSeed: boolean;
  handStarted: boolean;
  hasRenderedAnalysis: boolean;
  handStartSource: HandStartSource;
  // Held when answers reach the screen before the exposure that reports them exists, which is the order effects run in on a deep-linked first render.
  pendingAnalysis: RenderedAnalysis | null;
  pendingCards: readonly DealtCard[];
  shown: ShownAnalysis | null;
  source: AnalysisSource;
}

const createDealTelemetryState = (
  dealtCards: readonly DealtCard[],
  { generatedFromSeed, handStartSource, source }: HandScope,
  completionConsent = NO_COMPLETION_CONSENT,
): DealTelemetryState => ({
  analysisCount: 0,
  completionConsent,
  dealNonce: createDealNonce(),
  decisionTimeGrantedAtStart: readDecisionTimeConsent(),
  generatedFromSeed,
  handStartSource,
  handStarted: false,
  hasRenderedAnalysis: false,
  pendingAnalysis: null,
  pendingCards: dealtCards,
  shown: null,
  source,
});

const discardedCards = (dealtCards: readonly DealtCard[]) =>
  dealtCards.filter((dealtCard) => !dealtCard.kept);

export interface DiscardTelemetryProps {
  readonly choice: AnalyticsChoice;
  readonly dealtCards: readonly DealtCard[];
  readonly restoredCompletion?: RestoredCompletion | null;
  // Only whether a seed exists crosses into telemetry; the seed value itself never does.
  readonly isSeededSession: boolean;
  readonly sortOrder: SortOrder;
  readonly trackEvent: TrackEvent;
  readonly wasDeepLinked: boolean;
}

export interface DiscardTelemetry {
  readonly reportCardToggled: (
    dealtCards: readonly DealtCard[],
    kept: boolean,
    decisionActiveMs?: number | null,
  ) => void;
  readonly reportHandReplaced: (
    dealtCards: readonly DealtCard[],
    cause: HandReplacementCause,
  ) => void;
  readonly reportAnalysisRendered: (analysis: RenderedAnalysis) => void;
  readonly reportAnalysisSorted: (
    key: ScoredKeepDiscardSortKey,
    order: AnalysisOrder,
  ) => void;
  readonly reportHistoryNavigation: (
    dealtCards: readonly DealtCard[],
    entry: HistoryHandScope | null,
    completion: RestoredCompletion | null,
  ) => void;
  readonly currentCompletionConsent: () => {
    readonly decisionTimeConsented: boolean;
    readonly discardSortOrderConsented: boolean;
    readonly trainingConsented: boolean;
  };
  // Callers stamp this onto the history entry they write and hand it back on a restore, so an entry states which hand it holds and where those cards came from.
  readonly currentHandScope: () => HistoryHandScope;
}

// GA4 cannot reconstruct "first analysis exposure per deal" after the fact, so the per-deal nonce, 1-based analysis index, and first-interactive flag are stamped at emit time.
// Only the first render's `dealtCards` is read here; later states arrive through the report methods.
export const useDiscardTelemetry = ({
  choice,
  dealtCards,
  isSeededSession,
  restoredCompletion = null,
  sortOrder,
  trackEvent,
  wasDeepLinked,
}: DiscardTelemetryProps): DiscardTelemetry => {
  const stateRef = useRef(
    createDealTelemetryState(
      dealtCards,
      {
        // A deep link supplies its own cards, so the seed did not generate them.
        generatedFromSeed: isSeededSession && !wasDeepLinked,
        handStartSource: wasDeepLinked ? "deeplink" : "initial",
        source: wasDeepLinked ? "deeplink" : "interactive",
      },
      restoredCompletion === null
        ? captureCompletionConsent(choice, sortOrder)
        : restoreCompletionConsent(restoredCompletion),
    ),
  );
  const { currentChoice, emit, emitAs } = useEventEmitter(choice, trackEvent);
  const reportHandStarted = useCallback(
    (state: DealTelemetryState) => {
      if (state.handStarted || currentChoice().consented !== true) {
        return;
      }
      state.handStarted = true;
      const trainingConsented = hasCurrentTrainingConsent(currentChoice());
      if (!trainingConsented && state.handStartSource === "drill") {
        state.handStartSource = "manual";
      }
      emit("hand_started", {
        dealNonce: state.dealNonce,
        generatedFromSeed: state.generatedFromSeed,
        ...(trainingConsented && {
          isInstalled:
            window.matchMedia?.("(display-mode: standalone)").matches ||
            Reflect.get(navigator, "standalone") === true,
        }),
        source: state.handStartSource,
      });
    },
    [currentChoice, emit],
  );
  useEffect(() => {
    reportHandStarted(stateRef.current);
  }, [choice.consented, reportHandStarted, trackEvent]);
  const closeShownAnalysis = useCallback(
    (state: DealTelemetryState) => {
      if (!state.shown) {
        return;
      }
      if (state.shown.reported) {
        emit("analysis_unshown", {
          analysisIndex: state.shown.analysisIndex,
          dealNonce: state.dealNonce,
        });
      }
      state.shown = null;
    },
    [emit],
  );
  const reportDiscardScored = useCallback(
    (
      state: DealTelemetryState,
      shown: ShownAnalysis,
      analysis: RenderedAnalysis,
    ) => {
      const { cribRole, oppositeRoleExpectedPointsLoss, quality } = analysis;
      if (shown.qualityReported || !quality) {
        return;
      }
      shown.qualityReported = true;
      /*
       * Both the stamp and the answer standing now, as storage has it. The
       * stamp keeps a later grant from reaching back; the live read makes a
       * withdrawal, here or in another tab, take effect at once: disabling
       * analytics cannot unload the Google runtime, only the reload does, and
       * a score rendered before that reload commits would still transmit.
       */
      emitAs(
        shown.qualityConsented && isQualityGranted(currentChoice()),
        "discard_scored",
        {
          analysisIndex: shown.analysisIndex,
          ...shown.cards,
          cribRole,
          dealNonce: state.dealNonce,
          ...(shown.decisionActiveMs !== null &&
            shown.decisionActiveMs ===
              state.completionConsent.consentedDecisionTime && {
              decisionActiveMs: shown.decisionActiveMs,
            }),
          generatedFromSeed: state.generatedFromSeed,
          handStartSource: state.handStartSource,
          ...(shown.trainingConsented &&
            state.completionConsent.trainingConsented &&
            typeof oppositeRoleExpectedPointsLoss === "number" && {
              oppositeRoleExpectedPointsLoss,
            }),
          isFirstAnalysis: shown.isFirstAnalysis,
          schemaVersion: DISCARD_SCORED_SCHEMA_VERSION,
          ...(shown.consentedSortOrder !== null &&
            state.completionConsent.consentedSortOrder !== null &&
            ({ sortOrder: sortUrlValue(shown.consentedSortOrder) } as const)),
          source: shown.source,
          // Spread from the derivation's own type rather than a widened record, so every quality field still type-checks against the event's payload.
          ...quality,
        },
      );
    },
    [currentChoice, emitAs],
  );
  const reportAnalysisState = useCallback(
    (state: DealTelemetryState, consent: CompletionConsent) => {
      if (!discardIsComplete(state.pendingCards)) {
        // An analysis of a discard that is no longer complete must not attach itself to the next exposure.
        state.completionConsent = NO_COMPLETION_CONSENT;
        state.pendingAnalysis = null;
        closeShownAnalysis(state);
        return;
      }
      const discardKey = serializeHand(discardedCards(state.pendingCards));
      // Back can replace the completion while telemetry keeps the exposure for the same discard.
      state.completionConsent = consent;
      if (state.shown?.discardKey === discardKey) {
        return;
      }
      state.analysisCount += 1;
      // Only an exposure the user actually saw ends first-instinct status, so an analysis that never loaded leaves the next discard unaided.
      // Deep links, history hydration, and pre-consent selections all reveal the answers once they render.
      const isFirstAnalysis =
        state.source === "interactive" && !state.hasRenderedAnalysis;
      const qualityConsented = isQualityGranted(currentChoice());
      const reported = emit("analysis_shown", {
        analysisIndex: state.analysisCount,
        dealNonce: state.dealNonce,
        generatedFromSeed: state.generatedFromSeed,
        isFirstAnalysis,
        source: state.source,
      });
      const shown = {
        analysisIndex: state.analysisCount,
        cards: captureExposureCards(currentChoice(), state, isFirstAnalysis),
        consentedSortOrder: consent.consentedSortOrder,
        decisionActiveMs:
          state.source === "interactive" ? consent.consentedDecisionTime : null,
        discardKey,
        isFirstAnalysis,
        qualityConsented,
        qualityReported: false,
        reported,
        source: state.source,
        trainingConsented: consent.trainingConsented,
      };
      state.shown = shown;
      const { pendingAnalysis } = state;
      state.pendingAnalysis = null;
      if (pendingAnalysis) {
        reportDiscardScored(state, shown, pendingAnalysis);
      }
    },
    [closeShownAnalysis, currentChoice, emit, reportDiscardScored],
  );
  const replaceHand = useCallback(
    (newDealtCards: readonly DealtCard[], scope: HandScope) => {
      closeShownAnalysis(stateRef.current);
      const state = createDealTelemetryState(newDealtCards, scope);
      stateRef.current = state;
      return state;
    },
    [closeShownAnalysis],
  );
  const reportCurrentAnalysisState = useCallback(
    (state: DealTelemetryState, decisionActiveMs: number | null = null) => {
      const liveChoice = currentChoice();
      const consentedDecisionTime =
        decisionActiveMs !== null &&
        !state.hasRenderedAnalysis &&
        !state.generatedFromSeed &&
        (state.handStartSource === "initial" ||
          state.handStartSource === "deal") &&
        state.decisionTimeGrantedAtStart &&
        hasCurrentDecisionTimeConsent(liveChoice)
          ? decisionActiveMs
          : null;
      reportAnalysisState(
        state,
        captureCompletionConsent(liveChoice, sortOrder, consentedDecisionTime),
      );
    },
    [currentChoice, reportAnalysisState, sortOrder],
  );
  const reportCardToggled = useCallback(
    (
      newDealtCards: readonly DealtCard[],
      kept: boolean,
      decisionActiveMs: number | null = null,
    ) => {
      const state = stateRef.current;
      state.source = "interactive";
      state.pendingCards = newDealtCards;
      // The hand checkboxes are keep toggles, so kept === false means the card was just selected for discard.
      emit(kept ? "card_unselected" : "card_selected", {
        dealNonce: state.dealNonce,
        discardCount: discardedCards(newDealtCards).length,
      });
      reportCurrentAnalysisState(state, decisionActiveMs);
    },
    [emit, reportCurrentAnalysisState],
  );
  const reportHandReplaced = useCallback(
    (newDealtCards: readonly DealtCard[], cause: HandReplacementCause) => {
      const state = replaceHand(newDealtCards, {
        // A hand the user typed in is theirs, not the seed's, but typing one leaves the seeded generator untouched, so later deals are seed-derived again.
        generatedFromSeed: cause === "deal" && isSeededSession,
        handStartSource: cause,
        source: "interactive",
      });
      // The event that opens a hand scope is the first one carrying its identifier, so deal_clicked follows the scope it caused rather than preceding it.
      reportHandStarted(state);
      if (cause === "deal") {
        emit("deal_clicked", { dealNonce: state.dealNonce });
      }
      reportCurrentAnalysisState(state);
    },
    [
      emit,
      isSeededSession,
      replaceHand,
      reportCurrentAnalysisState,
      reportHandStarted,
    ],
  );
  const reportAnalysisRendered = useCallback(
    (analysis: RenderedAnalysis) => {
      const state = stateRef.current;
      state.hasRenderedAnalysis = true;
      if (state.shown) {
        reportDiscardScored(state, state.shown, analysis);
      } else {
        state.pendingAnalysis = analysis;
      }
    },
    [reportDiscardScored],
  );
  const reportAnalysisSorted = useCallback(
    (key: ScoredKeepDiscardSortKey, order: AnalysisOrder) => {
      emit("analysis_sorted", {
        analysisOrder: order,
        analysisSort: analysisSortUrlValue(key),
        dealNonce: stateRef.current.dealNonce,
      });
    },
    [emit],
  );
  const currentHandScope = useCallback(
    (): HistoryHandScope => ({
      generatedFromSeed: stateRef.current.generatedFromSeed,
      handId: stateRef.current.dealNonce,
    }),
    [],
  );
  const currentCompletionConsent = useCallback(
    () => ({
      decisionTimeConsented:
        stateRef.current.completionConsent.consentedDecisionTime !== null,
      discardSortOrderConsented:
        stateRef.current.completionConsent.consentedSortOrder !== null,
      trainingConsented: stateRef.current.completionConsent.trainingConsented,
    }),
    [],
  );
  const reportHistoryNavigation = useCallback(
    (
      newDealtCards: readonly DealtCard[],
      entry: HistoryHandScope | null,
      completion: RestoredCompletion | null,
    ) => {
      const state = stateRef.current;
      const consent = restoreCompletionConsent(completion);
      if (entry?.handId === state.dealNonce) {
        state.source = "history";
        state.pendingCards = newDealtCards;
        reportAnalysisState(state, consent);
      } else {
        const newState = replaceHand(newDealtCards, {
          // An entry written before this document loaded states nothing, and a seeded session assumes its own seed there, which can only over-exclude.
          generatedFromSeed: entry?.generatedFromSeed ?? isSeededSession,
          handStartSource: "history",
          source: "history",
        });
        reportHandStarted(newState);
        reportAnalysisState(newState, consent);
      }
    },
    [isSeededSession, replaceHand, reportAnalysisState, reportHandStarted],
  );
  useEffect(() => {
    // A deep-linked complete discard is reported after its first render.
    const state = stateRef.current;
    reportAnalysisState(state, state.completionConsent);
  }, [reportAnalysisState]);
  return useMemo(
    () => ({
      currentCompletionConsent,
      currentHandScope,
      reportAnalysisRendered,
      reportAnalysisSorted,
      reportCardToggled,
      reportHandReplaced,
      reportHistoryNavigation,
    }),
    [
      currentCompletionConsent,
      currentHandScope,
      reportAnalysisRendered,
      reportAnalysisSorted,
      reportCardToggled,
      reportHandReplaced,
      reportHistoryNavigation,
    ],
  );
};
