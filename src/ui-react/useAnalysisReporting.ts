import {
  type DiscardTelemetry,
  type DiscardTelemetryProps,
  type HandReplacementCause,
  type HistoryHandScope,
  type RestoredCompletion,
  restoreConsentedSortOrder,
  useDiscardTelemetry,
} from "./useDiscardTelemetry";
import { type ReactNode, createElement, useCallback, useState } from "react";
import {
  type ReportAnalysisRendered,
  useDiscardTally,
} from "./useDiscardTally";
import type { CribRole } from "../game/expectedCribPoints";
import type { DealtCard } from "../game/DealtCard";
import type { DiscardTallySummary } from "../ui/discardTally";
import { HeldDiscardScorer } from "./HeldDiscardScorer";
import type { SortOrder } from "../ui/SortOrder";
import type { UncountedReason } from "./uncountedReason";
import { discardIsComplete } from "../game/discardIsComplete";
import { useDecisionTime } from "./useDecisionTime";
// Extends rather than restates the telemetry surface, so a change there cannot leave this one describing a shape that no longer exists.
/*
 * The telemetry surface, plus what the tally needs on top of it. Replacing a
 * hand carries its crib role, because identity here is cards and role
 * together: the same six cards are a different decision under each.
 */
// Extends rather than restates, so a change to the telemetry props cannot leave this describing a shape that no longer exists.
export interface AnalysisReportingProps extends DiscardTelemetryProps {
  readonly cribRole: CribRole;
  readonly isResumedOwnHand?: boolean;
  readonly resetResumedOwnHand?: (resumed: boolean) => void;
}

/*
 * Callers report a hand replacement, not an identifier: the fresh handId the
 * tally now needs to disambiguate a later restore is read from telemetry's
 * own scope at the moment of replacement, an internal wiring detail this
 * type deliberately does not expose.
 */
export type ReportHandReplaced = (
  cards: readonly DealtCard[],
  cause: HandReplacementCause | "drill",
  cribRole: CribRole,
) => void;

// The order and consent come from the same completed entry.
export interface RestoredHistoryEntry extends RestoredCompletion {
  readonly handScope: HistoryHandScope | null;
}

// The tally also needs to know which hand a history restore names, which telemetry's own dealNonce-keyed signature has no reason to carry.
export type ReportHistoryNavigation = (
  dealtCards: readonly DealtCard[],
  entry: RestoredHistoryEntry,
  cribRole: CribRole | null,
) => void;

/*
 * The one asymmetry between the two readers, and the reason this signature
 * is not simply telemetry's. A practice drill can put a suit-relabeled
 * stand-in for a stored hand on the board, which the local tally has to undo
 * before it can say which decision was made (#809); telemetry has no use for
 * it and must not receive it, since its payloads are card-free and a suit
 * renaming is card data. Passing it beside the analysis rather than inside
 * `RenderedAnalysis` is what makes that structural instead of a rule someone
 * has to keep: the value never reaches the type telemetry consumes. Null
 * from every caller showing the cards it means.
 */
export type { ReportAnalysisRendered } from "./useDiscardTally";

export interface AnalysisReporting extends Omit<
  DiscardTelemetry,
  "reportAnalysisRendered" | "reportHandReplaced" | "reportHistoryNavigation"
> {
  readonly completionSortOrder: SortOrder | null;
  readonly decisionActiveMs: number | null;
  readonly heldChoiceScorers: ReactNode;
  readonly reportAnalysisRendered: ReportAnalysisRendered;
  readonly reportHandReplaced: ReportHandReplaced;
  readonly reportHistoryNavigation: ReportHistoryNavigation;
  readonly tallySummary: DiscardTallySummary;
  readonly uncountedReason: UncountedReason | null;
}

/*
 * One render feeds two readers with different rules: telemetry only when the
 * user has consented to it, and the local tally always, because a personal
 * statistic kept on this device is not something consent gates. Joining them
 * here keeps that difference out of the components that render the analysis,
 * which should not have to know either rule.
 */
