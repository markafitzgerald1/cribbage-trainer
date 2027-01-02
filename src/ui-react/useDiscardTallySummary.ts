import {
  isNoticeDismissed,
  isTallyUnsaved,
  subscribeToTallySaving,
} from "../ui/tallySaving";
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
    // A write that works again drops hands the figures still count.
    const unsubscribe = subscribeToTallySaving((written) => {
      if (written !== null) {
        setSummary(written);
      }
    });
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  // Subscribed, as practice attempts are written without handing back a summary.
  const isUnsaved = useSyncExternalStore(
    subscribeToTallySaving,
    isTallyUnsaved,
  );
  const isDismissed = useSyncExternalStore(
    subscribeToTallySaving,
    isNoticeDismissed,
  );
  const shown = useMemo(
    () => ({ ...summary, isNoticeDismissed: isDismissed, isUnsaved }),
    [isDismissed, isUnsaved, summary],
  );

  return [shown, setSummary] as const;
};
