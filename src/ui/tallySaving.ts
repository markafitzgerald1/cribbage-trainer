/*
 * Set by a hand that could not be stored and cleared only by one that was. A
 * read that works again is no proof: writes can still be refused, and the
 * figures on screen still count the hands it dropped.
 */
let isSavingRefused = false;
const savingListeners = new Set<() => void>();

export const subscribeToTallySaving = (listener: () => void) => {
  savingListeners.add(listener);
  return () => {
    savingListeners.delete(listener);
  };
};

export const isTallyUnsaved = (): boolean => isSavingRefused;

export const noteSaving = (isRefused: boolean) => {
  if (isRefused !== isSavingRefused) {
    isSavingRefused = isRefused;
    savingListeners.forEach((listener) => {
      listener();
    });
  }
};
