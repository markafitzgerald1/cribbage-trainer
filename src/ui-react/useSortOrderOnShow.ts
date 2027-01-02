import { useLayoutEffect, useRef } from "react";
import type { SortOrder } from "../ui/SortOrder";

// A screen kept hidden takes up the order chosen on the other one as it returns.
export const useSortOrderOnShow = (
  isHidden: boolean,
  sortOrder: SortOrder | null,
  setSortOrder: (sortOrder: SortOrder) => void,
) => {
  const wasHidden = useRef(isHidden);
  useLayoutEffect(() => {
    if (wasHidden.current && !isHidden && sortOrder !== null) {
      setSortOrder(sortOrder);
    }
    wasHidden.current = isHidden;
  }, [isHidden, setSortOrder, sortOrder]);
};
