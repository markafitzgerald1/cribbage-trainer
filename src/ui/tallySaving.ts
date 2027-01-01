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

// Null for a refused hand; a recovery hands on what it wrote, as reading it back may fail.
export const noteSaving = (written: DiscardTallySummary | null) => {
  const isRefused = written === null;
  if (isRefused !== isSavingRefused) {
    isSavingRefused = isRefused;
    savingListeners.forEach((listener) => {
      listener(written);
    });
  }
};
