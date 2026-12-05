import { hasPlayFlag, removePlayFlag } from "../ui/urlAnalysisState";
import { useCallback, useState } from "react";
import type { DealState } from "./useDealHand";

const focusTrainerHeading = (heading: HTMLHeadingElement | null) => {
  heading?.focus();
};

export function useTrainerEntry(initializeDeal: () => DealState) {
  const [dealState, setDealState] = useState(initializeDeal);
  const [mode, setMode] = useState(() =>
    hasPlayFlag(window.location.search) ? "play" : "trainer",
  );
  const handleReturn = useCallback(() => {
    const { hash, pathname, search } = window.location;
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${removePlayFlag(search)}${hash}`,
    );
    setMode("returned");
  }, []);

  return {
    dealState,
    handleReturn,
    headingRef: mode === "returned" ? focusTrainerHeading : null,
    setDealState,
    showPlay: mode === "play",
  };
}