export const useAnalysisReporting = (
  props: AnalysisReportingProps,
): AnalysisReporting => {
  const telemetry = useDiscardTelemetry(props);
  const {
    cribRole,
    dealtCards,
    isResumedOwnHand = false,
    isSeededSession,
    resetResumedOwnHand,
    restoredCompletion,
    sortOrder,
    wasDeepLinked,
  } = props;
  const { currentHandScope } = telemetry;
  const { handId: boardHandId } = currentHandScope();
  const [timedHandId, setTimedHandId] = useState(
    wasDeepLinked || discardIsComplete(dealtCards) ? null : boardHandId,
  );
  const [decisionActiveMs, setDecisionActiveMs] = useState(
    restoredCompletion?.decisionActiveMs ?? null,
  );
  const stopDecisionTime = useDecisionTime(timedHandId);
  const tally = useDiscardTally({
    cribRole,
    dealtCards,
    decisionActiveMs,
    handId: boardHandId,
    initialCompletionSortOrder: restoredCompletion?.completionSortOrder ?? null,
    isResumedOwnHand,
    isSeededSession,
    sortOrder,
    wasDeepLinked,
  });
  const {
    reportAnalysisRendered: reportAnalysisToTelemetry,
    reportCardToggled: reportToggleToTelemetry,
    reportHandReplaced: reportHandToTelemetry,
    reportHistoryNavigation: reportHistoryNavigationToTelemetry,
  } = telemetry;
  const {
    completionSortOrder,
    heldChoices,
    holdFirstChoice,
    reportHeldChoiceScored,
    reportAnalysisRendered: addAnalysisToTally,
    reportHandOrigin,
    reportHandRestored,
    summary: tallySummary,
    uncountedReason,
  } = tally;

  const reportAnalysisRendered: ReportAnalysisRendered = useCallback(
    (...args) => {
      const [analysis] = args;
      reportAnalysisToTelemetry(analysis);
      addAnalysisToTally(...args);
    },
    [addAnalysisToTally, reportAnalysisToTelemetry],
  );

  const reportCardToggled: DiscardTelemetry["reportCardToggled"] = useCallback(
    (cards, kept) => {
      const elapsed = discardIsComplete(cards) ? stopDecisionTime() : null;
      if (elapsed !== null) {
        setTimedHandId(null);
      }
      setDecisionActiveMs(elapsed);
      holdFirstChoice(cards, elapsed);
      reportToggleToTelemetry(cards, kept);
    },
    [holdFirstChoice, reportToggleToTelemetry, stopDecisionTime],
  );

  // Both reports hand the tally telemetry's scope as it stands after telemetry has handled the transition, since that fresh scope is what Trainer stamps onto the history entry.
  const reportHandReplaced: ReportHandReplaced = useCallback(
    (cards, cause, role) => {
      resetResumedOwnHand?.(false);
      // Telemetry's hand sources stay deal and manual: a drill load is a manual replacement there, and only the tally's note tells the two apart.
      const telemetryCause = cause === "drill" ? "manual" : cause;
      reportHandToTelemetry(cards, telemetryCause);
      const { handId } = currentHandScope();
      setTimedHandId(handId);
      setDecisionActiveMs(null);
      reportHandOrigin(cards, telemetryCause, {
        cribRole: role,
        handId,
        isDrillLoad: cause === "drill",
      });
    },
    [
      currentHandScope,
      reportHandOrigin,
      reportHandToTelemetry,
      resetResumedOwnHand,
    ],
  );

  const reportHistoryNavigation: ReportHistoryNavigation = useCallback(
    (cards, entry, role) => {
      if (entry.handScope?.handId !== currentHandScope().handId) {
        setTimedHandId(null);
      }
      setDecisionActiveMs(
        discardIsComplete(cards) ? entry.decisionActiveMs : null,
      );
      reportHistoryNavigationToTelemetry(
        cards,
        entry.handScope,
        restoreConsentedSortOrder(entry),
      );
      const { handId } = currentHandScope();
      reportHandRestored(cards, {
        completionSortOrder: entry.completionSortOrder,
        cribRole: role,
        handId,
      });
    },
    [currentHandScope, reportHandRestored, reportHistoryNavigationToTelemetry],
  );

  return {
    ...telemetry,
    completionSortOrder,
    decisionActiveMs,
    heldChoiceScorers: heldChoices.map((choice) =>
      createElement(HeldDiscardScorer, {
        choice,
        key: `${choice.handKey}|${choice.attempt}`,
        onScored: reportHeldChoiceScored,
      }),
    ),
    reportAnalysisRendered,
    reportCardToggled,
    reportHandReplaced,
    reportHistoryNavigation,
    tallySummary,
    uncountedReason,
  };
};
