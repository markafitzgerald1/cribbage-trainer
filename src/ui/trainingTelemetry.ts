import { type LoadTarget, type TrainerEvent, trackEvent } from "./trackEvent";
import type { AnalyticsChoice } from "./analyticsConsent";

let documentChoice: AnalyticsChoice | null = null;

// Loaders share the mounted trainer's answer without joining its render tree.
export const bindTrainingChoice = (choice: AnalyticsChoice) => {
  documentChoice = choice;
  return () => {
    documentChoice = null;
  };
};

export const reportTraining = (...event: TrainerEvent) => {
  if (documentChoice !== null) trackEvent(documentChoice, ...event);
};

export const reportArtifactFailure = (target: LoadTarget) =>
  reportTraining("load_failed", { target });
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
