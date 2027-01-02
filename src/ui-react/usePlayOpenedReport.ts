import { useLayoutEffect, useRef } from "react";
import type { PlayEvent } from "../ui/trackEvent";

// A screen that loads after the player left was never opened.
export const usePlayOpenedReport = (
  opening: number,
  isHidden: boolean,
  reportEvent: (...event: PlayEvent) => void,
) => {
  const reportedOpening = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (isHidden || reportedOpening.current === opening) {
      return;
    }
    reportedOpening.current = opening;
    reportEvent("play_opened", {
      // Only the button counts an opening; a direct address starts at none.
      source: opening ? "button" : "url",
      tryId: crypto.randomUUID(),
    });
  }, [isHidden, opening, reportEvent]);
};
