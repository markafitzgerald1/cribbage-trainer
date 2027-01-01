import type { DiscardTallySummary } from "./discardTally";

/*
 * Set by a hand that could not be stored and cleared only by one that was. A
 * read that works again is no proof: writes can still be refused, and the
 * figures on screen still count the hands it dropped.
 */
let isSavingRefused = false;
type SavingListener = (written: DiscardTallySummary | null) => void;
const savingListeners = new Set<SavingListener>();

export const subscribeToTallySaving = (listener: SavingListener) => {
  savingListeners.add(listener);
  return () => {
    savingListeners.delete(listener);
  };
};

export const isTallyUnsaved = (): boolean => isSavingRefused;

/*
 * Null for a refused hand. A recovery hands on what it wrote, as reading it
 * back may fail, and summarizes it only then, as most writes recover nothing.
 */
export const noteSaving = (summarized: (() => DiscardTallySummary) | null) => {
  const isRefused = summarized === null;
  if (isRefused !== isSavingRefused) {
    isSavingRefused = isRefused;
    const written = summarized === null ? null : summarized();
    savingListeners.forEach((listener) => {
      listener(written);
    });
  }
};
