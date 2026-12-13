import {
  type PracticeAttemptDetail,
  isAttemptDetail,
} from "./practiceAttemptLog";
import { isFiniteNonNegative } from "./isFiniteNonNegative";
import { parseHandKey } from "./handKey";

// Two consecutive successful retries since the last failure; the one place the copy, the state machine, and the trend chart all read.
export const SUCCESSES_FOR_MASTERY = 2;

export interface PracticeRecord {
  readonly attempts: number;
  readonly consecutiveSuccesses: number;
  readonly firstAttemptAt?: number;
  readonly handKey: string;
  readonly masteredAt?: number | null;
  readonly practiceNonce?: string;
  readonly lastAttemptAt: number;
  readonly totalWrongLoss: number;
  readonly wrong: number;
}

export type PracticeAttempt = { readonly detail?: PracticeAttemptDetail } & (
  | {
      readonly at: number;
      readonly expectedPointsLoss?: undefined;
      readonly handKey: string;
      readonly isOptimal: true;
    }
  | {
      readonly at: number;
      readonly expectedPointsLoss: number;
      readonly handKey: string;
      readonly isOptimal: false;
    }
);

interface MaybePracticeRecord {
  readonly attempts?: unknown;
  readonly consecutiveSuccesses?: unknown;
  readonly firstAttemptAt?: unknown;
  readonly handKey?: unknown;
  readonly masteredAt?: unknown;
  readonly practiceNonce?: unknown;
  readonly lastAttemptAt?: unknown;
  readonly totalWrongLoss?: unknown;
  readonly wrong?: unknown;
}

const isCountBoundedBy = (count: unknown, max: number): count is number =>
  typeof count === "number" &&
  Number.isInteger(count) &&
  count >= 0 &&
  count <= max;

const hasConsistentWrongLoss = (
  wrong: number,
  totalWrongLoss: number,
): boolean => (wrong === 0) === (totalWrongLoss === 0);

const hasConsistentSuccessStreak = (
  attempts: number,
  wrong: number,
  consecutiveSuccesses: number,
): boolean =>
  consecutiveSuccesses <= attempts - wrong &&
  (wrong !== 0 || consecutiveSuccesses === attempts);

const PRACTICE_NONCE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

const validTime = (value: unknown) =>
  typeof value === "undefined" || isFiniteNonNegative(value);

const validTiming = (candidate: MaybePracticeRecord): boolean =>
  validTime(candidate.firstAttemptAt) &&
  (candidate.masteredAt === null || validTime(candidate.masteredAt)) &&
  (typeof candidate.practiceNonce === "undefined" ||
    (typeof candidate.practiceNonce === "string" &&
      PRACTICE_NONCE.test(candidate.practiceNonce)));

export const isStoredPracticeRecord = (
  value: unknown,
): value is PracticeRecord => {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as MaybePracticeRecord;
  const isAttemptsValid =
    typeof candidate.attempts === "number" &&
    Number.isInteger(candidate.attempts) &&
    candidate.attempts > 0;
  if (!isAttemptsValid) {
    return false;
  }

  return (
    typeof candidate.handKey === "string" &&
    isCountBoundedBy(candidate.wrong, candidate.attempts) &&
    isCountBoundedBy(candidate.consecutiveSuccesses, candidate.attempts) &&
    hasConsistentSuccessStreak(
      candidate.attempts,
      candidate.wrong,
      candidate.consecutiveSuccesses,
    ) &&
    typeof candidate.lastAttemptAt === "number" &&
    Number.isFinite(candidate.lastAttemptAt) &&
    candidate.lastAttemptAt >= 0 &&
    isFiniteNonNegative(candidate.totalWrongLoss) &&
    hasConsistentWrongLoss(candidate.wrong, candidate.totalWrongLoss) &&
    validTiming(candidate) &&
    parseHandKey(candidate.handKey) !== null
  );
};

const isValidAttempt = (attempt: unknown): attempt is PracticeAttempt => {
  if (typeof attempt !== "object" || attempt === null) {
    return false;
  }
  const candidate = attempt as Partial<PracticeAttempt>;
  if (
    typeof candidate.handKey !== "string" ||
    parseHandKey(candidate.handKey) === null ||
    typeof candidate.at !== "number" ||
    !Number.isFinite(candidate.at) ||
    candidate.at < 0
  ) {
    return false;
  }
  /*
   * Comparing the loss also settles isOptimal: a valid detail ties its own
   * flag to a zero loss, and the checks below tie the attempt's the same way,
   * so a separate flag comparison could never reject anything this does not.
   */
  if (
    typeof candidate.detail !== "undefined" &&
    (!isAttemptDetail(candidate.detail, candidate.handKey) ||
      candidate.detail.expectedPointsLoss !==
        (candidate.expectedPointsLoss ?? 0))
  ) {
    return false;
  }
  if (candidate.isOptimal === true) {
    return (
      !("expectedPointsLoss" in candidate) ||
      typeof candidate.expectedPointsLoss === "undefined"
    );
  }
  if (candidate.isOptimal === false) {
    return (
      typeof candidate.expectedPointsLoss === "number" &&
      Number.isFinite(candidate.expectedPointsLoss) &&
      candidate.expectedPointsLoss > 0
    );
  }
  return false;
};

