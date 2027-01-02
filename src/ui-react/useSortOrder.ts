import { readStoredSortOrder, storeSortOrder } from "../ui/sortOrderPreference";
import { useCallback, useState } from "react";
import { SortOrder } from "../ui/SortOrder";
import { useSortOrderOnShow } from "./useSortOrderOnShow";

export interface UseSortOrderResult {
  readonly changeSortOrder: (newSortOrder: SortOrder) => void;
  readonly setSortOrder: (sortOrder: SortOrder) => void;
  readonly sortOrder: SortOrder;
}

export const useSortOrder = (
  initialSortOrder: SortOrder | null,
  markHistoryUpdate: () => void,
  // The order to take up as a screen kept hidden is shown again.
  shown: {
    readonly isAway: boolean;
    readonly sortOrder: SortOrder | null;
  } = { isAway: false, sortOrder: null },
): UseSortOrderResult => {
  const [sortOrder, setSortOrder] = useState<SortOrder>(
    () => initialSortOrder ?? readStoredSortOrder() ?? SortOrder.Descending,
  );

  const changeSortOrder = useCallback(
    (newSortOrder: SortOrder) => {
      markHistoryUpdate();
      setSortOrder(newSortOrder);
      storeSortOrder(newSortOrder);
    },
    [markHistoryUpdate],
  );

  useSortOrderOnShow(shown.isAway, shown.sortOrder, setSortOrder);

  return {
    changeSortOrder,
    setSortOrder,
    sortOrder,
  };
};
