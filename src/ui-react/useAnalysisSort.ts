import type { AnalysisOrder, UrlAnalysisState } from "../ui/urlAnalysisState";
import { useCallback, useState } from "react";
import { ScoredKeepDiscardSortKey } from "../analysis/compareByExpectedScoreDescending";

export const useAnalysisSort = (
  initial: {
    readonly key: ScoredKeepDiscardSortKey | null;
    readonly order: AnalysisOrder | null;
  },
  markHistoryUpdate: () => void,
  reportAnalysisSorted: (
    key: ScoredKeepDiscardSortKey,
    order: AnalysisOrder,
  ) => void,
) => {
  const [scoreSortKey, setScoreSortKey] = useState(
    initial.key ?? ScoredKeepDiscardSortKey.ExpectedNetPoints,
  );
  const [analysisOrder, setAnalysisOrder] = useState<AnalysisOrder>(
    initial.order ?? "descending",
  );
  const changeScoreSortKey = useCallback(
    (key: ScoredKeepDiscardSortKey) => {
      const order =
        key === scoreSortKey && analysisOrder === "descending"
          ? "ascending"
          : "descending";
      markHistoryUpdate();
      reportAnalysisSorted(key, order);
      setAnalysisOrder(order);
      setScoreSortKey(key);
    },
    [analysisOrder, markHistoryUpdate, reportAnalysisSorted, scoreSortKey],
  );
  const restoreAnalysisSort = useCallback((state: UrlAnalysisState) => {
    if (state.scoreSortKey !== null) {
      setScoreSortKey(state.scoreSortKey);
    }
    setAnalysisOrder(state.analysisOrder ?? "descending");
  }, []);
  return {
    analysisOrder,
    changeScoreSortKey,
    restoreAnalysisSort,
    scoreSortKey,
  };
};
