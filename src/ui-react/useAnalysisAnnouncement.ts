import { useEffect } from "react";

// Worded apart from the visible text, so that a search for either finds one element.
export const LOADING_STATUS = "Loading the analysis";
export const LOAD_FAILED_ALERT =
  "The analysis failed to load. Retry is available.";

// A request that fails at once would otherwise be announced on top of the card toggle that started it, or of the page load.
export const LOAD_ANNOUNCEMENT_DELAY_MS = 500;

export type AnnouncementHandler = (text: string) => void;

export interface AnalysisAnnouncement {
  readonly captionAriaLabel: string | null;
  readonly hasFailed: boolean;
  readonly isLoaded: boolean;
  readonly onFailureChange: AnnouncementHandler | null;
  readonly onStatusChange: AnnouncementHandler | null;
  readonly renderedAnalysis: unknown;
}

/*
 * Known gap, also on main: Back or Forward onto a hand whose verdict reads
 * identically is not announced. The rendered analysis dependency was meant to
 * cover that, but React batches the cleanup's clear with the re-set, so the
 * region's text never changes.
 */
export const useAnalysisAnnouncement = ({
  captionAriaLabel,
  hasFailed,
  isLoaded,
  onFailureChange,
  onStatusChange,
  renderedAnalysis,
}: AnalysisAnnouncement): void => {
  useEffect(() => {
    const delayed = isLoaded
      ? null
      : window.setTimeout(() => {
          if (hasFailed) {
            onFailureChange?.(LOAD_FAILED_ALERT);
          } else {
            onStatusChange?.(LOADING_STATUS);
          }
        }, LOAD_ANNOUNCEMENT_DELAY_MS);
    if (isLoaded && captionAriaLabel !== null) {
      onStatusChange?.(captionAriaLabel);
    }
    return () => {
      if (delayed !== null) {
        window.clearTimeout(delayed);
      }
      onFailureChange?.("");
      onStatusChange?.("");
    };
  }, [
    captionAriaLabel,
    hasFailed,
    isLoaded,
    onFailureChange,
    onStatusChange,
    renderedAnalysis,
  ]);
};
