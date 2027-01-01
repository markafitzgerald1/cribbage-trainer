import { isTallyUnsaved, subscribeToTallySaving } from "../ui/tallySaving";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { readDiscardTally } from "../ui/discardTally";

export const useDiscardTallySummary = () => {
  const [summary, setSummary] = useState(() => readDiscardTally(Date.now()));

  // On return, refresh the date and pick up decisions recorded in other tabs.
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") {
        setSummary(readDiscardTally(Date.now()));
      }
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  // Subscribed, as practice attempts are written without handing back a summary.
  const isUnsaved = useSyncExternalStore(
    subscribeToTallySaving,
    isTallyUnsaved,
  );
  const shown = useMemo(
    () => ({ ...summary, isUnsaved }),
    [isUnsaved, summary],
  );

  return [shown, setSummary] as const;
};
