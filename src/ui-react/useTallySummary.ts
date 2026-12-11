import { type DiscardTallySummary, readDiscardTally } from "../ui/discardTally";
import { useEffect, useState } from "react";
import { useAdmissionRecording } from "./useAdmissionRecording";

// The figures on screen, and the one way a decision gets into them.
export const useTallySummary = () => {
  const [summary, setSummary] = useState<DiscardTallySummary>(() =>
    readDiscardTally(Date.now()),
  );
  const recordDecision = useAdmissionRecording(setSummary);

  /*
   * Today is computed when a hand is recorded, so a tab left open across
   * local midnight goes on showing yesterday's play under "today" — a label
   * asserting something false, which is worse than a figure simply missing.
   * Returning to the tab recomputes it, which also picks up anything another
   * tab recorded while this one was hidden.
   *
   * A tab left visible across midnight still shows the old day until its
   * next interaction. Catching that needs a timer armed for the next
   * midnight, which is more machinery than a figure nobody is looking at.
   */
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

  return { recordDecision, setSummary, summary };
};
