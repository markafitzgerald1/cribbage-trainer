import type { DiscardTallySummary } from "./discardTally";

/*
 * Whether there is anything to show. Exported so the view and the layout that
 * places it read one rule: they diverged once, and the tally rendered into a
 * grid cell sized for something else.
 */
export const hasTallyToShow = (summary: DiscardTallySummary): boolean =>
  summary.decisions + summary.skippedHands > 0;

// Wider than the rule above, as the notice shows even when no figures do.
export const hasTallyCell = (summary: DiscardTallySummary): boolean =>
  summary.isUnsaved === true || hasTallyToShow(summary);
