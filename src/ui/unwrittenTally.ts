import type { StoredTally } from "./discardTally";
import { encodeTableIdentities } from "./tableIdentityCodec";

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

// For changes just applied to stored history with no effect.
export const dropHeldChanges = (): void => {
  heldChanges = [];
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

export const saveTally = (
  key: string,
  next: StoredTally,
  persisted: StoredTally,
): void => {
  try {
    localStorage.setItem(key, JSON.stringify(encodeTableIdentities(next)));
    forgetUnwritten();
  } catch {
    /*
     * A quota or a storage-disabled browser must not break the deal. The tally
     * it could not persist is kept so the rest of the session accumulates onto
     * it rather than onto the unchanged stored value.
     */
    unsavedTally = next;
    // The first failure's basis is kept through a run of them, so a later success still compares against what storage held before any of this.
    unsavedBase ??= persisted;
    // The tally kept already includes them.
    heldChanges = [];
  }
};

export const hasUnsaved = (): boolean => unsavedTally !== null;
