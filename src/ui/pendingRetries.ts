import {
  type RecordedAdmission,
  normalizeAdmission,
} from "./recordedAdmission";
import type { TableIdentity } from "../game/tableIdentity";
import { isObject } from "./isObject";
import { readStoredArray } from "./readStoredArray";

// A checked drill choice that is not in the tally yet, kept so that a reload cannot lose it.
export interface PendingRetry {
  // "pending" until the noise verdict is known.
  readonly admission: RecordedAdmission | null;
  readonly at: number;
  // Both grants as they stood at the choice: a recovered retry is reported under them, never under a later answer.
  readonly consented: boolean;
  readonly qualityConsented: boolean;
  readonly discardKey: string;
  readonly expectedPointsLoss: number;
  readonly handKey: string;
  readonly isOptimal: boolean;
  readonly previousDiscardLoss: number;
  // When the owning page stored it, which is when its deadline began: `at` is the earlier check.
  readonly queuedAt?: number;
  readonly tableIdentity: TableIdentity | null;
}

export const pendingRetriesKey = `cribbage_trainer_pending_retries${import.meta.env.BASE_URL}`;

const MAX_PENDING = 20;

const isSameRetry = (one: PendingRetry, other: PendingRetry): boolean =>
  one.at === other.at && one.handKey === other.handKey;

// Only what the timers and matching need is checked here: the practice ledger refuses an inconsistent attempt when it is written.
const toPendingRetry = (value: unknown): PendingRetry[] => {
  if (!isObject(value)) {
    return [];
  }
  const candidate = value as PendingRetry;
  return Number.isFinite(candidate.at) && typeof candidate.handKey === "string"
    ? [
        {
          ...candidate,
          admission: normalizeAdmission(candidate.admission),
          consented: candidate.consented === true,
          qualityConsented: candidate.qualityConsented === true,
        },
      ]
    : [];
};

const readWritableRetries = (): PendingRetry[] | null =>
  readStoredArray(pendingRetriesKey)?.flatMap(toPendingRetry) ?? null;

export const readPendingRetries = (): PendingRetry[] =>
  readWritableRetries() ?? [];

const writePendingRetries = (retries: readonly PendingRetry[]): boolean => {
  try {
    localStorage.setItem(
      pendingRetriesKey,
      JSON.stringify(retries.slice(-MAX_PENDING)),
    );
    return true;
  } catch {
    return false;
  }
};

export const savePendingRetry = (retry: PendingRetry): boolean => {
  const stored = readWritableRetries();
  return (
    stored !== null &&
    writePendingRetries([...stored, { ...retry, queuedAt: Date.now() }])
  );
};

// Withdrawal has to reach retries still waiting, or a later grant would report them.
export const revokePendingConsent = (): void => {
  const stored = readPendingRetries();
  if (stored.length > 0) {
    writePendingRetries(
      stored.map((retry) => ({
        ...retry,
        consented: false,
        qualityConsented: false,
      })),
    );
  }
};

// The stored copy, which the owning page may have updated since the caller read it.
export const latestPendingRetry = (retry: PendingRetry): PendingRetry =>
  readPendingRetries().find((stored) => isSameRetry(stored, retry)) ?? retry;

// The owning page holds the flags from the choice, so a withdrawal stored since has to win.
const permittedBy = (
  retry: PendingRetry,
  stored: PendingRetry,
): PendingRetry => ({
  ...retry,
  consented: retry.consented && stored.consented,
  qualityConsented: retry.qualityConsented && stored.qualityConsented,
});

export const withStoredPermissions = (retry: PendingRetry): PendingRetry =>
  permittedBy(retry, latestPendingRetry(retry));

// Does nothing once the retry has been claimed, so a recorded one cannot come back.
export const updatePendingRetry = (retry: PendingRetry): void => {
  const retries = readWritableRetries();
  if (retries !== null) {
    writePendingRetries(
      retries.map((stored) =>
        isSameRetry(stored, retry) ? permittedBy(retry, stored) : stored,
      ),
    );
  }
};

// Whether the caller is the one to record it: another tab may have done so already.
export const claimPendingRetry = (retry: PendingRetry): boolean => {
  const stored = readWritableRetries();
  if (stored === null) {
    return false;
  }
  const others = stored.filter((other) => !isSameRetry(other, retry));
  writePendingRetries(others);
  return others.length < stored.length;
};

export const forgetPendingRetries = () => {
  localStorage.removeItem(pendingRetriesKey);
};
