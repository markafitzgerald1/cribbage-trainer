import {
  type PendingRetry,
  claimPendingRetry,
  latestPendingRetry,
  readPendingRetries,
  savePendingRetry,
  updatePendingRetry,
  withStoredPermissions,
} from "../ui/pendingRetries";
import {
  type RecordedAdmission,
  type SettledAdmission,
  exactAdmission,
} from "../ui/recordedAdmission";
import { readTallyForDisplay, recordPracticeAttempt } from "../ui/discardTally";
import { RECOVERY_GRACE_MS } from "./useAdmissionRecording";
import { SIDECAR_SETTLE_TIMEOUT_MS } from "./useUncertainty";
import { reportRetry } from "../ui/trainingTelemetry";

const PENDING_GRACE_MS = 250;

// The caption's own verdict, as the analysis recorded it; no admission, or one this build cannot read, grades exactly.
export const isRetryWithinNoise = (
  isOptimal: boolean,
  admission: RecordedAdmission | null,
): boolean =>
  !isOptimal &&
  admission !== null &&
  admission !== "pending" &&
  admission.basis === "sampling-noise-v1" &&
  !admission.eligible;

// A stored retry outlives its record when storage keeps the tally write and refuses the removal.
const isLogged = ({ at, discardKey, handKey }: PendingRetry): boolean =>
  (readTallyForDisplay().attemptLog ?? []).some(
    (attempt) =>
      attempt.at === at &&
      attempt.handKey === handKey &&
      attempt.discardKey === discardKey,
  );

const recordRetry = ({
  admission,
  at,
  consented,
  discardKey,
  expectedPointsLoss,
  handKey,
  isOptimal,
  previousDiscardLoss,
  qualityConsented,
  tableIdentity,
}: PendingRetry) => {
  const isWithinNoise = isRetryWithinNoise(isOptimal, admission);
  const detail = {
    basis: isWithinNoise
      ? ("sampling-noise-v1" as const)
      : ("exact-v1" as const),
    discardKey,
    expectedPointsLoss,
    isOptimal,
    outcome:
      isOptimal || isWithinNoise ? ("success" as const) : ("failure" as const),
    tableIdentity,
  };
  const attempt = { at, detail, handKey };
  const latestRecord = -1;
  let storedStreak: number | null = null;
  recordPracticeAttempt(
    isOptimal
      ? { ...attempt, isOptimal: true }
      : { ...attempt, expectedPointsLoss, isOptimal: false },
    (before, after, isDurable) => {
      const previous = before.practice.find(
        (record) => record.handKey === handKey,
      );
      for (const record of after.practice.slice(latestRecord)) {
        storedStreak = record.consecutiveSuccesses;
        // A history that could not be saved would give a later try the same ordinal and report mastery again.
        if (consented && isDurable) {
          reportRetry(
            record,
            { ...detail, qualityAtCommit: qualityConsented },
            previous?.masteredAt === record.masteredAt
              ? null
              : previousDiscardLoss,
          );
        }
      }
    },
    consented,
  );
  return storedStreak;
};

// The streak is from this retry's own write, or null if this page did not make it.
const storedAt = ({ at, queuedAt }: PendingRetry): number =>
  Number.isFinite(queuedAt) ? (queuedAt as number) : at;

type GradedHandler = (retry: PendingRetry, streak: number | null) => void;

interface QueuedRetry {
  // Null for one left behind by an earlier page, which no drill here made.
  readonly drillId: number | null;
  // No withdrawal can reach one that storage refused, so it reports nothing.
  isRefused: boolean;
  isStored: boolean;
  // Null for the same ones: there is no screen to tell.
  readonly onGraded: GradedHandler | null;
  retry: PendingRetry;
  timer: ReturnType<typeof setTimeout> | null;
}

/*
 * A retry whose verdict is still pending is graded when the verdict settles on
 * screen, or by its own deadline if the analysis has left by then. Retries of
 * one hand are recorded in the order they were made: a later one waits for the
 * earlier rather than cutting its wait short. Waiting retries are also stored,
 * so the next page can grade what a reload interrupted.
 */
