import { useEffect, useState } from "react";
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

  return [summary, setSummary] as const;
};
