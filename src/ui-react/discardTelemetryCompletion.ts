import {
  type AnalyticsChoice,
  hasCurrentDiscardSortOrderConsent,
  hasCurrentTrainingConsent,
  isQualityGranted,
} from "../ui/analyticsConsent";
import type { SortOrder } from "../ui/SortOrder";

export interface CompletionConsent {
  readonly consentedDecisionTime: number | null;
  readonly consentedSortOrder: SortOrder | null;
  readonly decisionQualityConsented: boolean;
  readonly trainingConsented: boolean;
}

export const NO_COMPLETION_CONSENT: CompletionConsent = {
  consentedDecisionTime: null,
  consentedSortOrder: null,
  decisionQualityConsented: false,
  trainingConsented: false,
};

export interface RestoredCompletion {
  readonly completionSortOrder: SortOrder | null;
  readonly decisionQualityConsented: boolean;
  readonly decisionActiveMs: number | null;
  readonly decisionTimeConsented: boolean;
  readonly discardSortOrderConsented: boolean;
  readonly trainingConsented: boolean;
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
  decisionQualityConsented: completion?.decisionQualityConsented === true,
  trainingConsented: completion?.trainingConsented === true,
});

export const captureCompletionConsent = (
  choice: AnalyticsChoice,
  order: SortOrder,
  consentedDecisionTime: number | null = null,
): CompletionConsent => ({
  consentedDecisionTime,
  consentedSortOrder: hasCurrentDiscardSortOrderConsent(choice) ? order : null,
  decisionQualityConsented: isQualityGranted(choice),
  trainingConsented: hasCurrentTrainingConsent(choice),
});