const attemptSucceeded = (attempt: PracticeAttempt): boolean =>
  attempt.detail ? attempt.detail.outcome === "success" : attempt.isOptimal;

const computeConsecutiveSuccesses = (
  existing: PracticeRecord | undefined,
  attempt: PracticeAttempt,
): number => {
  if (!attemptSucceeded(attempt)) {
    return 0;
  }
  return (existing?.consecutiveSuccesses ?? 0) + 1;
};

/*
 * A record without a nonce was written before mastery was dated, so enough
 * successes outside its current streak may once have been a mastery.
 */
const mayHaveMasteredBefore = (record: PracticeRecord): boolean =>
  record.consecutiveSuccesses >= SUCCESSES_FOR_MASTERY ||
  (!record.practiceNonce &&
    record.attempts - record.wrong - record.consecutiveSuccesses >=
      SUCCESSES_FOR_MASTERY);

const BEFORE_FIRST_TIMESTAMP = -1;

const PRACTICE_TIMING_FIELDS = [
  "firstAttemptAt",
  "masteredAt",
  "practiceNonce",
] as const;

export const hasPracticeTiming = (record: PracticeRecord): boolean =>
  PRACTICE_TIMING_FIELDS.some((field) => field in record);

// The retry ID and its dates serve only the training measurement; the drill never reads them.
export const withoutPracticeTiming = (
  record: PracticeRecord,
): PracticeRecord => {
  const drillFields = { ...record };
  PRACTICE_TIMING_FIELDS.forEach((field) => {
    Reflect.deleteProperty(drillFields, field);
  });
  return drillFields;
};

interface PracticeRecordUpdateOptions {
  readonly consented?: boolean;
  readonly latestDecisionAt: number;
  readonly maxRecords: number;
}

const toUpdateOptions = (
  maxRecordsOrOptions: number | PracticeRecordUpdateOptions,
): PracticeRecordUpdateOptions =>
  typeof maxRecordsOrOptions === "number"
    ? {
        latestDecisionAt: BEFORE_FIRST_TIMESTAMP,
        maxRecords: maxRecordsOrOptions,
      }
    : maxRecordsOrOptions;

const getNextAttemptAt = (
  practice: readonly PracticeRecord[],
  attemptAt: number,
  latestDecisionAt: number,
): number =>
  practice.reduce(
    (latestAttemptAt, recordItem) =>
      Math.max(latestAttemptAt, recordItem.lastAttemptAt + 1),
    Math.max(attemptAt, latestDecisionAt + 1),
  );

export const updatePracticeRecords = (
  practice: readonly PracticeRecord[],
  attempt: PracticeAttempt,
  maxRecordsOrOptions: number | PracticeRecordUpdateOptions,
): readonly PracticeRecord[] => {
  const {
    consented = false,
    latestDecisionAt,
    maxRecords,
  } = toUpdateOptions(maxRecordsOrOptions);
  if (!isValidAttempt(attempt) || maxRecords <= 0) {
    return practice;
  }
  const existing = practice.find(
    (recordItem) => recordItem.handKey === attempt.handKey,
  );
  const success = attemptSucceeded(attempt);
  const loss = success ? 0 : (attempt.expectedPointsLoss as number);
  const consecutiveSuccesses = computeConsecutiveSuccesses(existing, attempt);
  const lastAttemptAt = getNextAttemptAt(
    practice,
    attempt.at,
    latestDecisionAt,
  );
  const nextRecord: PracticeRecord = existing
    ? {
        ...existing,
        attempts: existing.attempts + 1,
        consecutiveSuccesses,
        handKey: attempt.handKey,
        lastAttemptAt,
        totalWrongLoss: existing.totalWrongLoss + loss,
        wrong: existing.wrong + (success ? 0 : 1),
      }
    : {
        attempts: 1,
        consecutiveSuccesses,
        handKey: attempt.handKey,
        lastAttemptAt,
        totalWrongLoss: loss,
        wrong: success ? 0 : 1,
      };

  const remaining = practice.filter(
    (recordItem) => recordItem.handKey !== attempt.handKey,
  );
  // The wall clock and the ledger's recency order can diverge.
  const mayHaveMastered = existing ? mayHaveMasteredBefore(existing) : false;
  const record = consented
    ? {
        ...nextRecord,
        ...(!existing && { firstAttemptAt: attempt.at }),
        ...(typeof existing?.masteredAt === "undefined" &&
          (mayHaveMastered ||
            consecutiveSuccesses === SUCCESSES_FOR_MASTERY) && {
            masteredAt: mayHaveMastered ? null : attempt.at,
          }),
        practiceNonce: existing?.practiceNonce ?? crypto.randomUUID(),
      }
    : withoutPracticeTiming(nextRecord);
  const updated = [...remaining, record];
  if (updated.length <= maxRecords) {
    return updated;
  }
  return [...updated]
    .sort((one, other) => one.lastAttemptAt - other.lastAttemptAt)
    .slice(-maxRecords);
};
