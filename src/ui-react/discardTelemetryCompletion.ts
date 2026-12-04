import {
  type AnalyticsChoice,
  hasCurrentDiscardSortOrderConsent,
} from "../ui/analyticsConsent";
import type { SortOrder } from "../ui/SortOrder";

export interface CompletionConsent {
  readonly consentedDecisionTime: number | null;
  readonly consentedSortOrder: SortOrder | null;
}

export const NO_COMPLETION_CONSENT: CompletionConsent = {
  consentedDecisionTime: null,
  consentedSortOrder: null,
};

export interface RestoredCompletion {
  readonly completionSortOrder: SortOrder | null;
  readonly decisionActiveMs: number | null;
  readonly decisionTimeConsented: boolean;
  readonly discardSortOrderConsented: boolean;
}

export const restoreCompletionConsent = (
  completion: RestoredCompletion | null,
): CompletionConsent => ({
  consentedDecisionTime: completion?.decisionTimeConsented
    ? completion.decisionActiveMs
    : null,
  consentedSortOrder: completion?.discardSortOrderConsented
    ? completion.completionSortOrder
    : null,
});

export const captureCompletionConsent = (
  choice: AnalyticsChoice,
  order: SortOrder,
  consentedDecisionTime: number | null = null,
): CompletionConsent => ({
  consentedDecisionTime,
  consentedSortOrder: hasCurrentDiscardSortOrderConsent(choice) ? order : null,
});
