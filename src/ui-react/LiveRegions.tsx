import * as classes from "./Trainer.module.css";
import { useEffect, useState } from "react";
import { HISTORY_UNSAVED_NOTICE } from "../ui/recordedHistory";
import { LOAD_ANNOUNCEMENT_DELAY_MS } from "./useAnalysisAnnouncement";

export interface LiveRegionsProps {
  readonly alertText: string;
  readonly isHistoryUnsaved: boolean;
  readonly statusText: string;
}

// Writing after the control that caused it has spoken keeps it from being talked over.
const useDelayedText = (text: string) => {
  const [delayed, setDelayed] = useState("");
  useEffect(() => {
    // Emptying is not delayed, so a second failure soon after is heard too.
    const timeout = window.setTimeout(
      () => {
        setDelayed(text);
      },
      text === "" ? 0 : LOAD_ANNOUNCEMENT_DELAY_MS,
    );
    return () => {
      window.clearTimeout(timeout);
    };
  }, [text]);

  return delayed;
};

// All stay in the page while empty: text that arrives with its own region is often not announced.
export function LiveRegions({
  alertText,
  isHistoryUnsaved,
  statusText,
}: LiveRegionsProps) {
  const saying = useDelayedText(isHistoryUnsaved ? HISTORY_UNSAVED_NOTICE : "");

  return (
    <>
      <div
        aria-atomic="true"
        aria-live="polite"
        className={classes.visuallyHidden}
        role="status"
      >
        {statusText}
      </div>
      <div
        className={classes.visuallyHidden}
        role="alert"
      >
        {alertText}
      </div>
      {/* No role, as a second status region would make the first ambiguous to find. */}
      <div
        aria-atomic="true"
        aria-live="polite"
        className={classes.visuallyHidden}
        data-history-saving
      >
        {saying}
      </div>
    </>
  );
}
