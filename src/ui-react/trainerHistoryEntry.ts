import type { HistoryHandScope } from "./useDiscardTelemetry";
import type { RestoredCompletion } from "./discardTelemetryCompletion";
import { isFiniteNonNegative } from "../ui/isFiniteNonNegative";
import { parseSortParam } from "../ui/urlAnalysisState";

interface HistoryEntryState extends Readonly<
  Partial<Record<keyof RestoredCompletion, unknown>>
> {
  readonly analyticsWithdrawalUnsaved?: boolean;
  readonly handScope?: HistoryHandScope;
  readonly previousUrl?: string;
}

export const getHistoryEntryState = () =>
  window.history.state as HistoryEntryState | null;

export const getRestoredHistoryEntry = () => {
  const entry = getHistoryEntryState();
  const tag = entry?.completionSortOrder;
  const elapsed = entry?.decisionActiveMs;
  return {
    completionSortOrder: typeof tag === "string" ? parseSortParam(tag) : null,
    decisionActiveMs: isFiniteNonNegative(elapsed) ? elapsed : null,
    decisionQualityConsented: entry?.decisionQualityConsented === true,
    decisionTimeConsented: entry?.decisionTimeConsented === true,
    discardSortOrderConsented: entry?.discardSortOrderConsented === true,
    handScope: entry?.handScope ?? null,
    trainingConsented: entry?.trainingConsented === true,
  } satisfies RestoredCompletion & { handScope: HistoryHandScope | null };
};

export const saveWithdrawalNoticeForReload = (unsaved: boolean) => {
  window.history.replaceState(
    { ...getHistoryEntryState(), analyticsWithdrawalUnsaved: unsaved },
    "",
  );
};
