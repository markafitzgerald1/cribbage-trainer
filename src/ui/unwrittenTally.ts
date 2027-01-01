import type { StoredTally } from "./discardTally";

export type TallyChange = (tally: StoredTally) => StoredTally;

/*
 * In-memory fallback held only when a write fails, so a browser refusing writes
 * accumulates on top of pending session hands rather than resetting to stale storage.
 * If storage moves on independently, the stale branch is dropped to protect other tabs.
 */
let unsavedTally: StoredTally | null = null;
let unsavedBase: StoredTally | null = null;
// Changes made while storage could not be read, applied again to whatever it turns out to hold.
let heldChanges: readonly TallyChange[] = [];

export const withHeldChanges = (tally: StoredTally): StoredTally =>
  heldChanges.reduce((held, change) => change(held), tally);

export const holdChange = (change: TallyChange): void => {
  heldChanges = [...heldChanges, change];
};

export const forgetUnwritten = (): void => {
  unsavedTally = null;
  unsavedBase = null;
  heldChanges = [];
};

// What the held changes apply to while storage cannot be read.
export const unreadableBasis = (empty: StoredTally): StoredTally =>
  unsavedTally ?? empty;

// The unsaved copy only while storage still holds what it grew from; dropping this tab's pending hands beats costing another tab its whole history.
export const basisFor = (persisted: StoredTally): StoredTally => {
  if (
    unsavedTally !== null &&
    unsavedBase !== null &&
    persisted.revision === unsavedBase.revision
  ) {
    return unsavedTally;
  }
  unsavedTally = null;
  unsavedBase = null;
  return persisted;
};

// For a refused write, whose tally already includes the held changes.
export const keepUnsaved = (
  next: StoredTally,
  persisted: StoredTally,
): void => {
  unsavedTally = next;
  // The first failure's basis is kept through a run of them, so a later success still compares against what storage held before any of this.
  unsavedBase ??= persisted;
  heldChanges = [];
};

export const hasUnsaved = (): boolean => unsavedTally !== null;