export const createRetryQueue = () => {
  const queue = new Set<QueuedRetry>();
  let currentDrillId = 0;
  let isRecordedNow = false;

  const waitingFor = (handKey: string): QueuedRetry[] =>
    [...queue].filter((entry) => entry.retry.handKey === handKey);

  const stopTimer = (entry: QueuedRetry) => {
    if (entry.timer !== null) {
      clearTimeout(entry.timer);
    }
  };

  const drain = (handKey: string) => {
    for (const entry of waitingFor(handKey)) {
      if (entry.retry.admission === "pending") {
        return;
      }
      queue.delete(entry);
      stopTimer(entry);
      // Read before the claim removes the stored copy.
      entry.retry = entry.isRefused
        ? { ...entry.retry, consented: false, qualityConsented: false }
        : withStoredPermissions(entry.retry);
      const streak =
        !entry.isStored ||
        (claimPendingRetry(entry.retry) && !isLogged(entry.retry))
          ? recordRetry(entry.retry)
          : null;
      if (entry.onGraded !== null && entry.drillId === currentDrillId) {
        isRecordedNow = true;
        entry.onGraded(entry.retry, streak);
      }
    }
  };

  const resolve = (entry: QueuedRetry, retry: PendingRetry) => {
    entry.retry = retry;
    if (entry.isStored) {
      updatePendingRetry(retry);
    }
    drain(retry.handKey);
  };

  const resolveAs = (
    entry: QueuedRetry,
    admission: RecordedAdmission | null,
  ) => {
    resolve(entry, { ...entry.retry, admission });
  };

  // The verdict is taken at the sidecars' own deadline; the grace only lets a retry still on screen settle and win first.
  const awaitDeadline = (entry: QueuedRetry, judge: () => SettledAdmission) => {
    entry.timer = setTimeout(() => {
      const admission = judge();
      entry.timer = setTimeout(() => {
        resolveAs(entry, admission);
      }, PENDING_GRACE_MS);
    }, SIDECAR_SETTLE_TIMEOUT_MS);
  };

  /*
   * A page that closed took its timers with it, but a page still open may own
   * these, so each waits out the owner's deadline and grace first. Without the
   * analysis to judge it, an undecided one is graded exactly, as a pending
   * decision is. Recovering twice is harmless, as only one claim records.
   */
  const recover = (isWanted: (retry: PendingRetry) => boolean = () => true) => {
    const maximumWait = SIDECAR_SETTLE_TIMEOUT_MS + RECOVERY_GRACE_MS;
    for (const retry of readPendingRetries()
      .filter(isWanted)
      .sort((one, other) => one.at - other.at)) {
      const entry: QueuedRetry = {
        drillId: null,
        isRefused: false,
        isStored: true,
        onGraded: null,
        retry,
        timer: null,
      };
      queue.add(entry);
      entry.timer = setTimeout(
        () => {
          const latest = latestPendingRetry(entry.retry);
          resolve(
            entry,
            latest.admission === "pending"
              ? { ...latest, admission: exactAdmission(false) }
              : latest,
          );
        },
        Math.max(
          0,
          Math.min(storedAt(retry) + maximumWait - Date.now(), maximumWait),
        ),
      );
    }
  };

  // Another tab may have left an earlier retry of this hand waiting since this page loaded.
  const adoptEarlier = (retry: PendingRetry) => {
    const known = waitingFor(retry.handKey);
    recover(
      (stored) =>
        stored.handKey === retry.handKey &&
        stored.at < retry.at &&
        known.every((entry) => entry.retry.at !== stored.at),
    );
  };

  const submit = (
    retry: PendingRetry,
    judge: () => SettledAdmission,
    onGraded: GradedHandler,
  ) => {
    const isSettled = retry.admission !== "pending";
    const own = [...queue].find((entry) => entry.drillId === currentDrillId);
    if (isSettled) {
      isRecordedNow = true;
    }
    if (own) {
      if (isSettled) {
        // The screen has spoken, so the deadline must not judge it again.
        stopTimer(own);
        resolve(own, { ...retry, at: own.retry.at });
      }
      return;
    }
    adoptEarlier(retry);
    const isBlocked = waitingFor(retry.handKey).length > 0;
    const entry: QueuedRetry = {
      drillId: currentDrillId,
      isRefused: false,
      isStored: false,
      onGraded,
      retry,
      timer: null,
    };
    queue.add(entry);
    if (isSettled && !isBlocked) {
      drain(retry.handKey);
      return;
    }
    entry.isStored = savePendingRetry(retry);
    entry.isRefused = !entry.isStored;
    if (!isSettled) {
      awaitDeadline(entry, judge);
    }
  };

  // Called as a drill starts or is dropped: retries already made are no longer this drill's.
  const reset = () => {
    currentDrillId += 1;
    isRecordedNow = false;
  };

  const isRecorded = () => isRecordedNow;

  return { isRecorded, recover, reset, submit };
};
