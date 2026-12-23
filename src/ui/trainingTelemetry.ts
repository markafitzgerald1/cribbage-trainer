import {
  type AnalyticsChoice,
  hasCurrentTrainingConsent,
} from "./analyticsConsent";
import { type LoadTarget, type TrainerEvent, trackEvent } from "./trackEvent";
import { MILLISECONDS_PER_SECOND } from "./decisionTime";
import type { PracticeAttemptDetail } from "./practiceAttemptLog";
import type { PracticeRecord } from "./practiceLedger";

let documentChoice: AnalyticsChoice | null = null;

// Loaders and deferred grades share the mounted trainer's answer without joining its render tree.
export const bindTrainingChoice = (choice: AnalyticsChoice) => {
  documentChoice = choice;
  return () => {
    documentChoice = null;
  };
};

export const practiceCommit = () => ({
  at: Date.now(),
  consented:
    documentChoice !== null && hasCurrentTrainingConsent(documentChoice),
});

export const reportTraining = (...event: TrainerEvent) => {
  if (documentChoice !== null) trackEvent(documentChoice, ...event);
};

export const reportArtifactFailure = (target: LoadTarget) =>
  reportTraining("load_failed", { failedData: target });
const attempts = new Map<LoadTarget, { pending: number; reported: boolean }>();

// A target can be two files fetched side by side, so one outage must not count twice.
export const watchArtifactLoad = (target: LoadTarget) => {
  const attempt = attempts.get(target) ?? { pending: 0, reported: false };
  attempts.set(target, attempt);
  attempt.pending += 1;
  return (failed: boolean) => {
    attempt.pending -= 1;
    if (failed && !attempt.reported) {
      attempt.reported = true;
      reportArtifactFailure(target);
    }
    if (attempt.pending === 0) {
      attempts.delete(target);
    }
  };
};

export function watchTableLoad<Value>(load: Promise<Value>) {
  const settle = watchArtifactLoad("tables");
  load.then(
    () => settle(false),
    () => settle(true),
  );
  return load;
}

export const reportRetry = (
  record: PracticeRecord,
  { expectedPointsLoss, isOptimal, outcome }: PracticeAttemptDetail,
  initialExpectedPointsLoss: number | null,
) => {
  const { firstAttemptAt, masteredAt, practiceNonce } = record;
  if (!practiceNonce) return;
  reportTraining("drill_attempt_scored", {
    consecutiveSuccesses: record.consecutiveSuccesses,
    expectedPointsLoss,
    handAttemptIndex: record.attempts,
    isOptimal,
    practiceNonce,
    retryOutcome: outcome,
  });
  if (initialExpectedPointsLoss !== null && typeof masteredAt === "number") {
    const seconds =
      (masteredAt - (firstAttemptAt ?? Infinity)) / MILLISECONDS_PER_SECOND;
    reportTraining("hand_mastered", {
      attemptsToMastery: record.attempts,
      initialExpectedPointsLoss,
      practiceNonce,
      ...(seconds >= 0 && { secondsToMastery: seconds }),
      totalWrongLoss: record.totalWrongLoss,
    });
  }
};
